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
import {
  Settings,
  Save,
  RotateCcw,
  CheckCircle2,
  Sparkles,
  IndianRupee,
  Coins,
  Plus,
  Trash2,
  Users,
  Landmark,
  Tag,
} from 'lucide-react-native';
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

interface LevelEntry {
  level: number;
  key: string;
  value: string;
}

interface SettingsFormState {
  blueTickEligiblePoints: string;
  blueTickEligibleCustomerCount: string;
  monthlyCustomerPoints: string;
  pointsToInrRate: string;
  registrationCoinsEnabled: boolean;
  regLevels: LevelEntry[];
  inrLevelIncomeEnabled: boolean;
  inrLevels: LevelEntry[];
  teamLevelIncomeEnabled: boolean;
  teamVegIncomePercent: string;
  teamOtherIncomePercent: string;
  withdrawalRulesEnabled: boolean;
  minWithdrawalAmount: string;
  withdrawalFeeType: 'PERCENTAGE' | 'FLAT';
  withdrawalFeeValue: string;
  tdsPercent: string;
  shoppingDiscountEnabled: boolean;
  vendorRegistrationEnabled: boolean;
  vendorProfileEditEnabled: boolean;
  darkStoreRegistrationEnabled: boolean;
  darkStoreProfileEditEnabled: boolean;
  shoppingCoinsMaxUsagePercent: string;
  shoppingCoinsEarnPercent: string;
  womupMoneyMaxUsagePercent: string;
  womupMoneyEarnPercent: string;
}

const DEFAULT_REG_LEVELS: LevelEntry[] = [
  { level: 1, key: 'level1', value: '400' },
  { level: 2, key: 'level2', value: '300' },
  { level: 3, key: 'level3', value: '300' },
  { level: 4, key: 'level4', value: '0' },
  { level: 5, key: 'level5', value: '0' },
  { level: 6, key: 'level6', value: '0' },
  { level: 7, key: 'level7', value: '0' },
];

const DEFAULT_INR_LEVELS: LevelEntry[] = [
  { level: 1, key: 'level1', value: '20' },
  { level: 2, key: 'level2', value: '10' },
  { level: 3, key: 'level3', value: '5' },
];

const DEFAULT_FORM: SettingsFormState = {
  blueTickEligiblePoints: '2000.00',
  blueTickEligibleCustomerCount: '5',
  monthlyCustomerPoints: '2000.00',
  pointsToInrRate: '1.00',
  registrationCoinsEnabled: true,
  regLevels: DEFAULT_REG_LEVELS,
  inrLevelIncomeEnabled: true,
  inrLevels: DEFAULT_INR_LEVELS,
  teamLevelIncomeEnabled: true,
  teamVegIncomePercent: '3',
  teamOtherIncomePercent: '0.4',
  withdrawalRulesEnabled: true,
  minWithdrawalAmount: '1000',
  withdrawalFeeType: 'PERCENTAGE',
  withdrawalFeeValue: '0',
  tdsPercent: '20',
  shoppingDiscountEnabled: true,
  vendorRegistrationEnabled: true,
  vendorProfileEditEnabled: true,
  darkStoreRegistrationEnabled: true,
  darkStoreProfileEditEnabled: true,
  shoppingCoinsMaxUsagePercent: '20',
  shoppingCoinsEarnPercent: '1',
  womupMoneyMaxUsagePercent: '100',
  womupMoneyEarnPercent: '0',
};

