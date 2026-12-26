import React, { useCallback, useEffect, useState } from 'react';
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
import { LinearGradient } from 'expo-linear-gradient';
import {
  Search,
  RotateCcw,
  Users,
  ShoppingCart,
  Wallet,
  TrendingUp,
  ChevronRight,
  ChevronDown,
  Calendar,
  X,
} from 'lucide-react-native';
import { ApiService } from '../../services/api';

const BRAND = {
  pink: '#FF3B98',
  magenta: '#EC4899',
  softPinkBg: '#FFF1F7',
  navy: '#071B52',
  navyDark: '#0F172A',
  indigo: '#4F46E5',
  violet: '#7C3AED',
  green: '#10B981',
  greenDark: '#059669',
  amber: '#F59E0B',
  surface: '#FFFFFF',
  slateBg: '#F8FAFC',
  subHeadBg: '#F1F5F9',
  border: '#E2E8F0',
  borderDark: '#CBD5E1',
  muted: '#64748B',
};

const MONTHS = [
  'All Months',
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const formatInr = (val: number) =>
  `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const PurchaseDashboardsPage: React.FC = () => {
  const { width } = useWindowDimensions();
  const isWide = width >= 960;

  const currentYear = String(new Date().getFullYear());
  const currentMonthName = new Date().toLocaleString('en-US', { month: 'long' });

  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(currentMonthName);
  const [showMonthList, setShowMonthList] = useState(false);
  const [customerQuery, setCustomerQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [showBanner, setShowBanner] = useState(true);

  const [loading, setLoading] = useState(true);
  const [periodLabel, setPeriodLabel] = useState(`${currentMonthName} ${currentYear}`);
  const [kpis, setKpis] = useState({
    totalCustomers: 0,
    totalPurchases: 0,
    totalAmount: 0,
    avgPerCustomer: 0,
  });
  const [rows, setRows] = useState<any[]>([]);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const loadData = useCallback(
    async (opts: { year: string; month: string; customerQuery: string }) => {
      setLoading(true);
      try {
        const res = await ApiService.getPurchaseDashboard(opts);
        if (res?.periodLabel) setPeriodLabel(res.periodLabel);
        if (res?.kpis) setKpis(res.kpis);
        const list = Array.isArray(res?.rows) ? res.rows : [];
        setRows(list);
        if (list.length === 1) {
          setExpandedKey(`${list[0].code}|${list[0].mobile}`);
        } else {
          setExpandedKey(null);
        }
      } catch {
        setRows([]);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    loadData({ year, month, customerQuery: '' });
  }, []);

  const handleApply = () => {
    setShowMonthList(false);
    setShowBanner(true);
    setAppliedQuery(customerQuery.trim());
    loadData({ year, month, customerQuery: customerQuery.trim() });
  };

  const handleReset = () => {
    setYear(currentYear);
    setMonth(currentMonthName);
    setCustomerQuery('');
    setAppliedQuery('');
    setShowMonthList(false);
    setShowBanner(true);
    loadData({ year: currentYear, month: currentMonthName, customerQuery: '' });
  };

  const kpiCards = [
    {
      label: 'Total Customers with purchases',
      value: kpis.totalCustomers.toLocaleString(),
      colors: [BRAND.navy, BRAND.indigo] as [string, string],
      Icon: Users,
    },
    {
      label: 'Total Purchases',
      value: kpis.totalPurchases.toLocaleString(),
      colors: [BRAND.green, BRAND.greenDark] as [string, string],
      Icon: ShoppingCart,
    },
    {
      label: 'Total Amount',
      value: formatInr(kpis.totalAmount),
      colors: [BRAND.pink, BRAND.magenta] as [string, string],
      Icon: Wallet,
    },
    {
      label: 'Avg per Customer',
      value: formatInr(kpis.avgPerCustomer),
      colors: ['#6366F1', BRAND.violet] as [string, string],
      Icon: TrendingUp,
    },
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View>
        <Text style={styles.pageEyebrow}>PURCHASE DASHBOARD</Text>
        <Text style={styles.pageTitle}>Purchase Dashboards</Text>
      </View>

      {/* Top Filter Bar */}
      <View style={styles.filterCard}>
        <View style={styles.filterGrid}>
          <View style={[styles.filterField, { width: isWide ? '18%' : '48%' }]}>
            <Text style={styles.filterLabel}>Year</Text>
            <TextInput
              style={styles.filterInput}
              value={year}
              onChangeText={setYear}
              keyboardType="numeric"
              maxLength={4}
            />
          </View>

          <View style={[styles.filterField, { width: isWide ? '22%' : '48%' }]}>
            <Text style={styles.filterLabel}>Month</Text>
            <TouchableOpacity
              style={styles.dropdownBtn}
              onPress={() => setShowMonthList((p) => !p)}
              activeOpacity={0.8}
            >
              <Text style={styles.dropdownText}>{month}</Text>
              <ChevronDown size={15} color={BRAND.muted} />
            </TouchableOpacity>
          </View>

          <View style={[styles.filterField, { width: isWide ? '34%' : '100%' }]}>
            <Text style={styles.filterLabel}>Customer Code / Mobile</Text>
            <TextInput
              style={styles.filterInput}
              value={customerQuery}
              onChangeText={setCustomerQuery}
              placeholder="Enter code or mobile number"
              placeholderTextColor={BRAND.muted}
            />
          </View>

          <View style={styles.filterActions}>
            <TouchableOpacity style={styles.applyBtn} onPress={handleApply} activeOpacity={0.85}>
              <Search size={15} color="#FFFFFF" />
              <Text style={styles.applyBtnText}>Apply</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.resetBtn} onPress={handleReset} activeOpacity={0.85}>
              <RotateCcw size={14} color={BRAND.pink} />
              <Text style={styles.resetBtnText}>Reset</Text>
            </TouchableOpacity>
          </View>
        </View>

        {showMonthList && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.monthStrip}
          >
            {MONTHS.map((m) => {
              const active = month === m;
              return (
                <TouchableOpacity
                  key={m}
                  style={[styles.monthChip, active && styles.monthChipActive]}
                  onPress={() => {
                    setMonth(m);
                    setShowMonthList(false);
                  }}
                >
                  <Text style={[styles.monthChipText, active && styles.monthChipTextActive]}>
                    {m}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Dynamic Info Banner */}
      {showBanner && (
        <View style={styles.infoBanner}>
          <View style={styles.infoLeft}>
            <Calendar size={14} color={BRAND.pink} />
            <Text style={styles.infoText}>
              Showing purchase data for <Text style={{ fontWeight: '800' }}>{periodLabel}</Text>.
            </Text>
            {appliedQuery ? (
              <View style={styles.searchBadge}>
                <Text style={styles.searchBadgeText}>Search: &quot;{appliedQuery}&quot;</Text>
              </View>
            ) : null}
            <Text style={styles.infoText}>Click &gt; on any row to see breakdown details.</Text>
          </View>
          <TouchableOpacity onPress={() => setShowBanner(false)}>
            <X size={16} color={BRAND.muted} />
          </TouchableOpacity>
        </View>
      )}

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={BRAND.pink} />
          <Text style={styles.loadingText}>Loading Purchase Summary...</Text>
        </View>
      ) : (
        <>
          {/* 4 KPI Cards */}
          <View style={styles.kpiRow}>
            {kpiCards.map((c) => {
              const IconComp = c.Icon;
              return (
                <LinearGradient
                  key={c.label}
                  colors={c.colors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.kpiCard, { width: isWide ? '24%' : '48.2%' }]}
                >
                  <View style={styles.kpiIconWrap}>
                    <IconComp size={20} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.kpiValue} numberOfLines={1}>
                      {c.value}
                    </Text>
                    <Text style={styles.kpiLabel}>{c.label}</Text>
                  </View>
                </LinearGradient>
              );
            })}
          </View>

          {/* Customer-wise Purchase Summary Table */}
          <View style={styles.tableCard}>
            <Text style={styles.tableTitle}>Customer-wise Purchase Summary</Text>

            <ScrollView
              horizontal={!isWide}
              showsHorizontalScrollIndicator={true}
              style={{ width: '100%', marginTop: 12 }}
              contentContainerStyle={{ flexGrow: 1, width: '100%' }}
            >
              <View style={{ minWidth: isWide ? undefined : 880, width: '100%' }}>
                <View style={styles.tHead}>
                  <Text style={[styles.tHeadCell, { width: 42 }]} />
                  <Text style={[styles.tHeadCell, { width: 46 }]}>#</Text>
                  <Text style={[styles.tHeadCell, { flex: 1.5 }]}>Customer</Text>
                  <Text style={[styles.tHeadCell, { flex: 1 }]}>Code</Text>
                  <Text style={[styles.tHeadCell, { flex: 1 }]}>Mobile</Text>
                  <Text style={[styles.tHeadCell, { width: 88, textAlign: 'center' }]}>Purchases</Text>
                  <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'right' }]}>Total Amount</Text>
                  <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'right' }]}>Total Discount</Text>
                  <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'right' }]}>Customer Paid</Text>
                </View>

                {rows.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>
                      {appliedQuery
                        ? 'No purchases found for this customer in selected period.'
                        : 'No purchases found for selected period.'}
                    </Text>
                  </View>
                ) : (
                  rows.map((r) => {
                    const rowKey = `${r.code}|${r.mobile}`;
                    const isExpanded = expandedKey === rowKey;
                    const breakdown: any[] = Array.isArray(r.breakdown) ? r.breakdown : [];

                    return (
                      <View key={rowKey}>
                        <TouchableOpacity
                          style={[styles.tRow, isExpanded && styles.tRowExpanded]}
                          onPress={() => setExpandedKey(isExpanded ? null : rowKey)}
                          activeOpacity={0.8}
                        >
                          <View style={{ width: 42, alignItems: 'center' }}>
                            {isExpanded ? (
                              <ChevronDown size={16} color={BRAND.pink} />
                            ) : (
                              <ChevronRight size={16} color={BRAND.navy} />
                            )}
                          </View>
                          <Text style={[styles.tCell, { width: 46, color: BRAND.muted }]}>{r.rank}</Text>
                          <Text style={[styles.tCell, { flex: 1.5, fontWeight: '700', color: BRAND.navy }]}>
                            {r.customerName}
                          </Text>
                          <Text style={[styles.tCell, { flex: 1, color: BRAND.muted }]}>{r.code}</Text>
                          <Text style={[styles.tCell, { flex: 1 }]}>{r.mobile}</Text>
                          <Text style={[styles.tCell, { width: 88, textAlign: 'center', fontWeight: '700' }]}>
                            {r.purchases}
                          </Text>
                          <Text style={[styles.tCell, { flex: 1, textAlign: 'right', fontWeight: '700' }]}>
                            {formatInr(r.totalAmount)}
                          </Text>
                          <Text style={[styles.tCell, { flex: 1, textAlign: 'right', color: BRAND.amber, fontWeight: '700' }]}>
                            {formatInr(r.totalDiscount)}
                          </Text>
                          <Text style={[styles.tCell, { flex: 1, textAlign: 'right', color: BRAND.greenDark, fontWeight: '800' }]}>
                            {formatInr(r.customerPaid)}
                          </Text>
                        </TouchableOpacity>

                        {/* Expanded Category Breakdown Sub-table */}
                        {isExpanded && (
                          <View style={styles.subTableWrap}>
                            <View style={styles.subHead}>
                              <Text style={[styles.subHeadCell, { flex: 1.8 }]}>Category</Text>
                              <Text style={[styles.subHeadCell, { width: 90, textAlign: 'center' }]}>Purchases</Text>
                              <Text style={[styles.subHeadCell, { flex: 1, textAlign: 'right' }]}>Total Amount</Text>
                              <Text style={[styles.subHeadCell, { flex: 1, textAlign: 'right' }]}>Discount</Text>
                              <Text style={[styles.subHeadCell, { flex: 1, textAlign: 'right' }]}>Customer Paid</Text>
                            </View>
                            {breakdown.map((b, bIdx) => (
                              <View key={bIdx} style={styles.subRow}>
                                <Text style={[styles.subCell, { flex: 1.8, fontWeight: '700', color: BRAND.navy }]}>
                                  {b.category}
                                </Text>
                                <Text style={[styles.subCell, { width: 90, textAlign: 'center' }]}>{b.purchases}</Text>
                                <Text style={[styles.subCell, { flex: 1, textAlign: 'right' }]}>{formatInr(b.totalAmount)}</Text>
                                <Text style={[styles.subCell, { flex: 1, textAlign: 'right', color: BRAND.amber }]}>
                                  {formatInr(b.discount)}
                                </Text>
                                <Text style={[styles.subCell, { flex: 1, textAlign: 'right', color: BRAND.greenDark, fontWeight: '700' }]}>
                                  {formatInr(b.customerPaid)}
                                </Text>
                              </View>
                            ))}
                            <View style={styles.subTotalRow}>
                              <Text style={[styles.subTotalCell, { flex: 1.8 }]}>TOTAL</Text>
                              <Text style={[styles.subTotalCell, { width: 90, textAlign: 'center' }]}>{r.purchases}</Text>
                              <Text style={[styles.subTotalCell, { flex: 1, textAlign: 'right' }]}>{formatInr(r.totalAmount)}</Text>
                              <Text style={[styles.subTotalCell, { flex: 1, textAlign: 'right' }]}>{formatInr(r.totalDiscount)}</Text>
                              <Text style={[styles.subTotalCell, { flex: 1, textAlign: 'right', color: BRAND.greenDark }]}>
                                {formatInr(r.customerPaid)}
                              </Text>
                            </View>
                          </View>
                        )}
                      </View>
                    );
                  })
                )}
              </View>
            </ScrollView>
          </View>
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BRAND.slateBg },
  content: { padding: 16, paddingBottom: 115, gap: 14 },
  pageEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.2, color: BRAND.pink },
  pageTitle: { fontSize: 20, fontWeight: '800', color: BRAND.navy },
  filterCard: { backgroundColor: BRAND.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: BRAND.border },
  filterGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' },
  filterField: { gap: 4 },
  filterLabel: { fontSize: 11.5, fontWeight: '700', color: BRAND.navy },
  filterInput: { height: 38, borderWidth: 1, borderColor: BRAND.border, borderRadius: 8, paddingHorizontal: 10, fontSize: 12.5, color: BRAND.navyDark, backgroundColor: BRAND.surface },
  dropdownBtn: { height: 38, borderWidth: 1, borderColor: BRAND.border, borderRadius: 8, paddingHorizontal: 10, backgroundColor: BRAND.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dropdownText: { fontSize: 12.5, color: BRAND.navyDark, fontWeight: '600' },
  monthStrip: { gap: 6, paddingTop: 10 },
  monthChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: BRAND.slateBg, borderWidth: 1, borderColor: BRAND.border },
  monthChipActive: { backgroundColor: BRAND.pink, borderColor: BRAND.pink },
  monthChipText: { fontSize: 11.5, fontWeight: '700', color: BRAND.navy },
  monthChipTextActive: { color: '#FFFFFF' },
  filterActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  applyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: BRAND.pink, height: 38, paddingHorizontal: 16, borderRadius: 8 },
  applyBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  resetBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: BRAND.softPinkBg, height: 38, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: BRAND.pink },
  resetBtnText: { color: BRAND.pink, fontSize: 12.5, fontWeight: '700' },
  infoBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: BRAND.softPinkBg, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: '#FBCFE8' },
  infoLeft: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, flex: 1 },
  infoText: { fontSize: 12, color: BRAND.navy },
  searchBadge: { backgroundColor: BRAND.pink, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  searchBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  loadingBox: { paddingVertical: 56, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, fontWeight: '600', color: BRAND.muted },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  kpiCard: { borderRadius: 15, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  kpiIconWrap: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  kpiValue: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  kpiLabel: { fontSize: 11.5, fontWeight: '600', color: 'rgba(255,255,255,0.92)', marginTop: 2 },
  tableCard: { backgroundColor: BRAND.surface, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: BRAND.border },
  tableTitle: { fontSize: 16, fontWeight: '800', color: BRAND.navy },
  tHead: { flexDirection: 'row', alignItems: 'center', backgroundColor: BRAND.softPinkBg, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 8, borderBottomWidth: 1, borderBottomColor: BRAND.border },
  tHeadCell: { fontSize: 12, fontWeight: '800', color: BRAND.navy },
  tRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  tRowExpanded: { backgroundColor: BRAND.softPinkBg },
  tCell: { fontSize: 12.5, color: BRAND.navyDark },
  subTableWrap: { backgroundColor: BRAND.slateBg, padding: 12, borderBottomWidth: 1, borderBottomColor: BRAND.border },
  subHead: { flexDirection: 'row', backgroundColor: BRAND.subHeadBg, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 6 },
  subHeadCell: { fontSize: 11.5, fontWeight: '800', color: BRAND.navy },
  subRow: { flexDirection: 'row', paddingVertical: 8, paddingHorizontal: 10, backgroundColor: BRAND.surface, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  subCell: { fontSize: 12, color: BRAND.navyDark },
  subTotalRow: { flexDirection: 'row', paddingVertical: 9, paddingHorizontal: 10, backgroundColor: BRAND.softPinkBg, borderTopWidth: 1, borderTopColor: BRAND.borderDark },
  subTotalCell: { fontSize: 12, fontWeight: '800', color: BRAND.navy },
  emptyBox: { paddingVertical: 32, alignItems: 'center' },
  emptyText: { fontSize: 13, color: BRAND.muted, fontWeight: '600' },
});
