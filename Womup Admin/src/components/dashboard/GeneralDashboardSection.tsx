import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import { Users, Clock, CheckCircle2, Store, Hourglass, XCircle, Search, MapPin, Calendar } from 'lucide-react-native';
import { ApiService } from '../../services/api';

interface CityDistRow {
  city: string;
  state: string;
  totalVendors: number;
  totalCustomers: number;
}

export const GeneralDashboardSection: React.FC = () => {
  const [stats, setStats] = useState({
    totalCustomers: 0,
    pendingVerification: 0,
    verifiedCustomers: 0,
    totalVendors: 0,
    vendorsPending: 0,
    vendorsActive: 0,
    vendorsRejected: 0,
  });
  const [dailyRegs, setDailyRegs] = useState<{ label: string; customers: number; vendors: number }[]>([]);
  const [monthlyRegs, setMonthlyRegs] = useState<{ label: string; customers: number; vendors: number }[]>([]);
  const [cityDist, setCityDist] = useState<CityDistRow[]>([]);
  const [citySearch, setCitySearch] = useState('');
  const [cityPage, setCityPage] = useState(1);
  const PAGE_SIZE = 10;

  useEffect(() => {
    ((ApiService as any).request?.('/admin/general-dashboard') || Promise.resolve(null))
      .then((res: any) => {
        const d = res?.data || res || {};
        if (d.stats) setStats((prev) => ({ ...prev, ...d.stats }));
        if (Array.isArray(d.dailyRegistrations)) setDailyRegs(d.dailyRegistrations);
        if (Array.isArray(d.monthlyRegistrations)) setMonthlyRegs(d.monthlyRegistrations);
        if (Array.isArray(d.cityDistribution)) setCityDist(d.cityDistribution);
      })
      .catch(() => {});
  }, []);

  const filteredCities = cityDist.filter((c) => {
    const q = citySearch.trim().toLowerCase();
    if (!q) return true;
    return c.city.toLowerCase().includes(q) || c.state.toLowerCase().includes(q);
  });

  const totalPages = Math.max(1, Math.ceil(filteredCities.length / PAGE_SIZE));
  const pagedCities = filteredCities.slice((cityPage - 1) * PAGE_SIZE, cityPage * PAGE_SIZE);

  const cards = [
    { label: 'Total Customers', value: stats.totalCustomers, bg: '#6366F1', Icon: Users },
    { label: 'Pending Verification', value: stats.pendingVerification, bg: '#F59E0B', Icon: Clock },
    { label: 'Verified Customers', value: stats.verifiedCustomers, bg: '#10B981', Icon: CheckCircle2 },
    { label: 'Total Vendors', value: stats.totalVendors, bg: '#0EA5E9', Icon: Store },
    { label: 'Vendors Pending', value: stats.vendorsPending, bg: '#FB923C', Icon: Hourglass },
    { label: 'Vendors Active', value: stats.vendorsActive, bg: '#3B82F6', Icon: CheckCircle2 },
    { label: 'Vendors Rejected', value: stats.vendorsRejected, bg: '#EF4444', Icon: XCircle },
  ];

  const maxDaily = Math.max(1, ...dailyRegs.map((d) => Math.max(d.customers, d.vendors)));
  const maxMonthly = Math.max(1, ...monthlyRegs.map((m) => Math.max(m.customers, m.vendors)));

  return (
    <View style={styles.wrapper}>
      {/* 1. Customer & Vendor Dashboard */}
      <Text style={styles.heading}>Customer & Vendor Dashboard</Text>
      <View style={styles.cardsGrid}>
        {cards.map((c) => {
          const IconComp = c.Icon;
          return (
            <View key={c.label} style={[styles.statCard, { backgroundColor: c.bg }]}>
              <View style={styles.statIconWrap}>
                <IconComp size={20} color="#FFFFFF" />
              </View>
              <View>
                <Text style={styles.statValue}>{c.value.toLocaleString()}</Text>
                <Text style={styles.statLabel}>{c.label}</Text>
              </View>
            </View>
          );
        })}
      </View>

      {/* 2. Daily & Monthly New Registrations */}
      <View style={styles.chartsRow}>
        <View style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <Calendar size={16} color="#0F172A" />
            <Text style={styles.chartTitle}>Daily New Registrations</Text>
          </View>
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#6366F1' }]} />
              <Text style={styles.legendText}>New Customers</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#16A34A' }]} />
              <Text style={styles.legendText}>New Vendors</Text>
            </View>
          </View>
          {dailyRegs.length === 0 ? (
            <Text style={styles.emptyChart}>No daily registration data</Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.barsWrap}>
                {dailyRegs.map((d) => (
                  <View key={d.label} style={styles.barCol}>
                    <View style={styles.barPair}>
                      <View style={[styles.bar, { height: Math.max(4, (d.customers / maxDaily) * 80), backgroundColor: '#6366F1' }]} />
                      <View style={[styles.bar, { height: Math.max(2, (d.vendors / maxDaily) * 80), backgroundColor: '#16A34A' }]} />
                    </View>
                    <Text style={styles.barLabel}>{d.label}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          )}
        </View>

        <View style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <Calendar size={16} color="#0F172A" />
            <Text style={styles.chartTitle}>Monthly New Registrations</Text>
          </View>
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#6366F1' }]} />
              <Text style={styles.legendText}>New Customers</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#16A34A' }]} />
              <Text style={styles.legendText}>New Vendors</Text>
            </View>
          </View>
          {monthlyRegs.length === 0 ? (
            <Text style={styles.emptyChart}>No monthly registration data</Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.barsWrap}>
                {monthlyRegs.map((m) => (
                  <View key={m.label} style={styles.barCol}>
                    <View style={styles.barPair}>
                      <View style={[styles.bar, { height: Math.max(4, (m.customers / maxMonthly) * 80), backgroundColor: '#6366F1' }]} />
                      <View style={[styles.bar, { height: Math.max(2, (m.vendors / maxMonthly) * 80), backgroundColor: '#16A34A' }]} />
                    </View>
                    <Text style={styles.barLabel}>{m.label}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          )}
        </View>
      </View>

      {/* 3. City-wise Vendor & Customer Distribution */}
      <View style={styles.distCard}>
        <View style={styles.distHeader}>
          <View style={styles.distTitleRow}>
            <MapPin size={16} color="#0F172A" />
            <Text style={styles.chartTitle}>City-wise Vendor & Customer Distribution</Text>
            <View style={[styles.badge, { backgroundColor: '#3B82F6' }]}>
              <Text style={styles.badgeText}>Vendors: {stats.totalVendors}</Text>
            </View>
            <View style={[styles.badge, { backgroundColor: '#10B981' }]}>
              <Text style={styles.badgeText}>Customers: {stats.totalCustomers.toLocaleString()}</Text>
            </View>
          </View>
          <View style={styles.searchWrap}>
            <Search size={14} color="#64748B" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search city or state..."
              placeholderTextColor="#94A3B8"
              value={citySearch}
              onChangeText={(t) => {
                setCitySearch(t);
                setCityPage(1);
              }}
            />
          </View>
        </View>

        <View style={[styles.tableRow, styles.tableHeader]}>
          <Text style={[styles.cell, { width: 50 }, styles.headerText]}>#</Text>
          <Text style={[styles.cell, { flex: 1 }, styles.headerText]}>City</Text>
          <Text style={[styles.cell, { flex: 1 }, styles.headerText]}>State</Text>
          <Text style={[styles.cell, { width: 100, textAlign: 'center' }, styles.headerText]}>Total Vendors</Text>
          <Text style={[styles.cell, { width: 110, textAlign: 'center' }, styles.headerText]}>Total Customers</Text>
        </View>

        {pagedCities.length === 0 ? (
          <Text style={styles.emptyChart}>No city distribution data available</Text>
        ) : (
          pagedCities.map((row, idx) => (
            <View key={`${row.city}-${idx}`} style={styles.tableRow}>
              <Text style={[styles.cell, { width: 50 }, styles.cellText]}>{(cityPage - 1) * PAGE_SIZE + idx + 1}</Text>
              <Text style={[styles.cell, { flex: 1 }, styles.cellTextBold]}>{row.city}</Text>
              <Text style={[styles.cell, { flex: 1 }, styles.cellText]}>{row.state}</Text>
              <View style={[styles.cell, { width: 100, alignItems: 'center' }]}>
                <Text style={styles.countPillGray}>{row.totalVendors}</Text>
              </View>
              <View style={[styles.cell, { width: 110, alignItems: 'center' }]}>
                <Text style={styles.countPillGreen}>{row.totalCustomers}</Text>
              </View>
            </View>
          ))
        )}

        <View style={styles.paginationRow}>
          <Text style={styles.pageInfo}>
            Page {cityPage} of {totalPages} ({filteredCities.length} entries)
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              style={[styles.pageBtn, cityPage <= 1 && styles.pageBtnDisabled]}
              disabled={cityPage <= 1}
              onPress={() => setCityPage((p) => Math.max(1, p - 1))}
            >
              <Text style={styles.pageBtnText}>Previous</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.pageBtn, cityPage >= totalPages && styles.pageBtnDisabled]}
              disabled={cityPage >= totalPages}
              onPress={() => setCityPage((p) => Math.min(totalPages, p + 1))}
            >
              <Text style={styles.pageBtnText}>Next</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { marginTop: 18, gap: 16 },
  heading: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  cardsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: {
    flex: 1,
    minWidth: 165,
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  statLabel: { fontSize: 11, color: 'rgba(255,255,255,0.92)', fontWeight: '600', marginTop: 2 },
  chartsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  chartCard: {
    flex: 1,
    minWidth: 280,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chartHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  chartTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  legendRow: { flexDirection: 'row', gap: 14, marginBottom: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 10, height: 10, borderRadius: 2 },
  legendText: { fontSize: 11, color: '#475569', fontWeight: '600' },
  emptyChart: { textAlign: 'center', paddingVertical: 20, fontSize: 12, color: '#64748B' },
  barsWrap: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingTop: 10, height: 110 },
  barCol: { alignItems: 'center', gap: 4 },
  barPair: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  bar: { width: 6, borderRadius: 3 },
  barLabel: { fontSize: 10, color: '#64748B' },
  distCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  distHeader: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 },
  distTitleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 6,
    minWidth: 180,
  },
  searchInput: { flex: 1, fontSize: 12, color: '#0F172A' },
  tableRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F1F5F9', paddingVertical: 9 },
  tableHeader: { backgroundColor: '#F8FAFC', borderBottomColor: '#E2E8F0' },
  cell: { paddingHorizontal: 6 },
  headerText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  cellText: { fontSize: 12, color: '#334155' },
  cellTextBold: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  countPillGray: { backgroundColor: '#F1F5F9', color: '#334155', fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  countPillGreen: { backgroundColor: '#10B981', color: '#FFFFFF', fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  paginationRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  pageInfo: { fontSize: 12, color: '#64748B' },
  pageBtn: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  pageBtnDisabled: { opacity: 0.45 },
  pageBtnText: { fontSize: 12, fontWeight: '600', color: '#334155' },
});
