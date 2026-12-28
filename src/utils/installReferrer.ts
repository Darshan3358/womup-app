import { NativeModules, Platform, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';

const INSTALL_REFERRER_KEY = '@wormup_install_referrer';
const PLAY_REFERRER_ATTEMPT_KEY = '@wormup_play_referrer_attempt';
let inFlightReferrerPromise: Promise<string | null> | null = null;

const NON_SPONSOR_TOKENS = new Set([
  'UTM_SOURCE',
  'UTM_MEDIUM',
  'UTM_CAMPAIGN',
  'GOOGLE-PLAY',
  'ORGANIC',
  'WHATSAPP',
  'REFERRAL',
  'NOT_SET',
  'NONE',
  'NULL',
  'UNDEFINED',
]);

function isValidExtractedCode(code?: string | null): code is string {
  if (!code) return false;
  const upper = code.trim().toUpperCase();
  if (upper.length < 3 || upper.length > 24) return false;
  if (NON_SPONSOR_TOKENS.has(upper)) return false;
  return /^[A-Z0-9_-]+$/.test(upper);
}

export async function getCachedReferralCode(): Promise<string | null> {
  return AsyncStorage.getItem(INSTALL_REFERRER_KEY).catch(() => null);
}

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
 * Extracts a clean sponsor/referral code from the raw Google Play Install Referrer string or URL.
 * Supports plain codes ("WMP000289"), /r/WMP000289, and nested Play Store URLs
 * ("https://play.google.com/...&referrer=utm_source%3Dwhatsapp%26sponsor%3DWMP000289").
 */
export function extractReferralCode(rawReferrer?: string | null, depth = 0): string | null {
  if (!rawReferrer || typeof rawReferrer !== 'string' || depth > 2) return null;
  let decoded = rawReferrer.trim();
  if (!decoded) return null;

  try {
    for (let i = 0; i < 3; i++) {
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
    !/(?:sponsor|sponsorId|code|referralCode|referral|ref)=/i.test(decoded)
  ) {
    return null;
  }

  // 1. Support /r/CODE paths
  const pathMatch = decoded.match(/\/r\/([A-Za-z0-9_-]{3,24})/i);
  if (pathMatch?.[1] && isValidExtractedCode(pathMatch[1])) {
    return pathMatch[1].trim().toUpperCase();
  }

  // 2. Check explicit sponsor/code keys FIRST (before generic referrer=)
  const explicitMatch = decoded.match(
    /(?:^|[?&])(?:sponsor|sponsorId|code|referralCode|referral|ref)=([A-Za-z0-9_-]{3,24})(?:&|$|#)/i,
  );
  if (explicitMatch?.[1] && isValidExtractedCode(explicitMatch[1])) {
    return explicitMatch[1].trim().toUpperCase();
  }

  // 3. Unwrap referrer=... (may contain a plain code OR nested utm_source=...&sponsor=...)
  const referrerParamMatch = decoded.match(/(?:^|[?&])referrer=([^#]+)/i);
  if (referrerParamMatch?.[1]) {
    const inner = extractReferralCode(referrerParamMatch[1], depth + 1);
    if (inner) return inner;
  }

  // 4. Plain referral code (e.g. WMP000289, WOM69973)
  if (/^[A-Za-z0-9]{3,20}$/.test(decoded) && isValidExtractedCode(decoded)) {
    return decoded.toUpperCase();
  }

  return null;
}

/**
 * Strict validator for clipboard-based referral detection so arbitrary copied text is ignored.
 */
function extractClipboardReferralCode(rawText?: string | null): string | null {
  if (!rawText || typeof rawText !== 'string') return null;
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  // Try structured URL / smart link extraction first
  if (/(?:\/r\/|[?&](?:referrer|code|sponsor|sponsorId|referralCode|referral|ref)=)/i.test(trimmed)) {
    return extractReferralCode(trimmed);
  }

  // Support plain Womart / Womup referral codes (e.g., WMP000289, WOM69973, WORMUP001)
  if (/^(?:WMP|WOM|WORMUP|WRM)[A-Za-z0-9]{3,14}$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }

  return null;
}

/**
 * Reads the referral code on launch / registration:
 * 1. Deep Link URL (cold start / App Link) — always authoritative and updates cache
 * 2. Android Google Play Install Referrer API (read once on fresh install)
 * 3. Cached referral code in AsyncStorage
 * 4. Clipboard fallback (iOS & Android)
 */
export function getAndCacheInstallReferrer(forceRetry = false): Promise<string | null> {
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

      // 2. Check cached referral code unless caller explicitly asks to retry
      const cached = await AsyncStorage.getItem(INSTALL_REFERRER_KEY).catch(() => null);
      if (cached && !forceRetry) {
        console.log('[REFERRAL] Using cached sponsor:', cached);
        return cached;
      }

      // 3. On Android, read Google Play Install Referrer API (retry allowed if previous read had no code)
      if (Platform.OS === 'android') {
        const nativeModule = NativeModules?.InstallReferrerModule;
        console.log('[REFERRAL] Native module available:', !!nativeModule);
        if (nativeModule && typeof nativeModule.getInstallReferrer === 'function') {
          const res: any = await nativeModule.getInstallReferrer();
          const raw: string | null = typeof res === 'string' ? res : (res?.referrer || null);
          console.log('[REFERRAL] Raw Play response:', res);
          const code = extractReferralCode(raw);
          console.log('[REFERRAL] Extracted sponsor:', code);
          if (code) {
            await AsyncStorage.setItem(INSTALL_REFERRER_KEY, code);
            return code;
          }
          // Do NOT permanently lock if null/empty — record last attempt timestamp so retries can run
          await AsyncStorage.setItem(PLAY_REFERRER_ATTEMPT_KEY, String(Date.now())).catch(() => {});
        }
      }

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
