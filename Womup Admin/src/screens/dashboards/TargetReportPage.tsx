import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { Search, RotateCcw, Target } from 'lucide-react-native';
import { ApiService } from '../../services/api';
import { DatePickerInput } from '../../components/common/DatePickerInput';

const BRAND = {
  pink: '#FF3B98',
  softPinkBg: '#FFF1F7',
  navy: '#071B52',
  navyDark: '#0F172A',
  green: '#10B981',
  surface: '#FFFFFF',
  slateBg: '#F8FAFC',
  border: '#E2E8F0',
  muted: '#64748B',
};

const DEFAULT_START = '01-03-2026';
const DEFAULT_END = '31-12-2026';

export const TargetReportPage: React.FC = () => {
  const { width } = useWindowDimensions();
  const isWide = width >= 960;

  const [country, setCountry] = useState('All Countries');
  const [stateFilter, setStateFilter] = useState('All States');
  const [city, setCity] = useState('All Cities');
  const [agentQuery, setAgentQuery] = useState('');
  const [startDate, setStartDate] = useState(DEFAULT_START);
  const [endDate, setEndDate] = useState(DEFAULT_END);

  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [agents, setAgents] = useState<any[]>([]);

  const handleSearch = async () => {
    const hasCity = city.trim() && !city.toLowerCase().startsWith('all');
    const hasAgent = agentQuery.trim().length > 0;
    if (!hasCity && !hasAgent) {
      setHasSearched(false);
      setAgents([]);
      return;
    }

    setLoading(true);
    setHasSearched(true);
    try {
      const res = await ApiService.getTargetReport({
        city,
        agentQuery,
        startDate,
        endDate,
      });
      setAgents(Array.isArray(res?.agents) ? res.agents : []);
    } catch {
      setAgents([]);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setCountry('All Countries');
    setStateFilter('All States');
    setCity('All Cities');
    setAgentQuery('');
    setStartDate(DEFAULT_START);
    setEndDate(DEFAULT_END);
    setHasSearched(false);
    setAgents([]);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View>
        <Text style={styles.pageEyebrow}>TARGET REPORT</Text>
        <Text style={styles.pageTitle}>Target Report</Text>
      </View>

      {/* Top Filter Bar (As Is) */}
      <View style={styles.filterCard}>
        <View style={styles.filterGrid}>
          <View style={[styles.filterField, { width: isWide ? '18%' : '48%' }]}>
            <Text style={styles.filterLabel}>Country</Text>
            <TextInput style={styles.filterInput} value={country} onChangeText={setCountry} />
          </View>
          <View style={[styles.filterField, { width: isWide ? '18%' : '48%' }]}>
            <Text style={styles.filterLabel}>State</Text>
            <TextInput
              style={styles.filterInput}
              value={stateFilter}
              onChangeText={setStateFilter}
            />
          </View>
          <View style={[styles.filterField, { width: isWide ? '18%' : '48%' }]}>
            <Text style={styles.filterLabel}>City</Text>
            <TextInput style={styles.filterInput} value={city} onChangeText={setCity} />
          </View>
          <View style={[styles.filterField, { width: isWide ? '22%' : '48%' }]}>
            <Text style={styles.filterLabel}>
              Agent Code or Mobile <Text style={{ color: '#EF4444' }}>*</Text>
            </Text>
            <TextInput
              style={styles.filterInput}
              value={agentQuery}
              onChangeText={setAgentQuery}
              placeholder="Enter code or mobile (exact match)"
              placeholderTextColor={BRAND.muted}
            />
          </View>
          <View style={[styles.filterField, { width: isWide ? '18%' : '48%' }]}>
            <Text style={styles.filterLabel}>Start Date</Text>
            <DatePickerInput value={startDate} onChange={setStartDate} />
          </View>
          <View style={[styles.filterField, { width: isWide ? '18%' : '48%' }]}>
            <Text style={styles.filterLabel}>End Date</Text>
            <DatePickerInput value={endDate} onChange={setEndDate} />
          </View>

          <View style={styles.filterActions}>
            <TouchableOpacity style={styles.searchBtn} onPress={handleSearch} activeOpacity={0.85}>
              <Search size={15} color="#FFFFFF" />
              <Text style={styles.searchBtnText}>Search</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.resetBtn} onPress={handleReset} activeOpacity={0.85}>
              <RotateCcw size={14} color={BRAND.pink} />
              <Text style={styles.resetBtnText}>Reset</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Main Content Card */}
      <View style={styles.bodyCard}>
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={BRAND.pink} />
            <Text style={styles.emptySub}>Loading agent target performance...</Text>
          </View>
        ) : !hasSearched ? (
          <View style={styles.centerBox}>
            <View style={styles.targetIconWrap}>
              <Target size={44} color="#94A3B8" />
            </View>
            <Text style={styles.emptyTitle}>Agent Target Management</Text>
            <Text style={styles.emptySub}>
              Enter an agent code or mobile to view their target performance.
            </Text>
            <Text style={styles.emptySub}>
              Or select only a city to view all agents&apos; performance in that city.
            </Text>
          </View>
        ) : agents.length === 0 ? (
          <View style={styles.centerBox}>
            <Text style={styles.emptyTitle}>No Matching Agents Found</Text>
            <Text style={styles.emptySub}>Try another Agent Code, Mobile, or City.</Text>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={{ flexGrow: 1, width: '100%' }}>
            <View style={{ minWidth: 720, width: '100%', flex: 1 }}>
              <View style={styles.tHead}>
                <Text style={[styles.tHeadCell, { flex: 1.4 }]}>Agent Name</Text>
                <Text style={[styles.tHeadCell, { flex: 1 }]}>Code</Text>
                <Text style={[styles.tHeadCell, { flex: 1 }]}>Mobile</Text>
                <Text style={[styles.tHeadCell, { flex: 1 }]}>City</Text>
                <Text style={[styles.tHeadCell, { flex: 0.8, textAlign: 'center' }]}>Direct</Text>
                <Text style={[styles.tHeadCell, { flex: 0.8, textAlign: 'center' }]}>Team</Text>
                <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'right' }]}>Monthly PV</Text>
                <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'center' }]}>Status</Text>
              </View>
              {agents.map((a) => (
                <View key={a.id} style={styles.tRow}>
                  <Text style={[styles.tCell, { flex: 1.4, fontWeight: '700' }]}>{a.name}</Text>
                  <Text style={[styles.tCell, { flex: 1 }]}>{a.code}</Text>
                  <Text style={[styles.tCell, { flex: 1 }]}>{a.mobile}</Text>
                  <Text style={[styles.tCell, { flex: 1 }]}>{a.city}</Text>
                  <Text style={[styles.tCell, { flex: 0.8, textAlign: 'center' }]}>{a.directCount}</Text>
                  <Text style={[styles.tCell, { flex: 0.8, textAlign: 'center' }]}>{a.teamSize}</Text>
                  <Text style={[styles.tCell, { flex: 1, textAlign: 'right', fontWeight: '700' }]}>
                    ₹{Number(a.monthlyPurchaseValue || 0).toLocaleString('en-IN')}
                  </Text>
                  <View style={{ flex: 1, alignItems: 'center' }}>
                    <View
                      style={[
                        styles.statusPill,
                        { backgroundColor: a.targetAchieved ? '#DCFCE7' : '#FEF3C7' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          { color: a.targetAchieved ? BRAND.green : '#B45309' },
                        ]}
                      >
                        {a.targetAchieved ? 'Achieved' : 'In Progress'}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          </ScrollView>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BRAND.slateBg },
  content: { padding: 16, paddingBottom: 115, gap: 14 },
  pageEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.2, color: BRAND.pink },
  pageTitle: { fontSize: 20, fontWeight: '800', color: BRAND.navy },
  filterCard: {
    backgroundColor: BRAND.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: BRAND.border,
  },
  filterGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' },
  filterField: { gap: 4 },
  filterLabel: { fontSize: 11.5, fontWeight: '700', color: BRAND.navy },
  filterInput: {
    height: 38,
    borderWidth: 1,
    borderColor: BRAND.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 12.5,
    color: BRAND.navyDark,
    backgroundColor: BRAND.surface,
  },
  filterActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  searchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BRAND.pink,
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  searchBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BRAND.softPinkBg,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FBCFE8',
  },
  resetBtnText: { color: BRAND.pink, fontSize: 12.5, fontWeight: '700' },
  bodyCard: {
    backgroundColor: BRAND.surface,
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderColor: BRAND.border,
    minHeight: 320,
    justifyContent: 'center',
  },
  centerBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40, gap: 8 },
  targetIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: BRAND.slateBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: BRAND.navy },
  emptySub: { fontSize: 12.5, color: BRAND.muted, textAlign: 'center' },
  tHead: {
    flexDirection: 'row',
    backgroundColor: BRAND.softPinkBg,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderBottomWidth: 1,
    borderBottomColor: BRAND.border,
  },
  tHeadCell: { fontSize: 12, fontWeight: '800', color: BRAND.navy },
  tRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: BRAND.border,
  },
  tCell: { fontSize: 12.5, color: BRAND.navyDark },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusText: { fontSize: 11, fontWeight: '700' },
});
