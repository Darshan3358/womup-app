import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { Palette, CheckCircle2, Save } from 'lucide-react-native';
import { ApiService } from '../services/api';

type ThemeOption = 'PINK' | 'ORANGE';

const THEME_OPTIONS: {
  id: ThemeOption;
  name: string;
  subtitle: string;
  primary: string;
  softBg: string;
  border: string;
  gradientLabel: string;
}[] = [
  {
    id: 'PINK',
    name: 'WOMART Pink',
    subtitle: 'Signature hot pink theme across header, buttons & active badges',
    primary: '#FF3B98',
    softBg: '#FFF1F7',
    border: '#FBCFE8',
    gradientLabel: '#FF3B98',
  },
  {
    id: 'ORANGE',
    name: 'WOMART Orange',
    subtitle: 'Vibrant orange theme across header, buttons & active badges',
    primary: '#F97316',
    softBg: '#FFF7ED',
    border: '#FED7AA',
    gradientLabel: '#F97316',
  },
];

export const DesignThemeScreen: React.FC = () => {
  const { width } = useWindowDimensions();
  const isWide = width >= 720;

  const [selectedTheme, setSelectedTheme] = useState<ThemeOption>('PINK');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const res = await ApiService.getPlatformSettings();
      setLoading(false);
      if (res?.success && res?.data?.appThemeColor) {
        const t = String(res.data.appThemeColor).toUpperCase() === 'ORANGE' ? 'ORANGE' : 'PINK';
        setSelectedTheme(t);
      }
    })();
  }, []);

  const handleSaveTheme = async (themeToSave: ThemeOption = selectedTheme) => {
    setSelectedTheme(themeToSave);
    setSaving(true);
    setStatusMsg(null);
    const current = await ApiService.getPlatformSettings();
    const d = current?.data || {};
    const res = await ApiService.savePlatformSettings({
      blueTickEligiblePoints: Number(d.blueTickEligiblePoints ?? 2000),
      blueTickEligibleCustomerCount: Number(d.blueTickEligibleCustomerCount ?? 5),
      monthlyCustomerPoints: Number(d.monthlyCustomerPoints ?? 2000),
      pointsToInrRate: Number(d.pointsToInrRate ?? 1),
      registrationLevels: d.registrationLevels || { level1: 400, level2: 300, level3: 300 },
      appThemeColor: themeToSave,
    });
    setSaving(false);

    if (res?.success) {
      setStatusMsg({
        type: 'success',
        text: `App design color updated to ${themeToSave === 'ORANGE' ? 'Orange (#F97316)' : 'Pink (#FF3B98)'} and saved.`,
      });
    } else {
      setStatusMsg({ type: 'error', text: res?.error || res?.message || 'Failed to save theme color.' });
    }
  };

  const activeObj = THEME_OPTIONS.find((t) => t.id === selectedTheme) || THEME_OPTIONS[0];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
          <View style={[styles.headerIcon, { backgroundColor: activeObj.softBg, borderColor: activeObj.border }]}>
            <Palette size={20} color={activeObj.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.pageTitle}>Design &amp; App Color</Text>
            <Text style={styles.pageSub}>
              Choose primary app theme color (Orange or Pink only)
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.saveBtn, { backgroundColor: activeObj.primary }, (loading || saving) && { opacity: 0.7 }]}
          onPress={() => handleSaveTheme(selectedTheme)}
          disabled={loading || saving}
          activeOpacity={0.85}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Save size={15} color="#FFFFFF" />
          )}
          <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save Design'}</Text>
        </TouchableOpacity>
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
            color={statusMsg.type === 'success' ? '#10B981' : '#EF4444'}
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

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Select Primary Theme Color</Text>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color="#FF3B98" />
            <Text style={styles.loadingText}>Loading design settings...</Text>
          </View>
        ) : (
          <View style={[styles.optionsGrid, { flexDirection: isWide ? 'row' : 'column' }]}>
            {THEME_OPTIONS.map((opt) => {
              const isSelected = selectedTheme === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  activeOpacity={0.85}
                  onPress={() => handleSaveTheme(opt.id)}
                  style={[
                    styles.optionCard,
                    {
                      borderColor: isSelected ? opt.primary : '#E2E8F0',
                      backgroundColor: isSelected ? opt.softBg : '#FFFFFF',
                    },
                  ]}
                >
                  <View style={styles.optionTopRow}>
                    <View style={[styles.colorSwatch, { backgroundColor: opt.primary }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.optionName}>{opt.name}</Text>
                      <Text style={styles.optionHex}>{opt.gradientLabel}</Text>
                    </View>
                    {isSelected && (
                      <View style={[styles.activeBadge, { backgroundColor: opt.primary }]}>
                        <Text style={styles.activeBadgeText}>ACTIVE</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.optionSub}>{opt.subtitle}</Text>

                  {/* Mini UI Preview */}
                  <View style={styles.previewBox}>
                    <View style={[styles.previewHeader, { backgroundColor: opt.primary }]}>
                      <Text style={styles.previewHeaderText}>WOMART App Preview</Text>
                    </View>
                    <View style={styles.previewBody}>
                      <View style={[styles.previewButton, { backgroundColor: opt.primary }]}>
                        <Text style={styles.previewButtonText}>Primary Action</Text>
                      </View>
                      <View style={[styles.previewChip, { backgroundColor: opt.softBg, borderColor: opt.border }]}>
                        <Text style={[styles.previewChipText, { color: opt.primary }]}>Active Badge</Text>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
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
    backgroundColor: '#F8FAFC',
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
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#071B52',
  },
  pageSub: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 20,
    gap: 16,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#071B52',
  },
  loadingWrap: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
  },
  optionsGrid: {
    gap: 16,
  },
  optionCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 2,
    padding: 18,
    gap: 12,
  },
  optionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  colorSwatch: {
    width: 44,
    height: 44,
    borderRadius: 12,
  },
  optionName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#071B52',
  },
  optionHex: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  activeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  activeBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  optionSub: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
  },
  previewBox: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  previewHeader: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  previewHeaderText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  previewBody: {
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  previewButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  previewButtonText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  previewChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  previewChipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
});
