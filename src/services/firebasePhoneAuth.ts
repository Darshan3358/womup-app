import { Platform } from 'react-native';
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
} from 'firebase/auth';
import { firebaseAuth } from '../config/firebase';

let activeConfirmation: ConfirmationResult | null = null;
let recaptchaVerifier: RecaptchaVerifier | null = null;
let activePhone = '';

function ensureRecaptchaContainer(containerId: string): HTMLElement | null {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return null;
  const existing = document.getElementById(containerId);
  if (existing && existing.parentNode) {
    existing.parentNode.removeChild(existing);
  }
  const el = document.createElement('div');
  el.id = containerId;
  el.style.position = 'fixed';
  el.style.bottom = '0';
  el.style.left = '0';
  el.style.zIndex = '9999';
  document.body.appendChild(el);
  return el;
}

export function isFirebasePhoneAuthSupported(): boolean {
  return Platform.OS === 'web' && typeof window !== 'undefined';
}

export function hasActiveFirebaseOtpSession(): boolean {
  return Boolean(activeConfirmation);
}

export function getActiveFirebasePhone(): string {
  return activePhone;
}

export function clearFirebaseOtpSession(): void {
  activeConfirmation = null;
  activePhone = '';
  if (recaptchaVerifier) {
    try {
      recaptchaVerifier.clear();
    } catch {}
    recaptchaVerifier = null;
  }
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const existing = document.getElementById('firebase-recaptcha-container');
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }
  }
}

export async function sendFirebasePhoneOtp(
  rawPhone: string,
  containerId: string = 'firebase-recaptcha-container',
): Promise<{ success: boolean; phoneNumber?: string; message?: string }> {
  if (!isFirebasePhoneAuthSupported()) {
    return { success: false, message: 'Firebase Web Phone Auth is available on web.' };
  }

  const digits = (rawPhone || '').replace(/\D/g, '').slice(-10);
  if (digits.length !== 10 || !/^[6-9]\d{9}$/.test(digits)) {
    return { success: false, message: 'Please enter a valid 10-digit Indian mobile number.' };
  }

  const e164 = `+91${digits}`;

  try {
    ensureRecaptchaContainer(containerId);

    if (recaptchaVerifier) {
      try {
        recaptchaVerifier.clear();
      } catch {}
      recaptchaVerifier = null;
    }

    recaptchaVerifier = new RecaptchaVerifier(firebaseAuth, containerId, {
      size: 'invisible',
    });

    activeConfirmation = await signInWithPhoneNumber(firebaseAuth, e164, recaptchaVerifier);
    activePhone = e164;

    return {
      success: true,
      phoneNumber: e164,
      message: `OTP sent via Firebase SMS to ${e164}`,
    };
  } catch (err: any) {
    clearFirebaseOtpSession();
    return {
      success: false,
      message: err?.message || 'Failed to send Firebase OTP. Check Firebase Phone Auth settings.',
    };
  }
}

export async function verifyFirebasePhoneOtp(
  code: string,
): Promise<{ success: boolean; idToken?: string; phoneNumber?: string; message?: string }> {
  if (!activeConfirmation) {
    return { success: false, message: 'No active Firebase OTP session. Please request a new OTP.' };
  }

  try {
    const cred = await activeConfirmation.confirm(String(code || '').trim());
    const idToken = await cred.user.getIdToken();
    const phoneNumber = cred.user.phoneNumber || activePhone;
    clearFirebaseOtpSession();
    return { success: true, idToken, phoneNumber };
  } catch (err: any) {
    return {
      success: false,
      message: err?.code === 'auth/invalid-verification-code'
        ? 'Incorrect OTP code. Please check your SMS and try again.'
        : err?.message || 'Failed to verify OTP code.',
    };
  }
}
