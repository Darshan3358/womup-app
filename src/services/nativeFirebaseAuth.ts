import { Platform } from 'react-native';

let activeConfirmation: any = null;
let activePhone = '';

function getNativeAuth(): any | null {
  if (Platform.OS === 'web') return null;
  try {
    // Dynamically require so Web bundles & Expo Go never crash at import time
    const mod = require('@react-native-firebase/auth');
    const authFn = mod?.default || mod;
    return typeof authFn === 'function' ? authFn() : null;
  } catch {
    return null;
  }
}

export function isNativeFirebasePhoneAvailable(): boolean {
  if (Platform.OS === 'web') return false;
  try {
    const auth = getNativeAuth();
    return Boolean(auth && typeof auth.signInWithPhoneNumber === 'function');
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

  const auth = getNativeAuth();
  if (!auth) {
    return {
      success: false,
      message: 'Native Firebase Auth module is not linked in this build.',
    };
  }

  try {
    const confirmation = await auth.signInWithPhoneNumber(fullPhone);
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
    const idToken = await userCredential.user.getIdToken();
    const phoneNumber = userCredential.user.phoneNumber || activePhone;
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
