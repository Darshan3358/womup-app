import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Store,
  Lock,
  Smartphone,
  Mail,
  KeyRound,
  ArrowRight,
  ShieldCheck,
  Eye,
  EyeOff,
  RefreshCw,
  X,
  CheckCircle2,
} from 'lucide-react-native';
import { COLORS, GRADIENTS } from '../theme';
import { useVendor } from '../context/VendorAuthContext';
import { VendorApi, API_BASE } from '../services/api';
import { BeAVendorModal } from '../components/BeAVendorModal';

interface LoginScreenProps {
  onRegisterPress?: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onRegisterPress }) => {
  const [registrationEnabled, setRegistrationEnabled] = useState(true);
  const [showBeAVendor, setShowBeAVendor] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/settings/public`)
      .then((r) => r.json())
      .then((res) => {
        if (active && res?.data && typeof res.data.vendorRegistrationEnabled === 'boolean') {
          setRegistrationEnabled(res.data.vendorRegistrationEnabled);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const { login, loginWithOtp } = useVendor();

  const [authMode, setAuthMode] = useState<'PASSWORD' | 'OTP'>('PASSWORD');
  const [loading, setLoading] = useState(false);

  // Password Login state
  const [mobileOrId, setMobileOrId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const passwordRef = useRef<TextInput>(null);

  // OTP Login state (Email OTP)
  const [otpEmail, setOtpEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const otpInputRefs = useRef<(TextInput | null)[]>([]);
  const [otpSent, setOtpSent] = useState(false);
  const [otpTimer, setOtpTimer] = useState(0);
  const [verificationId, setVerificationId] = useState<string | undefined>(undefined);
  const [sendingOtp, setSendingOtp] = useState(false);

  // Forgot Password Modal state (Email OTP)
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forgotOtpSent, setForgotOtpSent] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);

  // OTP Countdown timer
  useEffect(() => {
    let interval: any;
    if (otpTimer > 0) {
      interval = setInterval(() => {
        setOtpTimer((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [otpTimer]);

  // 1. Handle Password Login
  const handlePasswordLogin = async () => {
    const trimmed = mobileOrId.trim();
    if (!trimmed) {
      Alert.alert('Required', 'Please enter your Mobile Number or Store Code.');
      return;
    }
    if (!password) {
      Alert.alert('Required', 'Please enter your password.');
      return;
    }

    setLoading(true);
    const success = await login(trimmed, password);
    setLoading(false);
    if (!success) {
      Alert.alert(
        'Login Failed',
        'Invalid credentials. Please verify your mobile number, store code, or password.',
      );
    }
  };

  // 2. Handle Send OTP (Email OTP)
  const handleSendOtp = async () => {
    const cleanEmail = otpEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      Alert.alert('Invalid Email', 'Please enter a valid registered store email address.');
      return;
    }

    setSendingOtp(true);
    const res = await VendorApi.sendOtp(cleanEmail, 'LOGIN');
    setSendingOtp(false);

    if (res.success) {
      setOtpSent(true);
      setVerificationId(res.verificationId);
      setOtpTimer(60);
      Alert.alert(
        'OTP Sent ✉️',
        `A 6-digit verification code was sent to your email:\n${cleanEmail}`,
      );
    } else {
      Alert.alert('OTP Failed', res.error || 'Could not send OTP. Please check your registered email.');
    }
  };

  // 3. Handle Verify & Login with OTP
  const handleVerifyOtpLogin = async () => {
    const code = otpDigits.join('');
    if (code.length !== 6) {
      Alert.alert('Incomplete OTP', 'Please enter all 6 digits of the OTP code.');
      return;
    }

    setLoading(true);
    const cleanEmail = otpEmail.trim().toLowerCase();
    const success = await loginWithOtp(cleanEmail, code);
    setLoading(false);

    if (!success) {
      Alert.alert('Verification Failed', 'Incorrect or expired OTP. Please check your email and try again.');
    }
  };

  // Helper for OTP box changes
  const handleOtpChange = (index: number, val: string) => {
    if (val.length > 1) {
      const clean = val.replace(/\D/g, '').slice(0, 6);
      const newArr = [...otpDigits];
      for (let i = 0; i < clean.length; i++) {
        newArr[i] = clean[i];
      }
      setOtpDigits(newArr);
      const nextFocus = Math.min(clean.length, 5);
      otpInputRefs.current[nextFocus]?.focus();
      return;
    }

    const cleaned = val.replace(/\D/g, '').slice(-1);
    const newArr = [...otpDigits];
    newArr[index] = cleaned;
    setOtpDigits(newArr);

    if (cleaned && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (index: number, e: any) => {
    if (e.nativeEvent?.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  // 4. Handle Forgot Password Flow (Email OTP)
  const handleSendForgotOtp = async () => {
    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      Alert.alert('Required', 'Please enter your registered store email address.');
      return;
    }
    setForgotLoading(true);
    const res = await VendorApi.forgotPassword(cleanEmail);
    setForgotLoading(false);
    if (res.success) {
      setForgotOtpSent(true);
      Alert.alert('OTP Sent ✉️', `Reset OTP sent to:\n${cleanEmail}`);
    } else {
      Alert.alert('Failed', res.error || 'Could not send reset OTP.');
    }
  };

  const handleResetPassword = async () => {
    if (!forgotOtp.trim() || forgotOtp.trim().length < 4) {
      Alert.alert('Required', 'Please enter the verification OTP.');
      return;
    }
    if (!newPassword.trim() || newPassword.length < 6) {
      Alert.alert('Required', 'Password must be at least 6 characters long.');
      return;
    }

    setForgotLoading(true);
    const cleanEmail = forgotEmail.trim().toLowerCase();
    const res = await VendorApi.resetPassword(cleanEmail, forgotOtp.trim(), newPassword);
    setForgotLoading(false);

    if (res.success) {
      Alert.alert('Password Reset Success 🎉', 'Your password has been updated. Please login with your new credentials.', [
        {
          text: 'OK',
          onPress: () => {
            setShowForgotModal(false);
            setAuthMode('PASSWORD');
            setMobileOrId(cleanEmail);
            setPassword(newPassword);
          },
        },
      ]);
    } else {
      Alert.alert('Error', res.error || 'Failed to reset password. Please check OTP.');
    }
  };

  return (
    <LinearGradient colors={GRADIENTS.navyHeader} style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 140 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            {/* Store Icon Header */}
            <View style={styles.iconCircle}>
              <Store size={38} color={COLORS.rose} />
            </View>

            <Text style={styles.title}>Store Login</Text>
            <Text style={styles.subtitle}>
              Vendor Partner billing terminal & counter QR collection system
            </Text>

            {/* Switch Tab: Password vs Login with OTP */}
            <View style={styles.toggleTabs}>
              <TouchableOpacity
                style={[styles.toggleBtn, authMode === 'PASSWORD' && styles.toggleBtnActive]}
                onPress={() => setAuthMode('PASSWORD')}
                activeOpacity={0.8}
              >
                <Lock size={15} color={authMode === 'PASSWORD' ? '#FFFFFF' : '#64748B'} />
                <Text style={[styles.toggleText, authMode === 'PASSWORD' && styles.toggleTextActive]}>
                  Password
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.toggleBtn, authMode === 'OTP' && styles.toggleBtnActive]}
                onPress={() => setAuthMode('OTP')}
                activeOpacity={0.8}
              >
                <Mail size={15} color={authMode === 'OTP' ? '#FFFFFF' : '#64748B'} />
                <Text style={[styles.toggleText, authMode === 'OTP' && styles.toggleTextActive]}>
                  Login with OTP
                </Text>
              </TouchableOpacity>
            </View>

            {/* TAB 1: PASSWORD LOGIN */}
            {authMode === 'PASSWORD' ? (
              <View style={styles.form}>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>📱 Mobile Number / Store Code *</Text>
                  <View style={styles.inputWrapper}>
                    <Smartphone size={18} color="#64748B" />
                    <TextInput
                      style={styles.input}
                      value={mobileOrId}
                      onChangeText={setMobileOrId}
                      placeholder="Enter mobile number or store code"
                      placeholderTextColor="#94A3B8"
                      autoCapitalize="characters"
                      returnKeyType="next"
                      onSubmitEditing={() => passwordRef.current?.focus()}
                      blurOnSubmit={false}
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <View style={styles.labelRow}>
                    <Text style={styles.label}>🔒 Password *</Text>
                    <TouchableOpacity onPress={() => setShowForgotModal(true)}>
                      <Text style={styles.forgotText}>Forgot Password?</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.inputWrapper}>
                    <Lock size={18} color="#64748B" />
                    <TextInput
                      ref={passwordRef}
                      style={styles.input}
                      value={password}
                      onChangeText={setPassword}
                      placeholder="••••••••"
                      placeholderTextColor="#94A3B8"
                      secureTextEntry={!showPassword}
                      returnKeyType="done"
                      onSubmitEditing={handlePasswordLogin}
                    />
                    <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                      {showPassword ? <EyeOff size={18} color="#64748B" /> : <Eye size={18} color="#64748B" />}
                    </TouchableOpacity>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.loginBtn}
                  onPress={handlePasswordLogin}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.loginBtnText}>Login</Text>
                      <ArrowRight size={18} color="#FFFFFF" />
                    </>
                  )}
                </TouchableOpacity>

                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>OR</Text>
                  <View style={styles.dividerLine} />
                </View>

                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => setAuthMode('OTP')}
                  activeOpacity={0.8}
                >
                  <Mail size={16} color={COLORS.navy} />
                  <Text style={styles.secondaryBtnText}>Login with Email OTP</Text>
                </TouchableOpacity>
              </View>
            ) : (
              /* TAB 2: OTP LOGIN */
              <View style={styles.form}>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>✉️ Registered Store Email *</Text>
                  <View style={styles.inputWrapper}>
                    <Mail size={18} color="#64748B" />
                    <TextInput
                      style={styles.input}
                      value={otpEmail}
                      onChangeText={setOtpEmail}
                      placeholder="e.g. store@womup.com"
                      placeholderTextColor="#94A3B8"
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />
                    <TouchableOpacity
                      style={styles.inlineSendBtn}
                      onPress={handleSendOtp}
                      disabled={sendingOtp || (otpSent && otpTimer > 0)}
                    >
                      {sendingOtp ? (
                        <ActivityIndicator color={COLORS.rose} size="small" />
                      ) : (
                        <Text style={styles.inlineSendText}>
                          {otpSent && otpTimer > 0 ? `${otpTimer}s` : otpSent ? 'Resend' : 'Send OTP'}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>

                {otpSent && (
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Enter 6-Digit Email OTP *</Text>
                    <View style={styles.otpBoxesRow}>
                      {otpDigits.map((digit, idx) => (
                        <TextInput
                          key={idx}
                          ref={(el) => { otpInputRefs.current[idx] = el; }}
                          style={[styles.otpBox, digit ? styles.otpBoxFilled : null]}
                          value={digit}
                          onChangeText={(v) => handleOtpChange(idx, v)}
                          onKeyPress={(e) => handleOtpKeyPress(idx, e)}
                          keyboardType="number-pad"
                          maxLength={6}
                          selectTextOnFocus
                          textAlign="center"
                        />
                      ))}
                    </View>
                    <Text style={styles.otpHint}>
                      We sent OTP to {otpEmail}.{' '}
                      {otpTimer > 0 ? (
                        <Text style={{ color: '#64748B' }}>Resend in 00:{otpTimer < 10 ? `0${otpTimer}` : otpTimer}</Text>
                      ) : (
                        <Text style={{ color: COLORS.rose, fontWeight: '700' }} onPress={handleSendOtp}>
                          Resend Code
                        </Text>
                      )}
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  style={[styles.loginBtn, !otpSent && styles.loginBtnDisabled]}
                  onPress={otpSent ? handleVerifyOtpLogin : handleSendOtp}
                  disabled={loading || sendingOtp}
                  activeOpacity={0.85}
                >
                  {loading || sendingOtp ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.loginBtnText}>{otpSent ? 'Verify & Login' : 'Send Verification OTP'}</Text>
                      <ArrowRight size={18} color="#FFFFFF" />
                    </>
                  )}
                </TouchableOpacity>

                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>OR</Text>
                  <View style={styles.dividerLine} />
                </View>

                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => setAuthMode('PASSWORD')}
                  activeOpacity={0.8}
                >
                  <Lock size={16} color={COLORS.navy} />
                  <Text style={styles.secondaryBtnText}>Login with Password</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Register New Store CTA */}
            {registrationEnabled && onRegisterPress && (
              <View style={styles.registerContainer}>
                <Text style={styles.registerPrompt}>New Store?</Text>
                <TouchableOpacity
                  style={styles.registerBtn}
                  onPress={onRegisterPress}
                  activeOpacity={0.85}
                >
                  <Text style={styles.registerBtnText}>Register Your Store</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Be a Vendor Enquiry CTA (always visible for lead enquiries) */}
            <TouchableOpacity
              style={{
                width: '100%',
                marginTop: 14,
                borderWidth: 1.5,
                borderColor: '#E11D48',
                backgroundColor: '#FFF1F2',
                borderRadius: 12,
                paddingVertical: 13,
                paddingHorizontal: 20,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
              onPress={() => setShowBeAVendor(true)}
              activeOpacity={0.85}
            >
              <Store size={16} color="#E11D48" />
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#E11D48' }}>
                Be a Vendor
              </Text>
            </TouchableOpacity>

            <BeAVendorModal
              visible={showBeAVendor}
              onClose={() => setShowBeAVendor(false)}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Forgot Password Modal */}
      <Modal visible={showForgotModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Reset Password</Text>
              <TouchableOpacity onPress={() => setShowForgotModal(false)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>
              Enter your registered store email to receive a verification OTP.
            </Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Registered Store Email</Text>
              <View style={styles.inputWrapper}>
                <Mail size={18} color="#64748B" />
                <TextInput
                  style={styles.input}
                  value={forgotEmail}
                  onChangeText={setForgotEmail}
                  placeholder="store@womup.com"
                  placeholderTextColor="#94A3B8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
            </View>

            {!forgotOtpSent ? (
              <TouchableOpacity
                style={styles.loginBtn}
                onPress={handleSendForgotOtp}
                disabled={forgotLoading}
              >
                {forgotLoading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.loginBtnText}>Send Reset OTP</Text>}
              </TouchableOpacity>
            ) : (
              <>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>6-Digit OTP</Text>
                  <View style={styles.inputWrapper}>
                    <KeyRound size={18} color="#64748B" />
                    <TextInput
                      style={styles.input}
                      value={forgotOtp}
                      onChangeText={setForgotOtp}
                      placeholder="Enter 6-digit OTP"
                      placeholderTextColor="#94A3B8"
                      keyboardType="number-pad"
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Create New Password (min 6 chars)</Text>
                  <View style={styles.inputWrapper}>
                    <Lock size={18} color="#64748B" />
                    <TextInput
                      style={styles.input}
                      value={newPassword}
                      onChangeText={setNewPassword}
                      placeholder="••••••••"
                      placeholderTextColor="#94A3B8"
                      secureTextEntry
                    />
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.loginBtn}
                  onPress={handleResetPassword}
                  disabled={forgotLoading}
                >
                  {forgotLoading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.loginBtnText}>Update Password & Login</Text>}
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    paddingVertical: 40,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 8,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFE4E6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 18,
    lineHeight: 18,
  },
  toggleTabs: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 18,
    gap: 4,
  },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 11,
    gap: 6,
  },
  toggleBtnActive: {
    backgroundColor: COLORS.navy,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  toggleTextActive: {
    color: '#FFFFFF',
  },
  form: {
    width: '100%',
    gap: 14,
  },
  inputGroup: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  forgotText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.rose,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    gap: 10,
  },
  prefixText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    fontWeight: '600',
  },
  inlineSendBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFE4E6',
  },
  inlineSendText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.rose,
  },
  otpBoxesRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginVertical: 10,
    width: '100%',
    maxWidth: 360,
    alignSelf: 'center',
  },
  otpBox: {
    flex: 1,
    minWidth: 0,
    maxWidth: 48,
    height: 50,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    paddingHorizontal: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
  otpBoxFilled: {
    borderColor: COLORS.navy,
    backgroundColor: '#FFFFFF',
  },
  otpHint: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 4,
  },
  loginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.rose,
    height: 50,
    borderRadius: 14,
    gap: 8,
    marginTop: 6,
    shadowColor: COLORS.rose,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  loginBtnDisabled: {
    opacity: 0.7,
  },
  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 4,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dividerText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    height: 46,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy,
  },
  demoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ECFDF5',
    padding: 8,
    borderRadius: 10,
    gap: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    marginTop: 16,
    width: '100%',
  },
  demoText: {
    fontSize: 11,
    color: '#065F46',
  },
  registerContainer: {
    width: '100%',
    alignItems: 'center',
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 6,
  },
  registerPrompt: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
  },
  registerBtn: {
    backgroundColor: '#EFF6FF',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
  },
  registerBtnText: {
    fontSize: 14,
    color: '#2563EB',
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 22,
    gap: 14,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 16,
  },
});
