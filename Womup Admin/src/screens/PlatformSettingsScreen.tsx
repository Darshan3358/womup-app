import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  Switch,
  useWindowDimensions,
} from 'react-native';
import { Settings, Save, RotateCcw, CheckCircle2, Sparkles, IndianRupee, Coins } from 'lucide-react-native';
import { ApiService } from '../services/api';

const BRAND = {
  pink: '#FF3B98',
  softPink: '#FFF1F7',
  navy: '#071B52',
  slate: '#64748B',
  border: '#E2E8F0',
  inputBorder: '#CBD5E1',
  bg: '#F8FAFC',
  white: '#FFFFFF',
  green: '#10B981',
  red: '#EF4444',
};

interface SettingsFormState {
  blueTickEligiblePoints: string;
  blueTickEligibleCustomerCount: string;
  monthlyCustomerPoints: string;
  pointsToInrRate: string;
  registrationCoinsEnabled: boolean;
  level1: string;
  level2: string;
  level3: string;
  level4: string;
  level5: string;
  level6: string;
  level7: string;
  inrLevelIncomeEnabled: boolean;
  inrLevel1: string;
  inrLevel2: string;
  inrLevel3: string;
}

const DEFAULT_FORM: SettingsFormState = {
  blueTickEligiblePoints: '2000.00',
  blueTickEligibleCustomerCount: '5',
  monthlyCustomerPoints: '2000.00',
  pointsToInrRate: '1.00',
  registrationCoinsEnabled: true,
  level1: '400',
  level2: '300',
  level3: '300',
  level4: '0',
  level5: '0',
  level6: '0',
  level7: '0',
  inrLevelIncomeEnabled: true,
  inrLevel1: '20',
  inrLevel2: '10',
  inrLevel3: '5',
};

