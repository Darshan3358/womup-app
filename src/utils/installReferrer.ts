import { NativeModules, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const INSTALL_REFERRER_KEY = '@wormup_install_referrer';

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

  // Try key=value format first
  const paramMatch = decoded.match(/(?:^|&)(?:referrer|code|sponsor|ref)=([A-Za-z0-9_-]{3,24})/i);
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
 * Reads the Google Play Install Referrer (Android native build only) and caches it in AsyncStorage.
 * Safely returns null on iOS, Web, or Expo Go where the native module is unavailable.
 */
export async function getAndCacheInstallReferrer(): Promise<string | null> {
  try {
    const cached = await AsyncStorage.getItem(INSTALL_REFERRER_KEY);
    if (cached) return cached;

    if (Platform.OS !== 'android') return null;

    const nativeModule = NativeModules?.InstallReferrerModule;
    if (!nativeModule || typeof nativeModule.getInstallReferrer !== 'function') {
      return null;
    }

    const raw: string | null = await nativeModule.getInstallReferrer();
    const code = extractReferralCode(raw);
    if (code) {
      await AsyncStorage.setItem(INSTALL_REFERRER_KEY, code);
      return code;
    }
    return null;
  } catch {
    return null;
  }
}
