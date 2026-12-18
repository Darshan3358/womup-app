import { NativeModules, Platform, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';

const INSTALL_REFERRER_KEY = '@wormup_install_referrer';
let inFlightReferrerPromise: Promise<string | null> | null = null;

export async function clearCachedReferralCode(): Promise<void> {
  await AsyncStorage.removeItem(INSTALL_REFERRER_KEY).catch(() => {});
}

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
  let decoded = rawReferrer.trim();
  if (!decoded) return null;

  try {
    for (let i = 0; i < 2; i++) {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    }
  } catch {
    // Continue parsing the value already decoded.
  }

  // Ignore default organic Play Store values without sponsor/referral params
  if (
    /utm_source=google-play/i.test(decoded) &&
    !/(?:referrer|code|sponsor|sponsorId|referralCode|referral|ref)=/i.test(decoded)
  ) {
    return null;
  }

  // Support ?referrer=CODE / /r/CODE / custom scheme deep links
  const pathMatch = decoded.match(/\/r\/([A-Za-z0-9_-]{3,24})/i);
  if (pathMatch?.[1]) {
    return pathMatch[1].trim().toUpperCase();
  }

  // Try structured key=value format (e.g. utm_source=whatsapp&utm_medium=referral&sponsor=WOM69973)
  const paramMatch = decoded.match(
    /(?:^|[?&])(?:sponsor|sponsorId|code|referralCode|referral|ref|referrer)=([A-Za-z0-9_-]{3,24})/i,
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
export function getAndCacheInstallReferrer(): Promise<string | null> {
  if (inFlightReferrerPromise) {
    return inFlightReferrerPromise;
  }

  inFlightReferrerPromise = (async () => {
    try {
      // 1. Always check initial deep link URL first so a fresh referral link overrides any stale cache
      const initialUrl = await Linking.getInitialURL().catch((err) => {
        console.warn('[REFERRAL] Linking.getInitialURL error:', err);
        return null;
      });
      const urlCode = extractReferralCode(initialUrl);
      if (urlCode) {
        console.log('[REFERRAL] Deep link sponsor:', urlCode);
        await AsyncStorage.setItem(INSTALL_REFERRER_KEY, urlCode);
        return urlCode;
      }

      // 2. On Android, read authoritative Google Play Install Referrer API BEFORE cache
      if (Platform.OS === 'android') {
        const nativeModule = NativeModules?.InstallReferrerModule;
        console.log('[REFERRAL] Native module available:', !!nativeModule);
        if (nativeModule && typeof nativeModule.getInstallReferrer === 'function') {
          const raw: string | null = await nativeModule.getInstallReferrer();
          console.log('[REFERRAL] Raw Play response:', raw);
          const code = extractReferralCode(raw);
          console.log('[REFERRAL] Extracted sponsor:', code);
          if (code) {
            await AsyncStorage.setItem(INSTALL_REFERRER_KEY, code);
            return code;
          }
        }
      }

      // 3. Fallback to cached referral code
      const cached = await AsyncStorage.getItem(INSTALL_REFERRER_KEY);
      if (cached) {
        console.log('[REFERRAL] Using cached sponsor:', cached);
        return cached;
      }

      // 4. Fallback (iOS & Android): check clipboard for copied referral link or WOM/WMP code
      const hasString = await Clipboard.hasStringAsync().catch(() => false);
      if (hasString) {
        const clipText = await Clipboard.getStringAsync().catch(() => '');
        const clipCode = extractClipboardReferralCode(clipText);
        if (clipCode) {
          console.log('[REFERRAL] Clipboard sponsor:', clipCode);
          await AsyncStorage.setItem(INSTALL_REFERRER_KEY, clipCode);
          return clipCode;
        }
      }
      return null;
    } catch (err) {
      console.warn('[REFERRAL] getAndCacheInstallReferrer error:', err);
      return null;
    } finally {
      inFlightReferrerPromise = null;
    }
  })();

  return inFlightReferrerPromise;
}
