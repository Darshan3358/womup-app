import { NativeModules, Platform, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';

const INSTALL_REFERRER_KEY = '@wormup_install_referrer';

export async function cacheReferralCode(rawText?: string | null): Promise<string | null> {
  const code = extractReferralCode(rawText);
  if (code) {
    await AsyncStorage.setItem(INSTALL_REFERRER_KEY, code).catch(() => {});
  }
  return code;
}

/**
 * Extracts a clean sponsor/referral code from the raw Google Play Install Referrer string.
 * Supports plain codes ("WOM69973") and query strings ("referrer=WOM69973", "utm_source=...&code=WOM69973").
 */
export function extractReferralCode(rawReferrer?: string | null): string | null {
  if (!rawReferrer || typeof rawReferrer !== 'string') return null;
  const decoded = decodeURIComponent(rawReferrer).trim();
  if (!decoded) return null;

  // Ignore default organic Play Store values
  if (/utm_source=google-play/i.test(decoded) && !/(?:referrer|code|sponsor)=/i.test(decoded)) {
    return null;
  }

  // Support ?referrer=CODE / /r/CODE / custom scheme deep links
  const pathMatch = decoded.match(/\/r\/([A-Za-z0-9_-]{3,24})/i);
  if (pathMatch?.[1]) {
    return pathMatch[1].trim().toUpperCase();
  }

  // Try key=value format first
  const paramMatch = decoded.match(
    /(?:^|[?&])(?:referrer|code|sponsor|sponsorId|referralCode|referral|ref)=([A-Za-z0-9_-]{3,24})/i,
  );
  if (paramMatch?.[1]) {
    return paramMatch[1].trim().toUpperCase();
  }

  // Plain referral code (e.g. WOM69973)
  if (/^[A-Za-z0-9]{3,20}$/.test(decoded)) {
    return decoded.toUpperCase();
  }

  return null;
}

/**
 * Strict validator for clipboard-based referral detection on iOS so arbitrary copied text is ignored.
 */
function extractClipboardReferralCode(rawText?: string | null): string | null {
  if (!rawText || typeof rawText !== 'string') return null;
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  // Support explicit key=value or smart-link URL copied into clipboard
  const urlMatch = trimmed.match(
    /(?:\/r\/|[?&](?:referrer|code|sponsor|sponsorId|referralCode|referral|ref)=)([A-Za-z0-9_-]{4,24})/i,
  );
  if (urlMatch?.[1]) {
    return urlMatch[1].trim().toUpperCase();
  }

  // Support plain Womart / Womup referral codes (e.g., WMP041861, WOM001, WORMUP001)
  if (/^(?:WMP|WOM|WORMUP|WRM)[A-Za-z0-9]{3,14}$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }

  return null;
}

/**
 * Reads the referral code on fresh install:
 * - Android: Google Play Install Referrer API (native build)
 * - iOS: One-time clipboard check (pairs with smart /r/:code landing page)
 * Caches result in AsyncStorage so it's only read once.
 */
export async function getAndCacheInstallReferrer(): Promise<string | null> {
  try {
    const cached = await AsyncStorage.getItem(INSTALL_REFERRER_KEY);
    if (cached) return cached;

    // 1. Check initial deep link URL (works on both iOS & Android)
    const initialUrl = await Linking.getInitialURL().catch(() => null);
    const urlCode = extractReferralCode(initialUrl);
    if (urlCode) {
      await AsyncStorage.setItem(INSTALL_REFERRER_KEY, urlCode);
      return urlCode;
    }

    // 2. On iOS, check clipboard for smart /r/:code referral link or WOM/WMP code
    if (Platform.OS === 'ios') {
      const hasString = await Clipboard.hasStringAsync().catch(() => false);
      if (!hasString) return null;

      const clipText = await Clipboard.getStringAsync().catch(() => '');
      const code = extractClipboardReferralCode(clipText);
      if (code) {
        await AsyncStorage.setItem(INSTALL_REFERRER_KEY, code);
        return code;
      }
      return null;
    }

    // 3. On Android, read Google Play Install Referrer API
    if (Platform.OS !== 'android') return null;

    const nativeModule = NativeModules?.InstallReferrerModule;
    if (nativeModule && typeof nativeModule.getInstallReferrer === 'function') {
      const raw: string | null = await nativeModule.getInstallReferrer();
      const code = extractReferralCode(raw);
      if (code) {
        await AsyncStorage.setItem(INSTALL_REFERRER_KEY, code);
        return code;
      }
    }

    // Fallback 1: check initial deep link URL
    const initialUrl = await Linking.getInitialURL().catch(() => null);
    const urlCode = extractReferralCode(initialUrl);
    if (urlCode) {
      await AsyncStorage.setItem(INSTALL_REFERRER_KEY, urlCode);
      return urlCode;
    }

    // Fallback 2: check clipboard for copied referral link or code
    const hasString = await Clipboard.hasStringAsync().catch(() => false);
    if (hasString) {
      const clipText = await Clipboard.getStringAsync().catch(() => '');
      const clipCode = extractClipboardReferralCode(clipText);
      if (clipCode) {
        await AsyncStorage.setItem(INSTALL_REFERRER_KEY, clipCode);
        return clipCode;
      }
    }
    return null;
  } catch {
    return null;
  }
}
