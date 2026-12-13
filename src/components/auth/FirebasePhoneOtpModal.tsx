import React, { useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { firebaseConfig } from '../../config/firebase';

interface FirebasePhoneOtpModalProps {
  visible: boolean;
  phoneNumber: string; // 10-digit Indian mobile number
  onVerified: (result: { phoneNumber: string; idToken: string }) => void;
  onClose: () => void;
}

export const FirebasePhoneOtpModal: React.FC<FirebasePhoneOtpModalProps> = ({
  visible,
  phoneNumber,
  onVerified,
  onClose,
}) => {
  const webViewRef = useRef<WebView>(null);
  const [loading, setLoading] = useState(true);

  const digits = (phoneNumber || '').replace(/\D/g, '').slice(-10);
  const e164 = `+91${digits}`;

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <style>
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    body { margin: 0; padding: 20px; background: #fff; color: #0f172a; text-align: center; }
    .phone { font-size: 16px; font-weight: 700; color: #db2777; margin-bottom: 14px; }
    .hint { font-size: 13px; color: #64748b; margin-bottom: 16px; line-height: 1.4; }
    #recaptcha-container { display: flex; justify-content: center; margin: 12px 0; min-height: 78px; }
    .btn {
      width: 100%; padding: 14px; border: none; border-radius: 14px;
      background: linear-gradient(90deg, #ec4899, #8b5cf6); color: #fff;
      font-size: 15px; font-weight: 700; cursor: pointer; margin-top: 10px;
    }
    .btn:disabled { opacity: 0.6; }
    .otp-input {
      width: 100%; padding: 14px; font-size: 22px; font-weight: 700;
      letter-spacing: 8px; text-align: center; border: 1.5px solid #cbd5e1;
      border-radius: 14px; outline: none; margin: 12px 0;
    }
    .otp-input:focus { border-color: #ec4899; }
    .err { color: #dc2626; font-size: 13px; margin-top: 10px; font-weight: 600; }
    .ok { color: #059669; font-size: 13px; margin-top: 10px; font-weight: 600; }
    .hidden { display: none; }
  </style>
  <script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js"></script>
  <script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js"></script>
</head>
<body>
  <div class="phone">${e164}</div>
  <div id="step-send">
    <p class="hint">Complete verification below to receive your 6-digit SMS OTP.</p>
    <div id="recaptcha-container"></div>
    <button id="send-btn" class="btn" onclick="sendOtp()">Send SMS OTP</button>
  </div>
  <div id="step-verify" class="hidden">
    <p class="ok">SMS OTP sent to ${e164}!</p>
    <input id="otp-code" class="otp-input" type="tel" maxlength="6" placeholder="••••••" />
    <button id="verify-btn" class="btn" onclick="verifyOtp()">Verify & Continue</button>
  </div>
  <div id="status" class="err"></div>

  <script>
    var confirmationResult = null;
    var recaptchaVerifier = null;
    var config = ${JSON.stringify(firebaseConfig)};
    var targetPhone = ${JSON.stringify(e164)};

    function post(payload) {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
    }

    function setError(msg) {
      document.getElementById('status').innerText = msg || '';
    }

    try {
      if (!firebase.apps.length) firebase.initializeApp(config);
      recaptchaVerifier = new firebase.auth.RecaptchaVerifier('recaptcha-container', {
        size: 'normal',
        callback: function() { setError(''); }
      });
      recaptchaVerifier.render().then(function() {
        post({ type: 'READY' });
      }).catch(function(e) {
        setError(e.message || 'reCAPTCHA failed to load');
        post({ type: 'READY' });
      });
    } catch (e) {
      setError(e.message || 'Firebase init failed');
      post({ type: 'READY' });
    }

    function sendOtp() {
      var btn = document.getElementById('send-btn');
      btn.disabled = true;
      btn.innerText = 'Sending...';
      setError('');
      firebase.auth().signInWithPhoneNumber(targetPhone, recaptchaVerifier)
        .then(function(result) {
          confirmationResult = result;
          document.getElementById('step-send').classList.add('hidden');
          document.getElementById('step-verify').classList.remove('hidden');
          post({ type: 'OTP_SENT', phoneNumber: targetPhone });
          setTimeout(function() {
            var input = document.getElementById('otp-code');
            if (input) input.focus();
          }, 200);
        })
        .catch(function(err) {
          btn.disabled = false;
          btn.innerText = 'Send SMS OTP';
          setError(err && err.message ? err.message : 'Could not send OTP.');
          try { if (recaptchaVerifier) recaptchaVerifier.reset(); } catch (_) {}
        });
    }

    function verifyOtp() {
      var code = (document.getElementById('otp-code').value || '').trim();
      if (code.length < 6) {
        setError('Please enter the 6-digit OTP.');
        return;
      }
      var btn = document.getElementById('verify-btn');
      btn.disabled = true;
      btn.innerText = 'Verifying...';
      setError('');
      confirmationResult.confirm(code)
        .then(function(cred) { return cred.user.getIdToken(); })
        .then(function(idToken) {
          post({ type: 'VERIFIED', phoneNumber: targetPhone, idToken: idToken });
        })
        .catch(function(err) {
          btn.disabled = false;
          btn.innerText = 'Verify & Continue';
          setError(err && err.code === 'auth/invalid-verification-code'
            ? 'Incorrect OTP code. Please try again.'
            : (err && err.message ? err.message : 'Verification failed.'));
        });
    }
  </script>
</body>
</html>`;

  if (Platform.OS === 'web' || !visible) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Mobile Verification</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#475569" />
            </TouchableOpacity>
          </View>

          <View style={styles.webWrap}>
            {loading && (
              <View style={styles.loader}>
                <ActivityIndicator size="large" color="#ec4899" />
                <Text style={styles.loaderText}>Loading secure OTP verification...</Text>
              </View>
            )}
            <WebView
              ref={webViewRef}
              originWhitelist={['*']}
              source={{ html, baseUrl: `https://${firebaseConfig.authDomain}` }}
              javaScriptEnabled
              domStorageEnabled
              onLoadEnd={() => setLoading(false)}
              onMessage={(event) => {
                try {
                  const data = JSON.parse(event.nativeEvent.data || '{}');
                  if (data.type === 'READY') {
                    setLoading(false);
                  } else if (data.type === 'VERIFIED' && data.phoneNumber) {
                    onVerified({ phoneNumber: data.phoneNumber, idToken: data.idToken || '' });
                  }
                } catch {}
              }}
              style={styles.webview}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.6)',
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    overflow: 'hidden',
    maxHeight: '80%',
    minHeight: 380,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  webWrap: {
    height: 340,
    backgroundColor: '#FFFFFF',
  },
  webview: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  loader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    zIndex: 10,
  },
  loaderText: {
    marginTop: 10,
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
  },
});