function parseLevelsFromServer(rawMap: any, fallback: LevelEntry[]): LevelEntry[] {
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) {
    return fallback.map((item) => ({ ...item }));
  }
  const entries = Object.entries(rawMap)
    .map(([k, v]) => {
      const m = /^level(\d+)$/i.exec(k.trim());
      if (!m) return null;
      const lvl = parseInt(m[1], 10);
      return {
        level: lvl,
        key: `level${lvl}`,
        value: String(v ?? 0),
      };
    })
    .filter((x): x is LevelEntry => Boolean(x))
    .sort((a, b) => a.level - b.level);

  return entries.length > 0 ? entries : fallback.map((item) => ({ ...item }));
}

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
    regLevels: parseLevelsFromServer(d?.registrationLevels, DEFAULT_REG_LEVELS),
    inrLevelIncomeEnabled: d?.inrLevelIncomeEnabled !== false,
    inrLevels: parseLevelsFromServer(d?.inrLevelIncome, DEFAULT_INR_LEVELS),
    teamLevelIncomeEnabled: d?.teamLevelIncomeEnabled !== false,
    teamVegIncomePercent: String(d?.teamVegIncomePercent ?? 3),
    teamOtherIncomePercent: String(d?.teamOtherIncomePercent ?? 0.4),
    withdrawalRulesEnabled: d?.withdrawalRulesEnabled !== false,
    minWithdrawalAmount: String(d?.minWithdrawalAmount ?? 1000),
    withdrawalFeeType: String(d?.withdrawalFeeType || '').toUpperCase() === 'FLAT' ? 'FLAT' : 'PERCENTAGE',
    withdrawalFeeValue: String(d?.withdrawalFeeValue ?? 0),
    tdsPercent: String(d?.tdsPercent ?? 20),
    shoppingDiscountEnabled: d?.shoppingDiscountEnabled !== false,
    vendorRegistrationEnabled: d?.vendorRegistrationEnabled !== false,
    vendorProfileEditEnabled: d?.vendorProfileEditEnabled !== false,
    darkStoreRegistrationEnabled: d?.darkStoreRegistrationEnabled !== false,
    darkStoreProfileEditEnabled: d?.darkStoreProfileEditEnabled !== false,
    shoppingCoinsMaxUsagePercent: String(d?.shoppingCoinsMaxUsagePercent ?? 20),
    shoppingCoinsEarnPercent: String(d?.shoppingCoinsEarnPercent ?? 1),
    womupMoneyMaxUsagePercent: String(d?.womupMoneyMaxUsagePercent ?? 100),
    womupMoneyEarnPercent: String(d?.womupMoneyEarnPercent ?? 0),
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

  const updateBaseNumeric = (
    key:
      | 'blueTickEligiblePoints'
      | 'blueTickEligibleCustomerCount'
      | 'monthlyCustomerPoints'
      | 'pointsToInrRate'
      | 'teamVegIncomePercent'
      | 'teamOtherIncomePercent'
      | 'minWithdrawalAmount'
      | 'withdrawalFeeValue'
      | 'tdsPercent'
      | 'shoppingCoinsMaxUsagePercent'
      | 'shoppingCoinsEarnPercent'
      | 'womupMoneyMaxUsagePercent'
      | 'womupMoneyEarnPercent',
    allowDecimal: boolean,
  ) => (text: string) => {
    const cleaned = allowDecimal
      ? text.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')
      : text.replace(/[^0-9]/g, '');
    setForm((prev) => ({ ...prev, [key]: cleaned }));
    setStatusMsg(null);
  };

  const updateLevelValue = (section: 'regLevels' | 'inrLevels', levelKey: string, allowDecimal: boolean) => (text: string) => {
    const cleaned = allowDecimal
      ? text.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')
      : text.replace(/[^0-9]/g, '');
    setForm((prev) => ({
      ...prev,
      [section]: prev[section].map((item) =>
        item.key === levelKey ? { ...item, value: cleaned } : item,
      ),
    }));
    setStatusMsg(null);
  };

  const handleAddLevel = (section: 'regLevels' | 'inrLevels') => {
    setForm((prev) => {
      const list = prev[section];
      const nextNum = list.length > 0 ? Math.max(...list.map((l) => l.level)) + 1 : 1;
      return {
        ...prev,
        [section]: [...list, { level: nextNum, key: `level${nextNum}`, value: '0' }],
      };
    });
    setStatusMsg(null);
  };

  const handleRemoveLevel = (section: 'regLevels' | 'inrLevels', levelKey: string) => {
    setForm((prev) => {
      if (prev[section].length <= 1) return prev;
      const filtered = prev[section]
        .filter((item) => item.key !== levelKey)
        .map((item, idx) => ({
          level: idx + 1,
          key: `level${idx + 1}`,
          value: item.value,
        }));
      return { ...prev, [section]: filtered };
    });
    setStatusMsg(null);
  };

  const handleToggleSection = async (
    field:
      | 'registrationCoinsEnabled'
      | 'inrLevelIncomeEnabled'
      | 'teamLevelIncomeEnabled'
      | 'withdrawalRulesEnabled'
      | 'shoppingDiscountEnabled'
      | 'vendorRegistrationEnabled'
      | 'vendorProfileEditEnabled'
      | 'darkStoreRegistrationEnabled'
      | 'darkStoreProfileEditEnabled',
    val: boolean,
  ) => {
    const nextForm = { ...form, [field]: val };
    setForm(nextForm);
    setStatusMsg(null);

    const registrationLevels: Record<string, number> = {};
    for (const item of nextForm.regLevels) {
      registrationLevels[item.key] = Number(item.value || 0);
    }
    const inrLevelIncome: Record<string, number> = {};
    for (const item of nextForm.inrLevels) {
      inrLevelIncome[item.key] = Number(item.value || 0);
    }

    setSaving(true);
    const res = await ApiService.savePlatformSettings({
      blueTickEligiblePoints: Number(nextForm.blueTickEligiblePoints || 0),
      blueTickEligibleCustomerCount: parseInt(nextForm.blueTickEligibleCustomerCount || '0', 10),
      monthlyCustomerPoints: Number(nextForm.monthlyCustomerPoints || 0),
      pointsToInrRate: Math.max(0.01, Number(nextForm.pointsToInrRate || 1)),
      registrationCoinsEnabled: nextForm.registrationCoinsEnabled,
      registrationLevels,
      inrLevelIncomeEnabled: nextForm.inrLevelIncomeEnabled,
      inrLevelIncome,
      teamLevelIncomeEnabled: nextForm.teamLevelIncomeEnabled,
      teamVegIncomePercent: Number(nextForm.teamVegIncomePercent || 0),
      teamOtherIncomePercent: Number(nextForm.teamOtherIncomePercent || 0),
      withdrawalRulesEnabled: nextForm.withdrawalRulesEnabled,
      minWithdrawalAmount: Math.max(1, Number(nextForm.minWithdrawalAmount || 1000)),
      withdrawalFeeType: nextForm.withdrawalFeeType,
      withdrawalFeeValue: Number(nextForm.withdrawalFeeValue || 0),
      tdsPercent: Number(nextForm.tdsPercent || 0),
      shoppingDiscountEnabled: nextForm.shoppingDiscountEnabled,
      vendorRegistrationEnabled: nextForm.vendorRegistrationEnabled,
      vendorProfileEditEnabled: nextForm.vendorProfileEditEnabled,
      darkStoreRegistrationEnabled: nextForm.darkStoreRegistrationEnabled,
      darkStoreProfileEditEnabled: nextForm.darkStoreProfileEditEnabled,
      shoppingCoinsMaxUsagePercent: Number(nextForm.shoppingCoinsMaxUsagePercent || 0),
      shoppingCoinsEarnPercent: Number(nextForm.shoppingCoinsEarnPercent || 0),
      womupMoneyMaxUsagePercent: Number(nextForm.womupMoneyMaxUsagePercent || 0),
      womupMoneyEarnPercent: Number(nextForm.womupMoneyEarnPercent || 0),
    });
    setSaving(false);

    if (res?.success) {
      const mapped = res.data ? mapServerToForm(res.data) : nextForm;
      setForm(mapped);
      setSavedSnapshot(mapped);
      const label =
        field === 'inrLevelIncomeEnabled'
          ? 'INR Level Income'
          : field === 'teamLevelIncomeEnabled'
          ? '7-Level Team Income'
          : field === 'withdrawalRulesEnabled'
          ? 'Withdrawal & Payout Rules'
          : field === 'shoppingDiscountEnabled'
          ? 'Shopping Discount & Wallet Limits'
          : field === 'vendorRegistrationEnabled'
          ? 'Vendor Self-Registration'
          : field === 'vendorProfileEditEnabled'
          ? 'Vendor Profile Edit'
          : field === 'darkStoreRegistrationEnabled'
          ? 'Dark Store Self-Registration'
          : field === 'darkStoreProfileEditEnabled'
          ? 'Dark Store Profile Edit'
          : 'Registration Level Coins';
      setStatusMsg({
        type: 'success',
        text: `${label} turned ${val ? 'ON (TRUE)' : 'OFF (FALSE)'} and saved.`,
      });
    } else {
      setStatusMsg({ type: 'error', text: res?.error || res?.message || 'Failed to update toggle.' });
    }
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

    const registrationLevels: Record<string, number> = {};
    for (const item of form.regLevels) {
      registrationLevels[item.key] = Number(item.value || 0);
    }

    const inrLevelIncome: Record<string, number> = {};
    for (const item of form.inrLevels) {
      inrLevelIncome[item.key] = Number(item.value || 0);
    }
    const teamVegIncomePercent = Number(form.teamVegIncomePercent || 0);
    const teamOtherIncomePercent = Number(form.teamOtherIncomePercent || 0);
    const minWithdrawalAmount = Number(form.minWithdrawalAmount || 0);
    const withdrawalFeeValue = Number(form.withdrawalFeeValue || 0);
    const tdsPercent = Number(form.tdsPercent || 0);
    const shoppingCoinsMaxUsagePercent = Number(form.shoppingCoinsMaxUsagePercent || 0);
    const shoppingCoinsEarnPercent = Number(form.shoppingCoinsEarnPercent || 0);
    const womupMoneyMaxUsagePercent = Number(form.womupMoneyMaxUsagePercent || 0);
    const womupMoneyEarnPercent = Number(form.womupMoneyEarnPercent || 0);

    if (
      Number.isNaN(blueTickEligiblePoints) ||
      blueTickEligiblePoints < 0 ||
      Number.isNaN(blueTickEligibleCustomerCount) ||
      blueTickEligibleCustomerCount < 0 ||
      Number.isNaN(monthlyCustomerPoints) ||
      monthlyCustomerPoints < 0 ||
      Number.isNaN(teamVegIncomePercent) ||
      teamVegIncomePercent < 0 ||
      Number.isNaN(teamOtherIncomePercent) ||
      teamOtherIncomePercent < 0 ||
      Number.isNaN(minWithdrawalAmount) ||
      minWithdrawalAmount < 1 ||
      Number.isNaN(withdrawalFeeValue) ||
      withdrawalFeeValue < 0 ||
      Number.isNaN(tdsPercent) ||
      tdsPercent < 0 ||
      Number.isNaN(shoppingCoinsMaxUsagePercent) ||
      shoppingCoinsMaxUsagePercent < 0 ||
      shoppingCoinsMaxUsagePercent > 100 ||
      Number.isNaN(shoppingCoinsEarnPercent) ||
      shoppingCoinsEarnPercent < 0 ||
      shoppingCoinsEarnPercent > 100 ||
      Number.isNaN(womupMoneyMaxUsagePercent) ||
      womupMoneyMaxUsagePercent < 0 ||
      womupMoneyMaxUsagePercent > 100 ||
      Number.isNaN(womupMoneyEarnPercent) ||
      womupMoneyEarnPercent < 0 ||
      womupMoneyEarnPercent > 100 ||
      Object.values(registrationLevels).some((v) => Number.isNaN(v) || v < 0) ||
      Object.values(inrLevelIncome).some((v) => Number.isNaN(v) || v < 0)
    ) {
      setStatusMsg({ type: 'error', text: 'Please enter valid non-negative numbers (percentages 0-100%, min withdrawal >= ₹1).' });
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
      registrationLevels,
      inrLevelIncomeEnabled: form.inrLevelIncomeEnabled,
      inrLevelIncome,
      teamLevelIncomeEnabled: form.teamLevelIncomeEnabled,
      teamVegIncomePercent,
      teamOtherIncomePercent,
      withdrawalRulesEnabled: form.withdrawalRulesEnabled,
      minWithdrawalAmount,
      withdrawalFeeType: form.withdrawalFeeType,
      withdrawalFeeValue,
      tdsPercent,
      shoppingDiscountEnabled: form.shoppingDiscountEnabled,
      shoppingCoinsMaxUsagePercent,
      shoppingCoinsEarnPercent,
      womupMoneyMaxUsagePercent,
      womupMoneyEarnPercent,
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

  const baseFields: {
    key: 'blueTickEligiblePoints' | 'blueTickEligibleCustomerCount' | 'monthlyCustomerPoints' | 'pointsToInrRate';
    label: string;
    decimal: boolean;
    placeholder: string;
  }[] = [
    { key: 'blueTickEligiblePoints', label: 'Blue Tick Eligible Points', decimal: true, placeholder: '2000.00' },
    { key: 'blueTickEligibleCustomerCount', label: 'Blue Tick Eligible Customer Count', decimal: false, placeholder: '5' },
    { key: 'monthlyCustomerPoints', label: 'Monthly Customer Points', decimal: true, placeholder: '2000.00' },
    { key: 'pointsToInrRate', label: '1 Points for inr rs', decimal: true, placeholder: '1.00' },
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

      {/* Card 1: Reward & Blue Tick Configuration */}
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
            {baseFields.map((f) => {
              const isFocused = focusedKey === f.key;
              return (
                <View key={f.key} style={[styles.fieldBox, { width: colWidth as any }]}>
                  <Text style={styles.fieldLabel}>{f.label}</Text>
                  <TextInput
                    style={[styles.input, isFocused && styles.inputFocused]}
                    value={form[f.key]}
                    onChangeText={updateBaseNumeric(f.key, f.decimal)}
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

      {/* Card 2: Registration Level (Shopping Coins) */}
      <View style={styles.card}>
        <View style={[styles.cardTitleRow, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Coins size={16} color={BRAND.pink} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Registration Level (Shopping Coins)</Text>
              <Text style={styles.cardSub}>
                Toggle ON/OFF to give or stop Shopping Coins referral income on registration
              </Text>
            </View>
          </View>

          <View style={styles.cardHeaderControls}>
            <TouchableOpacity
              style={styles.addLevelBtn}
              onPress={() => handleAddLevel('regLevels')}
              disabled={loading || saving}
              activeOpacity={0.8}
            >
              <Plus size={14} color={BRAND.pink} />
              <Text style={styles.addLevelBtnText}>Add Level</Text>
            </TouchableOpacity>

            <View
              style={[
                styles.togglePill,
                { backgroundColor: form.registrationCoinsEnabled ? '#ECFDF5' : '#FEF2F2' },
              ]}
            >
              <Text
                style={[
                  styles.togglePillText,
                  { color: form.registrationCoinsEnabled ? '#059669' : '#DC2626' },
                ]}
              >
                {form.registrationCoinsEnabled ? 'TRUE (Active)' : 'FALSE (Off)'}
              </Text>
            </View>
            <Switch
              value={form.registrationCoinsEnabled}
              onValueChange={(val) => handleToggleSection('registrationCoinsEnabled', val)}
              disabled={loading || saving}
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
            {form.regLevels.map((item) => {
              const focusId = `reg_${item.key}`;
              const isFocused = focusedKey === focusId;
              return (
                <View key={item.key} style={[styles.fieldBox, { width: colWidth as any }]}>
                  <View style={styles.fieldLabelRow}>
                    <Text style={styles.fieldLabel}>Registration Level {item.level}</Text>
                    {form.regLevels.length > 1 && (
                      <TouchableOpacity
                        onPress={() => handleRemoveLevel('regLevels', item.key)}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      >
                        <Trash2 size={13} color="#94A3B8" />
                      </TouchableOpacity>
                    )}
                  </View>
                  <TextInput
                    style={[styles.input, isFocused && styles.inputFocused]}
                    value={item.value}
                    onChangeText={updateLevelValue('regLevels', item.key, false)}
                    onFocus={() => setFocusedKey(focusId)}
                    onBlur={() => setFocusedKey(null)}
                    editable={form.registrationCoinsEnabled}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* Card 3: INR Level Income Management */}
      <View style={styles.card}>
        <View style={[styles.cardTitleRow, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <IndianRupee size={16} color={BRAND.pink} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>INR Level Income Management</Text>
              <Text style={styles.cardSub}>
                Toggle ON/OFF to give or stop App Download Cash Income (₹) to KYC-verified sponsors
              </Text>
            </View>
          </View>

          <View style={styles.cardHeaderControls}>
            <TouchableOpacity
              style={styles.addLevelBtn}
              onPress={() => handleAddLevel('inrLevels')}
              disabled={loading || saving}
              activeOpacity={0.8}
            >
              <Plus size={14} color={BRAND.pink} />
              <Text style={styles.addLevelBtnText}>Add Level</Text>
            </TouchableOpacity>

            <View
              style={[
                styles.togglePill,
                { backgroundColor: form.inrLevelIncomeEnabled ? '#ECFDF5' : '#FEF2F2' },
              ]}
            >
              <Text
                style={[
                  styles.togglePillText,
                  { color: form.inrLevelIncomeEnabled ? '#059669' : '#DC2626' },
                ]}
              >
                {form.inrLevelIncomeEnabled ? 'TRUE (Active)' : 'FALSE (Off)'}
              </Text>
            </View>
            <Switch
              value={form.inrLevelIncomeEnabled}
              onValueChange={(val) => handleToggleSection('inrLevelIncomeEnabled', val)}
              disabled={loading || saving}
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
            {form.inrLevels.map((item) => {
              const focusId = `inr_${item.key}`;
              const isFocused = focusedKey === focusId;
              return (
                <View key={item.key} style={[styles.fieldBox, { width: colWidth as any }]}>
                  <View style={styles.fieldLabelRow}>
                    <Text style={styles.fieldLabel}>INR Level {item.level} (₹)</Text>
                    {form.inrLevels.length > 1 && (
                      <TouchableOpacity
                        onPress={() => handleRemoveLevel('inrLevels', item.key)}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      >
                        <Trash2 size={13} color="#94A3B8" />
                      </TouchableOpacity>
                    )}
                  </View>
                  <TextInput
                    style={[styles.input, isFocused && styles.inputFocused]}
                    value={item.value}
                    onChangeText={updateLevelValue('inrLevels', item.key, true)}
                    onFocus={() => setFocusedKey(focusId)}
                    onBlur={() => setFocusedKey(null)}
                    editable={form.inrLevelIncomeEnabled}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* Card 4: 7-Level Team Income Management */}
      <View style={styles.card}>
        <View style={[styles.cardTitleRow, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Users size={16} color={BRAND.pink} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>7-Level Team Income Management</Text>
              <Text style={styles.cardSub}>
                Toggle ON/OFF to give or stop 7-Level Team GMV commission and configure Vegetables / Other %
              </Text>
            </View>
          </View>

          <View style={styles.cardHeaderControls}>
            <View
              style={[
                styles.togglePill,
                { backgroundColor: form.teamLevelIncomeEnabled ? '#ECFDF5' : '#FEF2F2' },
              ]}
            >
              <Text
                style={[
                  styles.togglePillText,
                  { color: form.teamLevelIncomeEnabled ? '#059669' : '#DC2626' },
                ]}
              >
                {form.teamLevelIncomeEnabled ? 'TRUE (Active)' : 'FALSE (Off)'}
              </Text>
            </View>
            <Switch
              value={form.teamLevelIncomeEnabled}
              onValueChange={(val) => handleToggleSection('teamLevelIncomeEnabled', val)}
              disabled={loading || saving}
              trackColor={{ false: '#CBD5E1', true: '#FBCFE8' }}
              thumbColor={form.teamLevelIncomeEnabled ? BRAND.pink : '#64748B'}
            />
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={BRAND.pink} />
          </View>
        ) : (
          <View style={[styles.grid, !form.teamLevelIncomeEnabled && { opacity: 0.55 }]}>
            <View style={[styles.fieldBox, { width: colWidth as any }]}>
              <Text style={styles.fieldLabel}>Vegetables Income (%)</Text>
              <TextInput
                style={[styles.input, focusedKey === 'teamVegIncomePercent' && styles.inputFocused]}
                value={form.teamVegIncomePercent}
                onChangeText={updateBaseNumeric('teamVegIncomePercent', true)}
                onFocus={() => setFocusedKey('teamVegIncomePercent')}
                onBlur={() => setFocusedKey(null)}
                editable={form.teamLevelIncomeEnabled}
                keyboardType="decimal-pad"
                placeholder="3"
                placeholderTextColor="#94A3B8"
              />
            </View>
            <View style={[styles.fieldBox, { width: colWidth as any }]}>
              <Text style={styles.fieldLabel}>Other Products Income (%)</Text>
              <TextInput
                style={[styles.input, focusedKey === 'teamOtherIncomePercent' && styles.inputFocused]}
                value={form.teamOtherIncomePercent}
                onChangeText={updateBaseNumeric('teamOtherIncomePercent', true)}
                onFocus={() => setFocusedKey('teamOtherIncomePercent')}
                onBlur={() => setFocusedKey(null)}
                editable={form.teamLevelIncomeEnabled}
                keyboardType="decimal-pad"
                placeholder="0.4"
                placeholderTextColor="#94A3B8"
              />
            </View>
          </View>
        )}
      </View>

      {/* Card 5: Withdrawal & Payout Rules */}
      <View style={styles.card}>
        <View style={[styles.cardTitleRow, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Landmark size={16} color={BRAND.pink} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Withdrawal &amp; Payout Rules</Text>
              <Text style={styles.cardSub}>
                Configure minimum withdrawal amount (₹), dynamic withdrawal fee (% or flat), and TDS %
              </Text>
            </View>
          </View>

          <View style={styles.cardHeaderControls}>
            <View
              style={[
                styles.togglePill,
                { backgroundColor: form.withdrawalRulesEnabled ? '#ECFDF5' : '#FEF2F2' },
              ]}
            >
              <Text
                style={[
                  styles.togglePillText,
                  { color: form.withdrawalRulesEnabled ? '#059669' : '#DC2626' },
                ]}
              >
                {form.withdrawalRulesEnabled ? 'TRUE (Active)' : 'FALSE (Off)'}
              </Text>
            </View>
            <Switch
              value={form.withdrawalRulesEnabled}
              onValueChange={(val) => handleToggleSection('withdrawalRulesEnabled', val)}
              disabled={loading || saving}
              trackColor={{ false: '#CBD5E1', true: '#FBCFE8' }}
              thumbColor={form.withdrawalRulesEnabled ? BRAND.pink : '#64748B'}
            />
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={BRAND.pink} />
          </View>
        ) : (
          <View style={[styles.grid, !form.withdrawalRulesEnabled && { opacity: 0.55 }]}>
            <View style={[styles.fieldBox, { width: colWidth as any }]}>
              <Text style={styles.fieldLabel}>Minimum Withdrawal (₹)</Text>
              <TextInput
                style={[styles.input, focusedKey === 'minWithdrawalAmount' && styles.inputFocused]}
                value={form.minWithdrawalAmount}
                onChangeText={updateBaseNumeric('minWithdrawalAmount', false)}
                onFocus={() => setFocusedKey('minWithdrawalAmount')}
                onBlur={() => setFocusedKey(null)}
                keyboardType="number-pad"
                placeholder="1000"
                placeholderTextColor="#94A3B8"
              />
            </View>

            <View style={[styles.fieldBox, { width: colWidth as any }]}>
              <Text style={styles.fieldLabel}>Withdrawal Fee Type</Text>
              <View style={{ flexDirection: 'row', gap: 8, height: 44 }}>
                <TouchableOpacity
                  style={{
                    flex: 1,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: form.withdrawalFeeType === 'PERCENTAGE' ? BRAND.pink : BRAND.inputBorder,
                    backgroundColor: form.withdrawalFeeType === 'PERCENTAGE' ? BRAND.softPink : BRAND.white,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  onPress={() => {
                    setForm((prev) => ({ ...prev, withdrawalFeeType: 'PERCENTAGE' }));
                    setStatusMsg(null);
                  }}
                  disabled={!form.withdrawalRulesEnabled}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: form.withdrawalFeeType === 'PERCENTAGE' ? BRAND.pink : BRAND.navy,
                    }}
                  >
                    Percentage (%)
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    flex: 1,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: form.withdrawalFeeType === 'FLAT' ? BRAND.pink : BRAND.inputBorder,
                    backgroundColor: form.withdrawalFeeType === 'FLAT' ? BRAND.softPink : BRAND.white,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  onPress={() => {
                    setForm((prev) => ({ ...prev, withdrawalFeeType: 'FLAT' }));
                    setStatusMsg(null);
                  }}
                  disabled={!form.withdrawalRulesEnabled}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: form.withdrawalFeeType === 'FLAT' ? BRAND.pink : BRAND.navy,
                    }}
                  >
                    Flat (₹)
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={[styles.fieldBox, { width: colWidth as any }]}>
              <Text style={styles.fieldLabel}>
                Withdrawal Fee ({form.withdrawalFeeType === 'FLAT' ? '₹' : '%'})
              </Text>
              <TextInput
                style={[styles.input, focusedKey === 'withdrawalFeeValue' && styles.inputFocused]}
                value={form.withdrawalFeeValue}
                onChangeText={updateBaseNumeric('withdrawalFeeValue', true)}
                onFocus={() => setFocusedKey('withdrawalFeeValue')}
                onBlur={() => setFocusedKey(null)}
                editable={form.withdrawalRulesEnabled}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor="#94A3B8"
              />
            </View>

            <View style={[styles.fieldBox, { width: colWidth as any }]}>
              <Text style={styles.fieldLabel}>TDS Deduction (%)</Text>
              <TextInput
                style={[styles.input, focusedKey === 'tdsPercent' && styles.inputFocused]}
                value={form.tdsPercent}
                onChangeText={updateBaseNumeric('tdsPercent', true)}
                onFocus={() => setFocusedKey('tdsPercent')}
                onBlur={() => setFocusedKey(null)}
                editable={form.withdrawalRulesEnabled}
                keyboardType="decimal-pad"
                placeholder="20"
                placeholderTextColor="#94A3B8"
              />
            </View>
          </View>
        )}
      </View>

      {/* Card 6: Shopping Discount & Wallet Limits */}
      <View style={styles.card}>
        <View style={[styles.cardTitleRow, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Tag size={16} color={BRAND.pink} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Shopping Discount &amp; Wallet Limits</Text>
              <Text style={styles.cardSub}>
                Configure dynamic Shopping Coins &amp; Womup Money usage / earn percentages (%)
              </Text>
            </View>
          </View>

          <View style={styles.cardHeaderControls}>
            <View
              style={[
                styles.togglePill,
                { backgroundColor: form.shoppingDiscountEnabled ? '#ECFDF5' : '#FEF2F2' },
              ]}
            >
              <Text
                style={[
                  styles.togglePillText,
                  { color: form.shoppingDiscountEnabled ? '#059669' : '#DC2626' },
                ]}
              >
                {form.shoppingDiscountEnabled ? 'TRUE (Active)' : 'FALSE (Off)'}
              </Text>
            </View>
            <Switch
              value={form.shoppingDiscountEnabled}
              onValueChange={(val) => handleToggleSection('shoppingDiscountEnabled', val)}
              disabled={loading || saving}
              trackColor={{ false: '#CBD5E1', true: '#FBCFE8' }}
              thumbColor={form.shoppingDiscountEnabled ? BRAND.pink : '#64748B'}
            />
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={BRAND.pink} />
          </View>
        ) : (
          <View style={[styles.grid, !form.shoppingDiscountEnabled && { opacity: 0.55 }]}>
            <View style={[styles.fieldBox, { width: colWidth as any }]}>
              <Text style={styles.fieldLabel}>Shopping Coins Max Usage (%)</Text>
              <TextInput
                style={[styles.input, focusedKey === 'shoppingCoinsMaxUsagePercent' && styles.inputFocused]}
                value={form.shoppingCoinsMaxUsagePercent}
                onChangeText={updateBaseNumeric('shoppingCoinsMaxUsagePercent', true)}
                onFocus={() => setFocusedKey('shoppingCoinsMaxUsagePercent')}
                onBlur={() => setFocusedKey(null)}
                editable={form.shoppingDiscountEnabled}
                keyboardType="decimal-pad"
                placeholder="20"
                placeholderTextColor="#94A3B8"
              />
            </View>

            <View style={[styles.fieldBox, { width: colWidth as any }]}>
              <Text style={styles.fieldLabel}>Shopping Coins Earn (%)</Text>
              <TextInput
                style={[styles.input, focusedKey === 'shoppingCoinsEarnPercent' && styles.inputFocused]}
                value={form.shoppingCoinsEarnPercent}
                onChangeText={updateBaseNumeric('shoppingCoinsEarnPercent', true)}
                onFocus={() => setFocusedKey('shoppingCoinsEarnPercent')}
                onBlur={() => setFocusedKey(null)}
                editable={form.shoppingDiscountEnabled}
                keyboardType="decimal-pad"
                placeholder="1"
                placeholderTextColor="#94A3B8"
              />
            </View>

            <View style={[styles.fieldBox, { width: colWidth as any }]}>
              <Text style={styles.fieldLabel}>Womup Money Max Usage (%)</Text>
              <TextInput
                style={[styles.input, focusedKey === 'womupMoneyMaxUsagePercent' && styles.inputFocused]}
                value={form.womupMoneyMaxUsagePercent}
                onChangeText={updateBaseNumeric('womupMoneyMaxUsagePercent', true)}
                onFocus={() => setFocusedKey('womupMoneyMaxUsagePercent')}
                onBlur={() => setFocusedKey(null)}
                editable={form.shoppingDiscountEnabled}
                keyboardType="decimal-pad"
                placeholder="100"
                placeholderTextColor="#94A3B8"
              />
            </View>

            <View style={[styles.fieldBox, { width: colWidth as any }]}>
              <Text style={styles.fieldLabel}>Womup Money Earn (%)</Text>
              <TextInput
                style={[styles.input, focusedKey === 'womupMoneyEarnPercent' && styles.inputFocused]}
                value={form.womupMoneyEarnPercent}
                onChangeText={updateBaseNumeric('womupMoneyEarnPercent', true)}
                onFocus={() => setFocusedKey('womupMoneyEarnPercent')}
                onBlur={() => setFocusedKey(null)}
                editable={form.shoppingDiscountEnabled}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor="#94A3B8"
              />
            </View>
          </View>
        )}
      </View>

      {/* Section 7: Vendor App Controls (Registration & Profile Edit Toggles) */}
      <View style={styles.card}>
        <View style={styles.cardTitleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>Vendor App Controls</Text>
            <Text style={styles.cardSub}>
              Control vendor self-registration visibility and profile editing permissions in real time
            </Text>
          </View>
        </View>

        <View style={{ gap: 14 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: 12,
              borderRadius: 12,
              backgroundColor: '#F8FAFC',
              borderWidth: 1,
              borderColor: '#E2E8F0',
            }}
          >
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: BRAND.navy }}>
                Vendor Registration Enabled (ON / OFF)
              </Text>
              <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                {form.vendorRegistrationEnabled
                  ? 'ON: New Register tab & 4-step form are visible in Vendor App.'
                  : 'OFF: Only Login is shown in Vendor App; Admin creates new vendors.'}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View
                style={[
                  styles.togglePill,
                  { backgroundColor: form.vendorRegistrationEnabled ? '#ECFDF5' : '#FEF2F2' },
                ]}
              >
                <Text
                  style={[
                    styles.togglePillText,
                    { color: form.vendorRegistrationEnabled ? '#059669' : '#DC2626' },
                  ]}
                >
                  {form.vendorRegistrationEnabled ? 'TRUE (Active)' : 'FALSE (Off)'}
                </Text>
              </View>
              <Switch
                value={form.vendorRegistrationEnabled}
                onValueChange={(val) => handleToggleSection('vendorRegistrationEnabled', val)}
                trackColor={{ false: '#CBD5E1', true: '#FBCFE8' }}
                thumbColor={form.vendorRegistrationEnabled ? BRAND.pink : '#64748B'}
              />
            </View>
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: 12,
              borderRadius: 12,
              backgroundColor: '#F8FAFC',
              borderWidth: 1,
              borderColor: '#E2E8F0',
            }}
          >
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: BRAND.navy }}>
                Allow Vendor Profile Edit (ON / OFF)
              </Text>
              <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                {form.vendorProfileEditEnabled
                  ? 'ON: Edit Details button is active on Vendor App Settings.'
                  : 'OFF: Edit Details is disabled; vendors must raise a Support ticket.'}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View
                style={[
                  styles.togglePill,
                  { backgroundColor: form.vendorProfileEditEnabled ? '#ECFDF5' : '#FEF2F2' },
                ]}
              >
                <Text
                  style={[
                    styles.togglePillText,
                    { color: form.vendorProfileEditEnabled ? '#059669' : '#DC2626' },
                  ]}
                >
                  {form.vendorProfileEditEnabled ? 'TRUE (Active)' : 'FALSE (Off)'}
                </Text>
              </View>
              <Switch
                value={form.vendorProfileEditEnabled}
                onValueChange={(val) => handleToggleSection('vendorProfileEditEnabled', val)}
                trackColor={{ false: '#CBD5E1', true: '#FBCFE8' }}
                thumbColor={form.vendorProfileEditEnabled ? BRAND.pink : '#64748B'}
              />
            </View>
          </View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: 12,
              borderRadius: 12,
              backgroundColor: '#F8FAFC',
              borderWidth: 1,
              borderColor: '#E2E8F0',
            }}
          >
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: BRAND.navy }}>
                Dark Store Registration Enabled (ON / OFF)
              </Text>
              <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                {form.darkStoreRegistrationEnabled
                  ? 'ON: New Store Registration is visible in Dark Store App.'
                  : 'OFF: Only Login is shown in Dark Store App; Admin creates new stores.'}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View
                style={[
                  styles.togglePill,
                  { backgroundColor: form.darkStoreRegistrationEnabled ? '#ECFDF5' : '#FEF2F2' },
                ]}
              >
                <Text
                  style={[
                    styles.togglePillText,
                    { color: form.darkStoreRegistrationEnabled ? '#059669' : '#DC2626' },
                  ]}
                >
                  {form.darkStoreRegistrationEnabled ? 'TRUE (Active)' : 'FALSE (Off)'}
                </Text>
              </View>
              <Switch
                value={form.darkStoreRegistrationEnabled}
                onValueChange={(val) => handleToggleSection('darkStoreRegistrationEnabled', val)}
                trackColor={{ false: '#CBD5E1', true: '#FBCFE8' }}
                thumbColor={form.darkStoreRegistrationEnabled ? BRAND.pink : '#64748B'}
              />
            </View>
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: 12,
              borderRadius: 12,
              backgroundColor: '#F8FAFC',
              borderWidth: 1,
              borderColor: '#E2E8F0',
            }}
          >
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: BRAND.navy }}>
                Allow Dark Store Profile Edit (ON / OFF)
              </Text>
              <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                {form.darkStoreProfileEditEnabled
                  ? 'ON: Edit Details button is active on Dark Store App Settings.'
                  : 'OFF: Edit Details is hidden; stores must raise a Support ticket.'}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View
                style={[
                  styles.togglePill,
                  { backgroundColor: form.darkStoreProfileEditEnabled ? '#ECFDF5' : '#FEF2F2' },
                ]}
              >
                <Text
                  style={[
                    styles.togglePillText,
                    { color: form.darkStoreProfileEditEnabled ? '#059669' : '#DC2626' },
                  ]}
                >
                  {form.darkStoreProfileEditEnabled ? 'TRUE (Active)' : 'FALSE (Off)'}
                </Text>
              </View>
              <Switch
                value={form.darkStoreProfileEditEnabled}
                onValueChange={(val) => handleToggleSection('darkStoreProfileEditEnabled', val)}
                trackColor={{ false: '#CBD5E1', true: '#FBCFE8' }}
                thumbColor={form.darkStoreProfileEditEnabled ? BRAND.pink : '#64748B'}
              />
            </View>
          </View>
        </View>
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
    gap: 18,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: BRAND.navy,
  },
  cardSub: {
    fontSize: 12,
    color: BRAND.slate,
    marginTop: 2,
  },
  cardHeaderControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  addLevelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: BRAND.softPink,
    borderWidth: 1,
    borderColor: '#FBCFE8',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  addLevelBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: BRAND.pink,
  },
  togglePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  togglePillText: {
    fontSize: 11,
    fontWeight: '700',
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
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: BRAND.navy,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: BRAND.inputBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  inputFocused: {
    borderColor: BRAND.pink,
    borderWidth: 1.5,
  },
});
