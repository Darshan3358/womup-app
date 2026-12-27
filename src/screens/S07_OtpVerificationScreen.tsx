import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { SPACING, RADIUS } from '../theme/spacing';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { AuthService } from '../services/authService';
import { StorageService } from '../services/storageService';

export const S07_OtpVerificationScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
  const {
    setActiveScreen,
    user,
    setUser,
    goBack,
    authVerificationId,
    setAuthVerificationId,
    tempRegistration,
  } = useApp();
  const [otp, setOtp] = useState<string[]>(['', '', '', '', '', '']);
  const [timer, setTimer] = useState(30);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);

  useEffect(() => {
    if (timer > 0) {
      const interval = setInterval(() => setTimer((prev) => prev - 1), 1000);
      return () => clearInterval(interval);
    }
  }, [timer]);

  const handleKeyPress = (num: string) => {
    if (loading) return;
    setError('');
    const emptyIndex = otp.findIndex((val) => val === '');
    if (emptyIndex !== -1) {
      const nextOtp = [...otp];
      nextOtp[emptyIndex] = num;
      setOtp(nextOtp);

      // If all 6 digits entered, automatically verify
      if (emptyIndex === 5) {
        verifyOtp(nextOtp.join(''));
      }
    }
  };

  const handleDelete = () => {
    if (loading) return;
    setError('');
    const filledIndices = otp
      .map((val, idx) => (val !== '' ? idx : -1))
      .filter((idx) => idx !== -1);
    if (filledIndices.length > 0) {
      const lastFilledIndex = filledIndices[filledIndices.length - 1];
      const nextOtp = [...otp];
      nextOtp[lastFilledIndex] = '';
      setOtp(nextOtp);
    }
  };

  const isEmailAuth = Boolean(user.email && !user.phoneNumber && !user.phone);
  const displayTarget = isEmailAuth
    ? user.email
    : user.phoneNumber || (user.phone ? `+91 ${user.phone}` : '+91 Mobile Number');

  const handleResend = async () => {
    if (resending || loading || timer > 0) return;
    setResending(true);
    setError('');
    setResendSuccess(false);
    const target = isEmailAuth ? user.email : (user.phoneNumber || user.phone || '');
    try {
      if (target || authVerificationId) {
        const res = await AuthService.resendOtp(authVerificationId || undefined, target);
        if (res.success && res.verificationId) {
          setAuthVerificationId(res.verificationId);
          setTimer(30);
          setResendSuccess(true);
        } else {
          setError(res.message || 'Failed to resend Verification Code');
        }
      }
    } finally {
      setResending(false);
    }
  };

  const verifyOtp = async (code: string) => {
    if (loading) return;
    if (code.length >= 4) {
      setLoading(true);
      setError('');
      if (!authVerificationId) {
        setLoading(false);
        setError('Verification session expired. Please go back and request Verification Code again.');
        return;
      }

      const target = isEmailAuth ? user.email : (user.phoneNumber || user.phone);
      const res = await AuthService.verifyOtp(authVerificationId, code, target);
      setLoading(false);
      if (res.success) {
        if (res.isNewUser === false) {
          // Existing customer: Logged in! Go straight to Blinkit Home!
          if (res.user) {
            const updatedUser = {
              ...user,
              fullName: res.user.name || user.fullName,
              email: res.user.email || user.email,
              phoneNumber: res.user.phoneNumber || res.user.phone || user.phoneNumber,
              phone: res.user.phone || user.phone,
              shoppingCoins: res.user.shoppingCoins || user.shoppingCoins,
            };
            setUser(updatedUser);
            StorageService.saveItem(StorageService.KEYS.USER, updatedUser);
          }
          if (res.token) {
            await login(res.token, undefined, res.user);
          }
          StorageService.saveItem(StorageService.KEYS.ACTIVE_SCREEN, 'Blinkit_Home');
          setActiveScreen('Blinkit_Home');
        } else {
          // New user registration flow
          const nextUser = {
            ...user,
            email: res.email || user.email || '',
            phoneNumber: res.phoneNumber || user.phoneNumber || '',
            phone: res.phone || user.phone || '',
            isOtpVerified: true,
            justVerifiedOtp: true,
          } as any;
          setUser(nextUser);
          setActiveScreen('C08_CreateAccount');
        }
      } else {
        setError(res.message || 'Incorrect Verification Code. Please try again.');
      }
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 10 }]}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={goBack}
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Main Form Info */}
      <View style={styles.content}>
        <Text style={styles.title}>
          {isEmailAuth ? 'Email Verification' : user.email ? 'Mobile & Email Verification' : 'Mobile Verification'}
        </Text>
        <Text style={styles.subtitle}>
          {isEmailAuth
            ? 'Enter the six-digit Verification Code sent to your registered email'
            : user.email
              ? 'Enter the six-digit Verification Code sent to your mobile number and email'
              : 'Enter the six-digit Verification Code sent to your registered number'}
        </Text>

        {/* Verification Target Badge */}
        <View style={styles.sentBadge}>
          <Ionicons name={isEmailAuth ? 'mail' : 'chatbubble-ellipses'} size={16} color="#059669" />
          <Text style={styles.sentBadgeText}>
            {isEmailAuth
              ? 'Verification Code sent via Email to '
              : user.email
                ? 'Verification Code sent via SMS & Email to '
                : 'Verification Code sent via SMS to '}
            <Text style={styles.phoneBold}>{displayTarget}</Text>
            {!isEmailAuth && user.email ? ` & ${user.email}` : ''}
          </Text>
        </View>

        {/* Change Target Link */}
        <TouchableOpacity onPress={goBack} style={styles.changePhoneBtn} activeOpacity={0.7}>
          <Ionicons name="pencil-outline" size={14} color={COLORS.hotPink} />
          <Text style={styles.changePhoneText}>
            {isEmailAuth ? 'Wrong email? Change email address' : 'Wrong number? Change mobile number'}
          </Text>
        </TouchableOpacity>

        {/* Default Mobile OTP Hint */}
        {!isEmailAuth && (
          <View style={styles.defaultOtpBanner}>
            <Ionicons name="key-outline" size={15} color={COLORS.hotPink} />
            <Text style={styles.defaultOtpText}>
              OTP is <Text style={styles.defaultOtpCode}>123456</Text>
            </Text>
          </View>
        )}

        {/* 6 OTP Digit Boxes */}
        <View style={styles.otpBoxesRow}>
          {otp.map((digit, index) => {
            const isFilled = digit !== '';
            return (
              <View
                key={index}
                style={[
                  styles.otpBox,
                  isFilled && styles.otpBoxFilled,
                  error ? styles.otpBoxError : null,
                ]}
              >
                <Text style={styles.otpDigit}>{digit}</Text>
              </View>
            );
          })}
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        {/* Resend Timer */}
        <View style={styles.resendRow}>
          {timer > 0 ? (
            <Text style={styles.resendText}>
              Resend Code in <Text style={styles.timerBold}>00:{timer < 10 ? `0${timer}` : timer}</Text>
            </Text>
          ) : (
            <TouchableOpacity onPress={handleResend} disabled={resending || loading}>
              <Text style={styles.resendAction}>
                {resending ? 'Sending Verification Code...' : 'Resend Verification Code'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {resendSuccess && (
          <Text style={styles.resendSuccessText}>
            ✓ Verification Code sent successfully to {displayTarget}!
          </Text>
        )}

        {/* ── YOU'LL BE REGISTERED IN ── */}
        <View style={styles.cityContextSection}>
          <View style={styles.cityContextDivider}>
            <View style={styles.dividerLine} />
            <Text style={styles.cityContextLabel}>YOU'LL BE REGISTERED IN</Text>
            <View style={styles.dividerLine} />
          </View>
          <View style={styles.cityContextBadge}>
            <Text style={styles.cityContextEmoji}>🏙️</Text>
            <Text style={styles.cityContextCityName}>
              {user.preferredCityName || tempRegistration.preferredCityName || 'Ahmedabad'}
            </Text>
          </View>
        </View>
      </View>

      {/* On-Screen Numeric Keypad matching wireframe */}
      <View style={styles.keypad}>
        <View style={styles.keypadRow}>
          {['1', '2', '3'].map((key) => (
            <TouchableOpacity
              key={key}
              style={styles.key}
              onPress={() => handleKeyPress(key)}
            >
              <Text style={styles.keyText}>{key}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.keypadRow}>
          {['4', '5', '6'].map((key) => (
            <TouchableOpacity
              key={key}
              style={styles.key}
              onPress={() => handleKeyPress(key)}
            >
              <Text style={styles.keyText}>{key}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.keypadRow}>
          {['7', '8', '9'].map((key) => (
            <TouchableOpacity
              key={key}
              style={styles.key}
              onPress={() => handleKeyPress(key)}
            >
              <Text style={styles.keyText}>{key}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.keypadRow}>
          <TouchableOpacity style={styles.key} onPress={handleDelete}>
            <Ionicons name="backspace-outline" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.key} onPress={() => handleKeyPress('0')}>
            <Text style={styles.keyText}>0</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.key, styles.keyCheck]}
            onPress={() => verifyOtp(otp.join(''))}
          >
            <Ionicons name="checkmark" size={24} color={COLORS.white} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
  },
  header: {
    flexDirection: 'row',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
    marginTop: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.navy,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginBottom: SPACING.xl,
  },
  phoneBold: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  otpBoxesRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: SPACING.md,
  },
  otpBox: {
    width: 44,
    height: 52,
    borderRadius: RADIUS.input,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBoxFilled: {
    borderColor: COLORS.hotPink,
    backgroundColor: '#FFF4F9',
  },
  otpBoxError: {
    borderColor: COLORS.error,
  },
  otpDigit: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  sentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginBottom: 8,
    gap: 6,
  },
  sentBadgeText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#065F46',
  },
  changePhoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  changePhoneText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.hotPink,
  },
  defaultOtpBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF1F6',
    borderColor: '#FBCFE8',
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 12,
    gap: 6,
  },
  defaultOtpText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.navy,
  },
  defaultOtpCode: {
    fontWeight: '800',
    color: COLORS.hotPink,
    letterSpacing: 1.5,
  },
  spamTipBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: SPACING.lg,
    gap: 5,
  },
  spamTipText: {
    fontSize: 11.5,
    color: '#4B5563',
  },
  spamTipHighlight: {
    fontWeight: '700',
    color: '#111827',
  },
  errorText: {
    color: COLORS.error,
    fontSize: 12,
    marginBottom: SPACING.sm,
  },
  resendRow: {
    marginTop: SPACING.md,
  },
  resendText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  timerBold: {
    color: COLORS.hotPink,
    fontWeight: '700',
  },
  resendAction: {
    fontSize: 13,
    color: COLORS.hotPink,
    fontWeight: '700',
  },
  resendSuccessText: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '600',
    marginTop: 6,
    textAlign: 'center',
  },
  keypad: {
    marginBottom: 10,
  },
  keypadRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 12,
  },
  key: {
    width: 72,
    height: 52,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyCheck: {
    backgroundColor: COLORS.hotPink,
  },
  keyText: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  cityContextSection: {
    marginTop: 18,
    alignItems: 'center',
    width: '100%',
  },
  cityContextDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '80%',
    marginBottom: 8,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E5E7EB',
  },
  cityContextLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 0.8,
  },
  cityContextBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF0F7',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: '#FCE7F3',
    gap: 6,
  },
  cityContextEmoji: {
    fontSize: 14,
  },
  cityContextCityName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.hotPink,
  },
});