export const PlatformSettingsScreen: React.FC = () => {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const isTablet = width >= 600 && width < 900;

  const [form, setForm] = useState<SettingsFormState>(DEFAULT_FORM);
  const [savedSnapshot, setSavedSnapshot] = useState<SettingsFormState>(DEFAULT_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const mapServerToForm = (d: any): SettingsFormState => ({
    blueTickEligiblePoints: Number(d?.blueTickEligiblePoints ?? 2000).toFixed(2),
    blueTickEligibleCustomerCount: String(Math.round(Number(d?.blueTickEligibleCustomerCount ?? 5))),
    monthlyCustomerPoints: Number(d?.monthlyCustomerPoints ?? 2000).toFixed(2),
    pointsToInrRate: Number(d?.pointsToInrRate ?? 1).toFixed(2),
    registrationCoinsEnabled: d?.registrationCoinsEnabled !== false,
    level1: String(d?.registrationLevels?.level1 ?? 400),
    level2: String(d?.registrationLevels?.level2 ?? 300),
    level3: String(d?.registrationLevels?.level3 ?? 300),
    level4: String(d?.registrationLevels?.level4 ?? 0),
    level5: String(d?.registrationLevels?.level5 ?? 0),
    level6: String(d?.registrationLevels?.level6 ?? 0),
    level7: String(d?.registrationLevels?.level7 ?? 0),
    inrLevelIncomeEnabled: d?.inrLevelIncomeEnabled !== false,
    inrLevel1: String(d?.inrLevelIncome?.level1 ?? 20),
    inrLevel2: String(d?.inrLevelIncome?.level2 ?? 10),
    inrLevel3: String(d?.inrLevelIncome?.level3 ?? 5),
  });

  const loadSettings = async () => {
    setLoading(true);
    setStatusMsg(null);
    const res = await ApiService.getPlatformSettings();
    setLoading(false);
    if (res?.success && res?.data) {
      const mapped = mapServerToForm(res.data);
      setForm(mapped);
      setSavedSnapshot(mapped);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const updateNumeric = (key: keyof SettingsFormState, allowDecimal: boolean) => (text: string) => {
    const cleaned = allowDecimal
      ? text.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')
      : text.replace(/[^0-9]/g, '');
    setForm((prev) => ({ ...prev, [key]: cleaned }));
    setStatusMsg(null);
  };

  const handleReset = () => {
    setForm(savedSnapshot);
    setStatusMsg(null);
  };

  const handleSave = async () => {
    const blueTickEligiblePoints = Number(form.blueTickEligiblePoints);
    const blueTickEligibleCustomerCount = parseInt(form.blueTickEligibleCustomerCount || '0', 10);
    const monthlyCustomerPoints = Number(form.monthlyCustomerPoints);
    const pointsToInrRate = Number(form.pointsToInrRate);
    const levels = {
      level1: Number(form.level1 || 0),
      level2: Number(form.level2 || 0),
      level3: Number(form.level3 || 0),
      level4: Number(form.level4 || 0),
      level5: Number(form.level5 || 0),
      level6: Number(form.level6 || 0),
      level7: Number(form.level7 || 0),
    };

    const inrLevelIncome = {
      level1: Number(form.inrLevel1 || 0),
      level2: Number(form.inrLevel2 || 0),
      level3: Number(form.inrLevel3 || 0),
    };

    if (
      Number.isNaN(blueTickEligiblePoints) ||
      blueTickEligiblePoints < 0 ||
      Number.isNaN(blueTickEligibleCustomerCount) ||
      blueTickEligibleCustomerCount < 0 ||
      Number.isNaN(monthlyCustomerPoints) ||
      monthlyCustomerPoints < 0 ||
      Object.values(levels).some((v) => Number.isNaN(v) || v < 0) ||
      Object.values(inrLevelIncome).some((v) => Number.isNaN(v) || v < 0)
    ) {
      setStatusMsg({ type: 'error', text: 'All points, referral levels, and INR income values must be 0 or greater.' });
      return;
    }

    if (Number.isNaN(pointsToInrRate) || pointsToInrRate <= 0) {
      setStatusMsg({ type: 'error', text: '"1 Points for inr rs" conversion rate must be greater than 0.' });
      return;
    }

    setSaving(true);
    setStatusMsg(null);
    const res = await ApiService.savePlatformSettings({
      blueTickEligiblePoints,
      blueTickEligibleCustomerCount,
      monthlyCustomerPoints,
      pointsToInrRate,
      registrationCoinsEnabled: form.registrationCoinsEnabled,
      registrationLevels: levels,
      inrLevelIncomeEnabled: form.inrLevelIncomeEnabled,
      inrLevelIncome,
    });
    setSaving(false);

    if (res?.success) {
      const mapped = res.data ? mapServerToForm(res.data) : form;
      setForm(mapped);
      setSavedSnapshot(mapped);
      setStatusMsg({ type: 'success', text: 'Settings saved and broadcasted successfully' });
      if (Platform.OS !== 'web') {
        Alert.alert('Saved', 'Settings saved and broadcasted successfully.');
      }
    } else {
      setStatusMsg({ type: 'error', text: res?.error || res?.message || 'Failed to save settings.' });
    }
  };

  const colWidth = isWide ? '23.5%' : isTablet ? '48.5%' : '100%';

  const fields: {
    key: Exclude<keyof SettingsFormState, 'registrationCoinsEnabled' | 'inrLevelIncomeEnabled'>;
    label: string;
    decimal: boolean;
    placeholder: string;
  }[] = [
    { key: 'blueTickEligiblePoints', label: 'Blue Tick Eligible Points', decimal: true, placeholder: '2000.00' },
    { key: 'blueTickEligibleCustomerCount', label: 'Blue Tick Eligible Customer Count', decimal: false, placeholder: '5' },
    { key: 'monthlyCustomerPoints', label: 'Monthly Customer Points', decimal: true, placeholder: '2000.00' },
    { key: 'pointsToInrRate', label: '1 Points for inr rs', decimal: true, placeholder: '1.00' },
  ];

  const registrationFields: {
    key: Exclude<keyof SettingsFormState, 'registrationCoinsEnabled' | 'inrLevelIncomeEnabled'>;
    label: string;
    decimal: boolean;
    placeholder: string;
  }[] = [
    { key: 'level1', label: 'Registration Level 1', decimal: false, placeholder: '400' },
    { key: 'level2', label: 'Registration Level 2', decimal: false, placeholder: '300' },
    { key: 'level3', label: 'Registration Level 3', decimal: false, placeholder: '300' },
    { key: 'level4', label: 'Registration Level 4', decimal: false, placeholder: '0' },
    { key: 'level5', label: 'Registration Level 5', decimal: false, placeholder: '0' },
    { key: 'level6', label: 'Registration Level 6', decimal: false, placeholder: '0' },
    { key: 'level7', label: 'Registration Level 7', decimal: false, placeholder: '0' },
  ];

  const inrFields: {
    key: Exclude<keyof SettingsFormState, 'registrationCoinsEnabled' | 'inrLevelIncomeEnabled'>;
    label: string;
    decimal: boolean;
    placeholder: string;
  }[] = [
    { key: 'inrLevel1', label: 'INR Level 1 (₹)', decimal: true, placeholder: '20' },
    { key: 'inrLevel2', label: 'INR Level 2 (₹)', decimal: true, placeholder: '10' },
    { key: 'inrLevel3', label: 'INR Level 3 (₹)', decimal: true, placeholder: '5' },
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Page Header */}
      <View style={styles.headerRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
          <View style={styles.headerIcon}>
            <Settings size={20} color={BRAND.pink} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.pageTitle}>Platform Settings</Text>
            <Text style={styles.pageSub}>
              Configure points, referral levels &amp; blue tick eligibility
            </Text>
          </View>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.resetBtn}
            onPress={handleReset}
            disabled={loading || saving}
            activeOpacity={0.8}
          >
            <RotateCcw size={15} color={BRAND.pink} />
            <Text style={styles.resetBtnText}>Reset</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.saveBtn, (loading || saving) && { opacity: 0.7 }]}
            onPress={handleSave}
            disabled={loading || saving}
            activeOpacity={0.85}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Save size={15} color="#FFFFFF" />
            )}
            <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save Settings'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {statusMsg && (
        <View
          style={[
            styles.statusBanner,
            statusMsg.type === 'success' ? styles.statusSuccess : styles.statusError,
          ]}
        >
          <CheckCircle2
            size={16}
            color={statusMsg.type === 'success' ? BRAND.green : BRAND.red}
          />
          <Text
            style={[
              styles.statusText,
              { color: statusMsg.type === 'success' ? '#065F46' : '#991B1B' },
            ]}
          >
            {statusMsg.text}
          </Text>
        </View>
      )}

      {/* Main Card: Reward & Blue Tick Configuration */}
      <View style={styles.card}>
        <View style={styles.cardTitleRow}>
          <Sparkles size={16} color={BRAND.pink} />
          <Text style={styles.cardTitle}>Reward &amp; Blue Tick Configuration</Text>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={BRAND.pink} />
            <Text style={styles.loadingText}>Loading platform settings...</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {fields.map((f) => {
              const isFocused = focusedKey === f.key;
              return (
                <View key={f.key} style={[styles.fieldBox, { width: colWidth as any }]}>
                  <Text style={styles.fieldLabel}>{f.label}</Text>
                  <TextInput
                    style={[styles.input, isFocused && styles.inputFocused]}
                    value={String(form[f.key])}
                    onChangeText={updateNumeric(f.key, f.decimal)}
                    onFocus={() => setFocusedKey(f.key)}
                    onBlur={() => setFocusedKey(null)}
                    keyboardType={f.decimal ? 'decimal-pad' : 'number-pad'}
                    placeholder={f.placeholder}
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* Registration Level (Shopping Coins) Card */}
      <View style={styles.card}>
        <View style={[styles.cardTitleRow, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Coins size={16} color={BRAND.pink} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Registration Level (Shopping Coins)</Text>
              <Text style={{ fontSize: 12, color: BRAND.slate, marginTop: 2 }}>
                Toggle ON/OFF to give or stop Shopping Coins referral income on registration
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View
              style={{
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 999,
                backgroundColor: form.registrationCoinsEnabled ? '#ECFDF5' : '#FEF2F2',
              }}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '700',
                  color: form.registrationCoinsEnabled ? '#059669' : '#DC2626',
                }}
              >
                {form.registrationCoinsEnabled ? 'TRUE (Active)' : 'FALSE (Off)'}
              </Text>
            </View>
            <Switch
              value={form.registrationCoinsEnabled}
              onValueChange={(val) => {
                setForm((prev) => ({ ...prev, registrationCoinsEnabled: val }));
                setStatusMsg(null);
              }}
              trackColor={{ false: '#CBD5E1', true: '#FBCFE8' }}
              thumbColor={form.registrationCoinsEnabled ? BRAND.pink : '#64748B'}
            />
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={BRAND.pink} />
          </View>
        ) : (
          <View style={[styles.grid, !form.registrationCoinsEnabled && { opacity: 0.55 }]}>
            {registrationFields.map((f) => {
              const isFocused = focusedKey === f.key;
              return (
                <View key={f.key} style={[styles.fieldBox, { width: colWidth as any }]}>
                  <Text style={styles.fieldLabel}>{f.label}</Text>
                  <TextInput
                    style={[styles.input, isFocused && styles.inputFocused]}
                    value={String(form[f.key])}
                    onChangeText={updateNumeric(f.key, f.decimal)}
                    onFocus={() => setFocusedKey(f.key)}
                    onBlur={() => setFocusedKey(null)}
                    editable={form.registrationCoinsEnabled}
                    keyboardType="number-pad"
                    placeholder={f.placeholder}
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* INR Level Income Management Card */}
      <View style={styles.card}>
        <View style={[styles.cardTitleRow, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <IndianRupee size={16} color={BRAND.pink} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>INR Level Income Management</Text>
              <Text style={{ fontSize: 12, color: BRAND.slate, marginTop: 2 }}>
                Toggle ON/OFF to give or stop App Download Cash Income (₹) to KYC-verified sponsors
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View
              style={{
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 999,
                backgroundColor: form.inrLevelIncomeEnabled ? '#ECFDF5' : '#FEF2F2',
              }}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '700',
                  color: form.inrLevelIncomeEnabled ? '#059669' : '#DC2626',
                }}
              >
                {form.inrLevelIncomeEnabled ? 'TRUE (Active)' : 'FALSE (Off)'}
              </Text>
            </View>
            <Switch
              value={form.inrLevelIncomeEnabled}
              onValueChange={(val) => {
                setForm((prev) => ({ ...prev, inrLevelIncomeEnabled: val }));
                setStatusMsg(null);
              }}
              trackColor={{ false: '#CBD5E1', true: '#FBCFE8' }}
              thumbColor={form.inrLevelIncomeEnabled ? BRAND.pink : '#64748B'}
            />
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={BRAND.pink} />
          </View>
        ) : (
          <View style={[styles.grid, !form.inrLevelIncomeEnabled && { opacity: 0.55 }]}>
            {inrFields.map((f) => {
              const isFocused = focusedKey === f.key;
              return (
                <View key={f.key} style={[styles.fieldBox, { width: colWidth as any }]}>
                  <Text style={styles.fieldLabel}>{f.label}</Text>
                  <TextInput
                    style={[styles.input, isFocused && styles.inputFocused]}
                    value={String(form[f.key])}
                    onChangeText={updateNumeric(f.key, f.decimal)}
                    onFocus={() => setFocusedKey(f.key)}
                    onBlur={() => setFocusedKey(null)}
                    editable={form.inrLevelIncomeEnabled}
                    keyboardType="decimal-pad"
                    placeholder={f.placeholder}
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              );
            })}
          </View>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: BRAND.bg,
  },
  content: {
    padding: 20,
    paddingBottom: 120,
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: BRAND.softPink,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FBCFE8',
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: BRAND.navy,
  },
  pageSub: {
    fontSize: 13,
    color: BRAND.slate,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BRAND.softPink,
    borderWidth: 1,
    borderColor: '#FBCFE8',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  resetBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: BRAND.pink,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BRAND.pink,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  statusError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  statusText: {
    fontSize: 13,
    fontWeight: '700',
  },
  card: {
    backgroundColor: BRAND.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BRAND.border,
    padding: 20,
    gap: 16,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: BRAND.border,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: BRAND.navy,
  },
  loadingWrap: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: BRAND.slate,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  fieldBox: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: BRAND.navy,
  },
  input: {
    backgroundColor: BRAND.white,
    borderWidth: 1,
    borderColor: BRAND.inputBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
    color: BRAND.navy,
  },
  inputFocused: {
    borderColor: BRAND.pink,
    borderWidth: 1.5,
  },
});
