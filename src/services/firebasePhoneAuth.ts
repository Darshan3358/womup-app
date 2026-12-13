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

const OVERLAY_ID = 'firebase-recaptcha-overlay';
const CONTAINER_ID = 'firebase-recaptcha-container';

function removeOverlay(): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const existing = document.getElementById(OVERLAY_ID);
  if (existing && existing.parentNode) {
    existing.parentNode.removeChild(existing);
  }
}

function createRecaptchaOverlay(onCancel: () => void): HTMLElement | null {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return null;
  removeOverlay();

  const overlay = document.createElement('div');
  overlay.id = OVERLAY_ID;
  overlay.style.cssText = [
    'position: fixed',
    'inset: 0',
    'z-index: 99999',
    'background: rgba(15, 23, 42, 0.55)',
    'display: flex',
    'align-items: center',
    'justify-content: center',
    'padding: 16px',
    'font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  ].join(';');

  const card = document.createElement('div');
  card.style.cssText = [
    'background: #ffffff',
    'border-radius: 18px',
    'padding: 20px',
    'max-width: 360px',
    'width: 100%',
    'box-shadow: 0 20px 50px rgba(0,0,0,0.3)',
    'text-align: center',
  ].join(';');

  const title = document.createElement('div');
  title.textContent = 'Security Verification';
  title.style.cssText = 'font-size:17px;font-weight:800;color:#0f172a;margin-bottom:6px;';

  const subtitle = document.createElement('div');
  subtitle.textContent = 'Please check the box below to receive your SMS OTP.';
  subtitle.style.cssText = 'font-size:13px;color:#64748b;margin-bottom:14px;line-height:1.4;';

  const container = document.createElement('div');
  container.id = CONTAINER_ID;
  container.style.cssText = 'display:flex;justify-content:center;min-height:78px;margin-bottom:12px;';

  const cancelBtn = document.createElement('button');
  cancelBtn.textContent = 'Cancel';
  cancelBtn.type = 'button';
  cancelBtn.style.cssText = [
    'margin-top: 6px',
    'padding: 8px 20px',
    'border-radius: 10px',
    'border: 1px solid #cbd5e1',
    'background: #f8fafc',
    'color: #334155',
    'font-size: 13px',
    'font-weight: 700',
    'cursor: pointer',
  ].join(';');
  cancelBtn.onclick = () => {
    clearFirebaseOtpSession();
    onCancel();
  };

  card.appendChild(title);
  card.appendChild(subtitle);
  card.appendChild(container);
  card.appendChild(cancelBtn);
  overlay.appendChild(card);
  document.body.appendChild(overlay);
  return container;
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
  removeOverlay();
}

export async function sendFirebasePhoneOtp(
  rawPhone: string,
): Promise<{ success: boolean; phoneNumber?: string; message?: string }> {
  if (!isFirebasePhoneAuthSupported()) {
    return { success: false, message: 'Firebase Web Phone Auth is available on web.' };
  }

  const digits = (rawPhone || '').replace(/\D/g, '').slice(-10);
  if (digits.length !== 10 || !/^[6-9]\d{9}$/.test(digits)) {
    return { success: false, message: 'Please enter a valid 10-digit Indian mobile number.' };
  }

  const e164 = `+91${digits}`;

  // Clean up any previous verifier/overlay before creating a fresh one
  if (recaptchaVerifier) {
    try {
      recaptchaVerifier.clear();
    } catch {}
    recaptchaVerifier = null;
  }
  removeOverlay();

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: { success: boolean; phoneNumber?: string; message?: string }) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    try {
      createRecaptchaOverlay(() => {
        finish({ success: false, message: 'Verification cancelled.' });
      });

      recaptchaVerifier = new RecaptchaVerifier(firebaseAuth, CONTAINER_ID, {
        size: 'normal',
        callback: async () => {
          try {
            if (!recaptchaVerifier) {
              throw new Error('reCAPTCHA session expired. Please try again.');
            }
            activeConfirmation = await signInWithPhoneNumber(firebaseAuth, e164, recaptchaVerifier);
            activePhone = e164;
            removeOverlay();
            finish({
              success: true,
              phoneNumber: e164,
              message: `OTP sent via Firebase SMS to ${e164}`,
            });
          } catch (err: any) {
            clearFirebaseOtpSession();
            finish({
              success: false,
              message: err?.message || 'Failed to send Firebase OTP. Please try again.',
            });
          }
        },
        'expired-callback': () => {
          clearFirebaseOtpSession();
          finish({
            success: false,
            message: 'Security check expired. Please tap Send Verification Code again.',
          });
        },
      });

      recaptchaVerifier.render().catch((err: any) => {
        clearFirebaseOtpSession();
        finish({
          success: false,
          message: err?.message || 'Could not load reCAPTCHA. Please refresh and try again.',
        });
      });
    } catch (err: any) {
      clearFirebaseOtpSession();
      finish({
        success: false,
        message: err?.message || 'Failed to initialize Firebase Phone Auth.',
      });
    }
  });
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
