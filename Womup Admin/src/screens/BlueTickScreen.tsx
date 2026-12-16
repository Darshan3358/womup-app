import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Search, CheckCircle2, XCircle, BadgeCheck } from 'lucide-react-native';
import { COLORS } from '../theme/colors';
import { ApiService } from '../services/api';

interface BlueTickDashboardRow {
  id: string;
  status: string;
  customer: string;
  mobile: string;
  month: string;
  year: string;
  categories: string;
  slabAmount: number;
  levelDetails: string;
  totalAmount: number;
  commissionPct: number;
}

interface ReferrerRow {
  id: string;
  referrer: string;
  code: string;
  mobile: string;
  referred: number;
  eligibleReferred: number;
  additionalNeeded: number;
  blueTickIncome: number;
  ownTotalAmount: number;
  totalReferredAmount: number;
}

export const BlueTickScreen: React.FC = () => {
  const [year, setYear] = useState('2026');
  const [month, setMonth] = useState('December');
  const [requiredCount, setRequiredCount] = useState('5');
  const [blueTickPoints, setBlueTickPoints] = useState('2000');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);

  const [dashboardRows, setDashboardRows] = useState<BlueTickDashboardRow[]>([]);
  const [eligibleReferrers, setEligibleReferrers] = useState<ReferrerRow[]>([]);
  const [notEligibleReferrers, setNotEligibleReferrers] = useState<ReferrerRow[]>([]);

  const fetchBlueTickData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = `year=${encodeURIComponent(year)}&month=${encodeURIComponent(month)}&requiredCount=${encodeURIComponent(requiredCount)}&threshold=${encodeURIComponent(blueTickPoints)}`;
      const res: any = await (ApiService as any).request?.(`/admin/blue-tick?${qs}`).catch(() => null);
      const data = res?.data || res || {};

      setDashboardRows(Array.isArray(data.dashboard) ? data.dashboard : []);
      setEligibleReferrers(Array.isArray(data.eligibleReferrers) ? data.eligibleReferrers : []);
      setNotEligibleReferrers(Array.isArray(data.notEligibleReferrers) ? data.notEligibleReferrers : []);
    } catch {
      setDashboardRows([]);
      setEligibleReferrers([]);
      setNotEligibleReferrers([]);
    } finally {
      setLoading(false);
    }
  }, [year, month, requiredCount, blueTickPoints]);

  useEffect(() => {
    fetchBlueTickData();
  }, [fetchBlueTickData]);

  const handleReset = () => {
    setYear('2026');
    setMonth('December');
    setRequiredCount('5');
    setBlueTickPoints('2000');
    setSearchQuery('');
  };

  const filteredDashboard = dashboardRows.filter((r) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      r.customer.toLowerCase().includes(q) ||
      r.mobile.toLowerCase().includes(q) ||
      r.categories.toLowerCase().includes(q)
    );
  });

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Filter Bar */}
      <View style={styles.filterCard}>
        <View style={styles.filterRow}>
          <View style={styles.filterField}>
            <Text style={styles.filterLabel}>Year</Text>
            <TextInput style={styles.filterInput} value={year} onChangeText={setYear} keyboardType="number-pad" />
          </View>
          <View style={styles.filterField}>
            <Text style={styles.filterLabel}>Month</Text>
            <TextInput style={styles.filterInput} value={month} onChangeText={setMonth} />
          </View>
          <View style={styles.filterField}>
            <Text style={styles.filterLabel}>Required Customer Count</Text>
            <TextInput
              style={styles.filterInput}
              value={requiredCount}
              onChangeText={setRequiredCount}
              keyboardType="number-pad"
            />
          </View>
          <View style={styles.filterField}>
            <Text style={styles.filterLabel}>Blue Tick Points (₹)</Text>
            <TextInput
              style={styles.filterInput}
              value={blueTickPoints}
              onChangeText={setBlueTickPoints}
              keyboardType="number-pad"
            />
          </View>
          <TouchableOpacity style={styles.applyBtn} onPress={fetchBlueTickData}>
            <Search size={14} color="#FFFFFF" />
            <Text style={styles.applyBtnText}>Apply</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.resetBtn} onPress={handleReset}>
            <Text style={styles.resetBtnText}>Reset</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Info Banner */}
      <View style={styles.infoBanner}>
        <BadgeCheck size={16} color="#6D28D9" />
        <Text style={styles.infoBannerText}>
          Showing purchase data for <Text style={styles.bold}>{month} {year}</Text>. Blue Tick Threshold (Net Paid):{' '}
          <Text style={styles.bold}>₹{Number(blueTickPoints || 0).toLocaleString()}</Text> | Required referred customers:{' '}
          <Text style={styles.bold}>{requiredCount}</Text>
        </Text>
      </View>

      {/* Blue Tick Dashboard */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Blue Tick Dashboard</Text>
          <View style={styles.searchWrap}>
            <Search size={14} color={COLORS.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search..."
              placeholderTextColor={COLORS.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
        </View>

        {loading ? (
          <ActivityIndicator size="small" color={COLORS.purple} style={{ paddingVertical: 24 }} />
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator>
            <View style={{ minWidth: 1050 }}>
              <View style={[styles.tableRow, styles.tableHeader]}>
                <Text style={[styles.cell, styles.colSm, styles.headerText]}>Sr.</Text>
                <Text style={[styles.cell, styles.colMd, styles.headerText]}>Status</Text>
                <Text style={[styles.cell, styles.colLg, styles.headerText]}>Customer</Text>
                <Text style={[styles.cell, styles.colMd, styles.headerText]}>Mobile</Text>
                <Text style={[styles.cell, styles.colSm, styles.headerText]}>Month</Text>
                <Text style={[styles.cell, styles.colSm, styles.headerText]}>Year</Text>
                <Text style={[styles.cell, styles.colMd, styles.headerText]}>Categories</Text>
                <Text style={[styles.cell, styles.colMd, styles.headerText]}>Slab Amount</Text>
                <Text style={[styles.cell, styles.colMd, styles.headerText]}>Level Details</Text>
                <Text style={[styles.cell, styles.colMd, styles.headerText]}>Total Amount</Text>
                <Text style={[styles.cell, styles.colSm, styles.headerText]}>Commission %</Text>
              </View>
              {filteredDashboard.length === 0 ? (
                <Text style={styles.emptyRowText}>No data available in table</Text>
              ) : (
                filteredDashboard.map((row, idx) => (
                  <View key={row.id || idx} style={styles.tableRow}>
                    <Text style={[styles.cell, styles.colSm, styles.cellText]}>{idx + 1}</Text>
                    <Text style={[styles.cell, styles.colMd, styles.cellText]}>{row.status}</Text>
                    <Text style={[styles.cell, styles.colLg, styles.cellTextBold]}>{row.customer}</Text>
                    <Text style={[styles.cell, styles.colMd, styles.cellText]}>{row.mobile}</Text>
                    <Text style={[styles.cell, styles.colSm, styles.cellText]}>{row.month}</Text>
                    <Text style={[styles.cell, styles.colSm, styles.cellText]}>{row.year}</Text>
                    <Text style={[styles.cell, styles.colMd, styles.cellText]}>{row.categories}</Text>
                    <Text style={[styles.cell, styles.colMd, styles.cellText]}>₹{row.slabAmount.toFixed(2)}</Text>
                    <Text style={[styles.cell, styles.colMd, styles.cellText]}>{row.levelDetails}</Text>
                    <Text style={[styles.cell, styles.colMd, styles.cellTextBold]}>₹{row.totalAmount.toFixed(2)}</Text>
                    <Text style={[styles.cell, styles.colSm, styles.cellText]}>{row.commissionPct}%</Text>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        )}
      </View>

      {/* Eligible Referrers */}
      <View style={[styles.sectionCard, { borderColor: '#16A34A', borderWidth: 1.5 }]}>
        <View style={styles.referrerHeader}>
          <CheckCircle2 size={18} color="#16A34A" />
          <Text style={[styles.sectionTitle, { color: '#15803D' }]}>
            Eligible Referrers ({eligibleReferrers.length})
          </Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={{ minWidth: 950 }}>
            <View style={[styles.tableRow, styles.tableHeader]}>
              <Text style={[styles.cell, styles.colSm, styles.headerText]}>#</Text>
              <Text style={[styles.cell, styles.colLg, styles.headerText]}>Referrer</Text>
              <Text style={[styles.cell, styles.colMd, styles.headerText]}>Code</Text>
              <Text style={[styles.cell, styles.colMd, styles.headerText]}>Mobile</Text>
              <Text style={[styles.cell, styles.colSm, styles.headerText]}>Referred</Text>
              <Text style={[styles.cell, styles.colMd, styles.headerText]}>Eligible Referred</Text>
              <Text style={[styles.cell, styles.colMd, styles.headerText]}>Blue Tick Income</Text>
              <Text style={[styles.cell, styles.colMd, styles.headerText]}>Own Total Amount (Net)</Text>
              <Text style={[styles.cell, styles.colMd, styles.headerText]}>Total Referred Amount (Net)</Text>
            </View>
            {eligibleReferrers.length === 0 ? (
              <Text style={styles.emptyRowText}>No eligible referrers found.</Text>
            ) : (
              eligibleReferrers.map((r, idx) => (
                <View key={r.id || idx} style={styles.tableRow}>
                  <Text style={[styles.cell, styles.colSm, styles.cellText]}>{idx + 1}</Text>
                  <Text style={[styles.cell, styles.colLg, styles.cellTextBold]}>{r.referrer}</Text>
                  <Text style={[styles.cell, styles.colMd, styles.cellText]}>{r.code}</Text>
                  <Text style={[styles.cell, styles.colMd, styles.cellText]}>{r.mobile}</Text>
                  <Text style={[styles.cell, styles.colSm, styles.cellText]}>{r.referred}</Text>
                  <Text style={[styles.cell, styles.colMd, styles.cellText]}>{r.eligibleReferred}</Text>
                  <Text style={[styles.cell, styles.colMd, styles.cellTextBold]}>₹{r.blueTickIncome.toFixed(2)}</Text>
                  <Text style={[styles.cell, styles.colMd, styles.cellText]}>₹{r.ownTotalAmount.toFixed(2)}</Text>
                  <Text style={[styles.cell, styles.colMd, styles.cellText]}>₹{r.totalReferredAmount.toFixed(2)}</Text>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </View>

      {/* Not Eligible Referrers */}
      <View style={[styles.sectionCard, { borderColor: '#DC2626', borderWidth: 1.5 }]}>
        <View style={styles.referrerHeader}>
          <XCircle size={18} color="#DC2626" />
          <Text style={[styles.sectionTitle, { color: '#B91C1C' }]}>
            Not Eligible Referrers ({notEligibleReferrers.length})
          </Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={{ minWidth: 900 }}>
            <View style={[styles.tableRow, styles.tableHeader]}>
              <Text style={[styles.cell, styles.colSm, styles.headerText]}>#</Text>
              <Text style={[styles.cell, styles.colLg, styles.headerText]}>Referrer</Text>
              <Text style={[styles.cell, styles.colMd, styles.headerText]}>Code</Text>
              <Text style={[styles.cell, styles.colMd, styles.headerText]}>Mobile</Text>
              <Text style={[styles.cell, styles.colSm, styles.headerText]}>Referred</Text>
              <Text style={[styles.cell, styles.colMd, styles.headerText]}>Eligible Referred</Text>
              <Text style={[styles.cell, styles.colMd, styles.headerText]}>Additional Eligible Needed</Text>
              <Text style={[styles.cell, styles.colMd, styles.headerText]}>Blue Tick Income</Text>
            </View>
            {notEligibleReferrers.length === 0 ? (
              <Text style={styles.emptyRowText}>No non-eligible referrers found.</Text>
            ) : (
              notEligibleReferrers.map((r, idx) => (
                <View key={r.id || idx} style={styles.tableRow}>
                  <Text style={[styles.cell, styles.colSm, styles.cellText]}>{idx + 1}</Text>
                  <Text style={[styles.cell, styles.colLg, styles.cellTextBold]}>{r.referrer}</Text>
                  <Text style={[styles.cell, styles.colMd, styles.cellText]}>{r.code}</Text>
                  <Text style={[styles.cell, styles.colMd, styles.cellText]}>{r.mobile}</Text>
                  <Text style={[styles.cell, styles.colSm, styles.cellText]}>{r.referred}</Text>
                  <Text style={[styles.cell, styles.colMd, styles.cellText]}>{r.eligibleReferred}</Text>
                  <Text style={[styles.cell, styles.colMd, styles.cellText]}>{r.additionalNeeded}</Text>
                  <Text style={[styles.cell, styles.colMd, styles.cellTextBold]}>₹{r.blueTickIncome.toFixed(2)}</Text>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  filterCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' },
  filterField: { flex: 1, minWidth: 130 },
  filterLabel: { fontSize: 11, fontWeight: '700', color: '#475569', marginBottom: 4 },
  filterInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  applyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#2563EB',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
  },
  applyBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  resetBtn: {
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  resetBtnText: { color: '#7E22CE', fontSize: 12, fontWeight: '700' },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F3E8FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    borderRadius: 10,
    padding: 12,
  },
  infoBannerText: { fontSize: 12, color: '#5B21B6', flex: 1 },
  bold: { fontWeight: '800' },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  referrerHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 6,
    width: 180,
  },
  searchInput: { flex: 1, fontSize: 12, color: '#0F172A' },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingVertical: 9,
    paddingHorizontal: 8,
  },
  tableHeader: { backgroundColor: '#F8FAFC', borderBottomColor: '#E2E8F0' },
  cell: { paddingHorizontal: 6 },
  colSm: { width: 70 },
  colMd: { width: 115 },
  colLg: { width: 160 },
  headerText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  cellText: { fontSize: 12, color: '#334155' },
  cellTextBold: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  emptyRowText: { textAlign: 'center', paddingVertical: 18, fontSize: 12, color: '#64748B' },
});
