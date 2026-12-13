import { Platform, TurboModuleRegistry } from 'react-native';

let activeConfirmation: any = null;
let activePhone = '';

function getAuthModule(): any | null {
  if (Platform.OS === 'web') return null;
  try {
    // Ensure native RNFB TurboModule is linked before touching modular getters
    if (!TurboModuleRegistry.get('NativeRNFBTurboAuth')) {
      return null;
    }
    const mod = require('@react-native-firebase/auth');
    if (mod && typeof mod.getAuth === 'function' && typeof mod.signInWithPhoneNumber === 'function') {
      return mod;
    }
    return null;
  } catch {
    return null;
  }
}

export function isNativeFirebasePhoneAvailable(): boolean {
  if (Platform.OS === 'web') return false;
  try {
    const mod = getAuthModule();
    if (!mod) return false;
    const auth = mod.getAuth();
    return Boolean(auth);
  } catch {
    return false;
  }
}

export function hasActiveNativeFirebaseSession(): boolean {
  return Boolean(activeConfirmation);
}

export function clearNativeFirebaseSession(): void {
  activeConfirmation = null;
  activePhone = '';
}

export async function sendNativeFirebaseOtp(
  rawPhone: string,
): Promise<{ success: boolean; phoneNumber?: string; message?: string }> {
  const digits = (rawPhone || '').replace(/\D/g, '').slice(-10);
  if (digits.length !== 10 || !/^[6-9]\d{9}$/.test(digits)) {
    return { success: false, message: 'Please enter a valid 10-digit Indian mobile number.' };
  }
  const fullPhone = `+91${digits}`;

  const mod = getAuthModule();
  if (!mod) {
    return {
      success: false,
      message: 'Native Firebase Auth module is not linked in this build.',
    };
  }

  try {
    const auth = mod.getAuth();
    const confirmation = await mod.signInWithPhoneNumber(auth, fullPhone);
    activeConfirmation = confirmation;
    activePhone = fullPhone;
    return {
      success: true,
      phoneNumber: fullPhone,
      message: `OTP sent to ${fullPhone}`,
    };
  } catch (err: any) {
    clearNativeFirebaseSession();
    return {
      success: false,
      message: err?.message || 'Failed to send SMS OTP via Firebase.',
    };
  }
}

export async function verifyNativeFirebaseOtp(
  code: string,
): Promise<{ success: boolean; idToken?: string; phoneNumber?: string; message?: string }> {
  if (!activeConfirmation) {
    return { success: false, message: 'OTP session expired. Please request a new OTP.' };
  }

  try {
    const userCredential = await activeConfirmation.confirm(String(code || '').trim());
    const user = userCredential?.user;
    if (!user) {
      throw new Error('Could not verify Firebase user session.');
    }
    const mod = getAuthModule();
    const idToken =
      mod && typeof mod.getIdToken === 'function'
        ? await mod.getIdToken(user)
        : await user.getIdToken();
    const phoneNumber = user.phoneNumber || activePhone;
    clearNativeFirebaseSession();
    return { success: true, idToken, phoneNumber };
  } catch (err: any) {
    return {
      success: false,
      message:
        err?.code === 'auth/invalid-verification-code'
          ? 'Incorrect OTP code. Please try again.'
          : err?.message || 'Invalid or expired OTP.',
    };
  }
}
