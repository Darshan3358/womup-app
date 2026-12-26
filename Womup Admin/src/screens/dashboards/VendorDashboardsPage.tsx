import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Search, RotateCcw } from 'lucide-react-native';
import { ApiService } from '../../services/api';

const BRAND = {
  pink: '#FF3B98',
  magenta: '#EC4899',
  softPinkBg: '#FFF1F7',
  navy: '#071B52',
  navyDark: '#0F172A',
  indigo: '#4F46E5',
  green: '#10B981',
  greenDark: '#059669',
  greenTint: '#ECFDF5',
  amber: '#F59E0B',
  red: '#EF4444',
  surface: '#FFFFFF',
  slateBg: '#F8FAFC',
  border: '#E2E8F0',
  muted: '#64748B',
};

const formatInr = (val: number) =>
  `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const VendorDashboardsPage: React.FC = () => {
  const { width } = useWindowDimensions();
  const isWide = width >= 960;

  const [vendorQuery, setVendorQuery] = useState('');
  const [city, setCity] = useState('All Cities');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [loading, setLoading] = useState(true);

  const [revenueMonthly, setRevenueMonthly] = useState<
    { label: string; totalSales: number; collections: number; pointsUsed: number }[]
  >([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [activeMonthIdx, setActiveMonthIdx] = useState<number | null>(null);

  // Table 1 (Transactions) controls
  const [txSearch, setTxSearch] = useState('');
  const [txPageSize, setTxPageSize] = useState(25);
  const [txPage, setTxPage] = useState(1);

  // Table 2 (Purchases) controls
  const [purSearch, setPurSearch] = useState('');
  const [purPageSize, setPurPageSize] = useState(25);
  const [purPage, setPurPage] = useState(1);

  const loadVendorDashboard = useCallback(
    async (opts?: { vendorQuery?: string; city?: string; year?: string }) => {
      setLoading(true);
      try {
        const res = await ApiService.getVendorDashboard(opts);
        setRevenueMonthly(Array.isArray(res?.revenueMonthly) ? res.revenueMonthly : []);
        setTransactions(Array.isArray(res?.transactions) ? res.transactions : []);
        setPurchases(Array.isArray(res?.purchases) ? res.purchases : []);
      } catch {
        setRevenueMonthly([]);
        setTransactions([]);
        setPurchases([]);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    loadVendorDashboard({ vendorQuery, city, year });
  }, []);

  const handleSearch = () => {
    setTxPage(1);
    setPurPage(1);
    loadVendorDashboard({ vendorQuery, city, year });
  };

  const handleReset = () => {
    const defYear = String(new Date().getFullYear());
    setVendorQuery('');
    setCity('All Cities');
    setYear(defYear);
    setTxSearch('');
    setPurSearch('');
    setTxPage(1);
    setPurPage(1);
    loadVendorDashboard({ vendorQuery: '', city: 'All Cities', year: defYear });
  };

  const filteredTx = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter(
      (t) =>
        String(t.id).toLowerCase().includes(q) ||
        String(t.remark).toLowerCase().includes(q) ||
        String(t.date).toLowerCase().includes(q) ||
        String(t.purchaseId).toLowerCase().includes(q),
    );
  }, [transactions, txSearch]);

  const filteredPurchases = useMemo(() => {
    const q = purSearch.trim().toLowerCase();
    if (!q) return purchases;
    return purchases.filter(
      (p) =>
        String(p.id).toLowerCase().includes(q) ||
        String(p.customerName).toLowerCase().includes(q) ||
        String(p.vendorName).toLowerCase().includes(q) ||
        String(p.customerCode).toLowerCase().includes(q) ||
        String(p.vendorCode).toLowerCase().includes(q),
    );
  }, [purchases, purSearch]);

  const pagedTx = filteredTx.slice((txPage - 1) * txPageSize, txPage * txPageSize);
  const txTotalPages = Math.max(1, Math.ceil(filteredTx.length / txPageSize));

  const pagedPur = filteredPurchases.slice((purPage - 1) * purPageSize, purPage * purPageSize);
  const purTotalPages = Math.max(1, Math.ceil(filteredPurchases.length / purPageSize));

  const handleExport = (
    name: string,
    fmt: 'CSV' | 'Excel' | 'PDF' | 'Copy' | 'Print',
    rows: string[][],
  ) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (fmt === 'Print' || fmt === 'PDF') {
        window.print();
        return;
      }
      const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
      if (fmt === 'Copy') {
        navigator.clipboard?.writeText(csv);
        Alert.alert('Copied', `${rows.length - 1} rows copied.`);
        return;
      }
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${name}.${fmt === 'Excel' ? 'xls' : 'csv'}`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      Alert.alert(fmt, `${rows.length - 1} rows ready for ${fmt}.`);
    }
  };

  const maxBar = Math.max(
    1,
    ...revenueMonthly.flatMap((m) => [m.totalSales, m.collections, m.pointsUsed]),
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View>
        <Text style={styles.pageEyebrow}>VENDOR DASHBOARDS</Text>
        <Text style={styles.pageTitle}>Vendor Dashboards</Text>
      </View>

      {/* Filter Bar */}
      <View style={styles.filterCard}>
        <View style={styles.filterGrid}>
          <View style={[styles.filterField, { width: isWide ? '30%' : '100%' }]}>
            <Text style={styles.filterLabel}>Vendor Code / Mobile / Name</Text>
            <TextInput
              style={styles.filterInput}
              value={vendorQuery}
              onChangeText={setVendorQuery}
              placeholder="All Vendors (or enter code/mobile)"
              placeholderTextColor={BRAND.muted}
            />
          </View>
          <View style={[styles.filterField, { width: isWide ? '22%' : '48%' }]}>
            <Text style={styles.filterLabel}>City</Text>
            <TextInput style={styles.filterInput} value={city} onChangeText={setCity} />
          </View>
          <View style={[styles.filterField, { width: isWide ? '16%' : '48%' }]}>
            <Text style={styles.filterLabel}>Year</Text>
            <TextInput
              style={styles.filterInput}
              value={year}
              onChangeText={setYear}
              keyboardType="numeric"
              maxLength={4}
            />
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

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={BRAND.pink} />
          <Text style={styles.loadingText}>Loading Vendor Dashboard...</Text>
        </View>
      ) : (
        <>
          {/* 1. Revenue Analytics (Year) */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Revenue Analytics (Year {year})</Text>

            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: BRAND.indigo }]} />
                <Text style={styles.legendText}>Total Sales</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: BRAND.green }]} />
                <Text style={styles.legendText}>Collections</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: BRAND.pink }]} />
                <Text style={styles.legendText}>Points Used</Text>
              </View>
            </View>

            {activeMonthIdx !== null && revenueMonthly[activeMonthIdx] ? (
              <View style={styles.navyTooltip}>
                <Text style={styles.tooltipTitle}>{revenueMonthly[activeMonthIdx].label}</Text>
                <Text style={styles.tooltipLine}>
                  Total Sales: {formatInr(revenueMonthly[activeMonthIdx].totalSales)}
                </Text>
                <Text style={styles.tooltipLine}>
                  Collections: {formatInr(revenueMonthly[activeMonthIdx].collections)}
                </Text>
                <Text style={styles.tooltipLine}>
                  Points Used: {formatInr(revenueMonthly[activeMonthIdx].pointsUsed)}
                </Text>
              </View>
            ) : null}

            <ScrollView
              horizontal={!isWide}
              showsHorizontalScrollIndicator={false}
              style={{ width: '100%' }}
              contentContainerStyle={{ flexGrow: 1, width: '100%' }}
            >
              <View style={[styles.barChartRow, { width: '100%' }]}>
                {revenueMonthly.map((m, idx) => (
                  <TouchableOpacity
                    key={m.label}
                    style={styles.barGroup}
                    onPress={() => setActiveMonthIdx(activeMonthIdx === idx ? null : idx)}
                  >
                    <View style={styles.barPair}>
                      <View
                        style={[
                          styles.bar,
                          {
                            height: Math.max(m.totalSales > 0 ? 4 : 0, (m.totalSales / maxBar) * 200),
                            backgroundColor: BRAND.indigo,
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.bar,
                          {
                            height: Math.max(m.collections > 0 ? 4 : 0, (m.collections / maxBar) * 200),
                            backgroundColor: BRAND.green,
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.bar,
                          {
                            height: Math.max(m.pointsUsed > 0 ? 4 : 0, (m.pointsUsed / maxBar) * 200),
                            backgroundColor: BRAND.pink,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.xTick}>{m.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>

          {/* 2. Transaction List */}
          <View style={styles.tableWrapCard}>
            <LinearGradient
              colors={[BRAND.navy, BRAND.magenta]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.bannerHeader}
            >
              <Text style={styles.bannerHeaderTitle}>Transaction List</Text>
            </LinearGradient>

            <View style={styles.tableInner}>
              <View style={styles.toolbar}>
                <View style={styles.entriesRow}>
                  <Text style={styles.entriesLbl}>Show</Text>
                  {[10, 25, 50, 100].map((sz) => (
                    <TouchableOpacity
                      key={sz}
                      style={[styles.entryChip, txPageSize === sz && styles.entryChipActive]}
                      onPress={() => {
                        setTxPageSize(sz);
                        setTxPage(1);
                      }}
                    >
                      <Text
                        style={[styles.entryChipText, txPageSize === sz && styles.entryChipTextActive]}
                      >
                        {sz}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  <Text style={styles.entriesLbl}>entries</Text>
                </View>

                <View style={styles.toolbarRight}>
                  <View style={styles.exportRow}>
                    {(['CSV', 'Excel', 'PDF', 'Copy', 'Print'] as const).map((fmt) => (
                      <TouchableOpacity
                        key={fmt}
                        style={styles.exportBtn}
                        onPress={() =>
                          handleExport('vendor-transactions', fmt, [
                            ['ID', 'Date', 'Type', 'Purchase ID', 'Total Amount', 'Vendor Amount', 'Vendor %', 'Remark', 'Available Balance'],
                            ...filteredTx.map((t) => [
                              t.id,
                              t.date,
                              t.type,
                              t.purchaseId,
                              String(t.totalAmount),
                              String(t.vendorAmount),
                              t.vendorPct,
                              t.remark,
                              String(t.availableBalance),
                            ]),
                          ])
                        }
                      >
                        <Text style={styles.exportBtnText}>{fmt}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    style={styles.tableSearchInput}
                    placeholder="Search..."
                    placeholderTextColor={BRAND.muted}
                    value={txSearch}
                    onChangeText={(t) => {
                      setTxSearch(t);
                      setTxPage(1);
                    }}
                  />
                </View>
              </View>

              <ScrollView
                horizontal={!isWide}
                showsHorizontalScrollIndicator={true}
                style={{ width: '100%' }}
                contentContainerStyle={{ flexGrow: 1, width: '100%' }}
              >
                <View style={{ minWidth: isWide ? undefined : 960, width: '100%' }}>
                  <View style={styles.tHead}>
                    {['ID', 'Date & Time', 'Type', 'Purchase ID', 'Total Amount', 'Vendor Amount', 'Vendor %', 'Remark', 'Available Balance'].map((h) => (
                      <Text key={h} style={[styles.tHeadCell, { flex: h === 'Remark' ? 1.8 : 1 }]}>
                        {h}
                      </Text>
                    ))}
                  </View>
                  {pagedTx.length === 0 ? (
                    <Text style={styles.emptyText}>No vendor transactions found.</Text>
                  ) : (
                    pagedTx.map((t, idx) => (
                      <View key={idx} style={[styles.tRow, idx % 2 === 1 && styles.tRowAlt]}>
                        <Text style={[styles.tCell, { flex: 1 }]}>{t.id}</Text>
                        <Text style={[styles.tCell, { flex: 1 }]}>{t.date}</Text>
                        <View style={{ flex: 1 }}>
                          <View
                            style={[
                              styles.typePill,
                              { backgroundColor: t.type === 'Credit' ? BRAND.green : BRAND.red },
                            ]}
                          >
                            <Text style={styles.typePillText}>{t.type}</Text>
                          </View>
                        </View>
                        <Text style={[styles.tCell, { flex: 1 }]}>{t.purchaseId}</Text>
                        <Text style={[styles.tCell, { flex: 1, fontWeight: '700', color: BRAND.greenDark }]}>
                          {formatInr(t.totalAmount)}
                        </Text>
                        <Text style={[styles.tCell, { flex: 1 }]}>{formatInr(t.vendorAmount)}</Text>
                        <Text style={[styles.tCell, { flex: 1 }]}>{t.vendorPct}</Text>
                        <Text style={[styles.tCell, { flex: 1.8 }]} numberOfLines={1}>
                          {t.remark}
                        </Text>
                        <Text style={[styles.tCell, { flex: 1, fontWeight: '800', color: BRAND.navy }]}>
                          {formatInr(t.availableBalance)}
                        </Text>
                      </View>
                    ))
                  )}
                </View>
              </ScrollView>

              <View style={styles.paginationFooter}>
                <Text style={styles.entriesLbl}>
                  Page {txPage} / {txTotalPages} ({filteredTx.length} entries)
                </Text>
                <View style={styles.pageBtns}>
                  <TouchableOpacity
                    style={styles.pageBtn}
                    disabled={txPage <= 1}
                    onPress={() => setTxPage((p) => Math.max(1, p - 1))}
                  >
                    <Text style={styles.pageBtnTxt}>Prev</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.pageBtn}
                    disabled={txPage >= txTotalPages}
                    onPress={() => setTxPage((p) => Math.min(txTotalPages, p + 1))}
                  >
                    <Text style={styles.pageBtnTxt}>Next</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>

          {/* 3. Purchase List */}
          <View style={styles.tableWrapCard}>
            <LinearGradient
              colors={[BRAND.navy, BRAND.magenta]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.bannerHeader}
            >
              <Text style={styles.bannerHeaderTitle}>Purchase List</Text>
            </LinearGradient>

            <View style={styles.tableInner}>
              <View style={styles.toolbar}>
                <View style={styles.entriesRow}>
                  <Text style={styles.entriesLbl}>Show</Text>
                  {[10, 25, 50, 100].map((sz) => (
                    <TouchableOpacity
                      key={sz}
                      style={[styles.entryChip, purPageSize === sz && styles.entryChipActive]}
                      onPress={() => {
                        setPurPageSize(sz);
                        setPurPage(1);
                      }}
                    >
                      <Text
                        style={[styles.entryChipText, purPageSize === sz && styles.entryChipTextActive]}
                      >
                        {sz}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  <Text style={styles.entriesLbl}>entries</Text>
                </View>

                <View style={styles.toolbarRight}>
                  <View style={styles.exportRow}>
                    {(['CSV', 'Excel', 'PDF', 'Copy', 'Print'] as const).map((fmt) => (
                      <TouchableOpacity
                        key={fmt}
                        style={styles.exportBtn}
                        onPress={() =>
                          handleExport('vendor-purchases', fmt, [
                            ['ID', 'Status', 'Date', 'Customer', 'Customer Number', 'Customer Code', 'Vendor', 'Vendor Number', 'Vendor Code', 'Agent', 'Agent Number', 'Agent Code', 'Total Amount'],
                            ...filteredPurchases.map((p) => [
                              p.id,
                              p.status,
                              `${p.date} ${p.time}`,
                              p.customerName,
                              p.customerNumber,
                              p.customerCode,
                              p.vendorName,
                              p.vendorNumber,
                              p.vendorCode,
                              p.agentName,
                              p.agentNumber,
                              p.agentCode,
                              String(p.totalAmount),
                            ]),
                          ])
                        }
                      >
                        <Text style={styles.exportBtnText}>{fmt}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    style={styles.tableSearchInput}
                    placeholder="Search..."
                    placeholderTextColor={BRAND.muted}
                    value={purSearch}
                    onChangeText={(t) => {
                      setPurSearch(t);
                      setPurPage(1);
                    }}
                  />
                </View>
              </View>

              <ScrollView
                horizontal={!isWide}
                showsHorizontalScrollIndicator={true}
                style={{ width: '100%' }}
                contentContainerStyle={{ flexGrow: 1, width: '100%' }}
              >
                <View style={{ minWidth: isWide ? undefined : 1220, width: '100%' }}>
                  <View style={styles.tHead}>
                    {['ID', 'Status', 'Date & Time', 'Customer', 'Number', 'Code', 'Vendor', 'Number', 'Code', 'Agent', 'Number', 'Code', 'Total Amount'].map((h, i) => (
                      <Text key={i} style={[styles.tHeadCell, { flex: 1 }]}>
                        {h}
                      </Text>
                    ))}
                  </View>
                  {pagedPur.length === 0 ? (
                    <Text style={styles.emptyText}>No purchases found.</Text>
                  ) : (
                    pagedPur.map((p, idx) => (
                      <View key={idx} style={[styles.tRow, idx % 2 === 1 && styles.tRowAlt]}>
                        <Text style={[styles.tCell, { flex: 1 }]}>{p.id}</Text>
                        <Text style={[styles.tCell, { flex: 1, fontWeight: '700', color: BRAND.greenDark }]}>
                          {p.status}
                        </Text>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.tCell, { fontWeight: '700' }]}>{p.date}</Text>
                          <Text style={{ fontSize: 10, color: BRAND.muted }}>{p.time}</Text>
                        </View>
                        <Text style={[styles.tCell, { flex: 1, fontWeight: '600' }]}>{p.customerName}</Text>
                        <Text style={[styles.tCell, { flex: 1 }]}>{p.customerNumber}</Text>
                        <Text style={[styles.tCell, { flex: 1 }]}>{p.customerCode}</Text>
                        <Text style={[styles.tCell, { flex: 1, fontWeight: '700', color: BRAND.navy }]}>{p.vendorName}</Text>
                        <Text style={[styles.tCell, { flex: 1 }]}>{p.vendorNumber}</Text>
                        <Text style={[styles.tCell, { flex: 1 }]}>{p.vendorCode}</Text>
                        <Text style={[styles.tCell, { flex: 1 }]}>{p.agentName}</Text>
                        <Text style={[styles.tCell, { flex: 1 }]}>{p.agentNumber || '-'}</Text>
                        <Text style={[styles.tCell, { flex: 1 }]}>{p.agentCode || '-'}</Text>
                        <Text style={[styles.tCell, { flex: 1, fontWeight: '800', color: BRAND.greenDark }]}>
                          {formatInr(p.totalAmount)}
                        </Text>
                      </View>
                    ))
                  )}
                </View>
              </ScrollView>

              <View style={styles.paginationFooter}>
                <Text style={styles.entriesLbl}>
                  Page {purPage} / {purTotalPages} ({filteredPurchases.length} entries)
                </Text>
                <View style={styles.pageBtns}>
                  <TouchableOpacity
                    style={styles.pageBtn}
                    disabled={purPage <= 1}
                    onPress={() => setPurPage((p) => Math.max(1, p - 1))}
                  >
                    <Text style={styles.pageBtnTxt}>Prev</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.pageBtn}
                    disabled={purPage >= purTotalPages}
                    onPress={() => setPurPage((p) => Math.min(purTotalPages, p + 1))}
                  >
                    <Text style={styles.pageBtnTxt}>Next</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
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
  filterActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  searchBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: BRAND.pink, height: 38, paddingHorizontal: 16, borderRadius: 8 },
  searchBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  resetBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: BRAND.softPinkBg, height: 38, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: BRAND.pink },
  resetBtnText: { color: BRAND.pink, fontSize: 12.5, fontWeight: '700' },
  loadingBox: { paddingVertical: 56, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, fontWeight: '600', color: BRAND.muted },
  sectionCard: { backgroundColor: BRAND.surface, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: BRAND.border },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: BRAND.navy },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 10, marginBottom: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 3 },
  legendText: { fontSize: 12, fontWeight: '600', color: BRAND.navy },
  navyTooltip: { backgroundColor: BRAND.navy, borderRadius: 8, padding: 10, marginBottom: 10, alignSelf: 'flex-start' },
  tooltipTitle: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', marginBottom: 4 },
  tooltipLine: { color: '#E2E8F0', fontSize: 11.5, fontWeight: '600' },
  barChartRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', height: 240, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: BRAND.border, gap: 18 },
  barGroup: { alignItems: 'center', flex: 1, minWidth: 46 },
  barPair: { flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 200 },
  bar: { width: 14, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  xTick: { fontSize: 10.5, color: BRAND.muted, fontWeight: '600', marginTop: 4 },
  tableWrapCard: { backgroundColor: BRAND.surface, borderRadius: 14, borderWidth: 1, borderColor: BRAND.border, overflow: 'hidden' },
  bannerHeader: { paddingHorizontal: 16, paddingVertical: 12 },
  bannerHeaderTitle: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  tableInner: { padding: 14 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 },
  entriesRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  entriesLbl: { fontSize: 12, color: BRAND.muted, fontWeight: '600' },
  entryChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: BRAND.slateBg, borderWidth: 1, borderColor: BRAND.border },
  entryChipActive: { backgroundColor: BRAND.pink, borderColor: BRAND.pink },
  entryChipText: { fontSize: 11.5, fontWeight: '700', color: BRAND.navy },
  entryChipTextActive: { color: '#FFFFFF' },
  toolbarRight: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  exportRow: { flexDirection: 'row', gap: 6 },
  exportBtn: { backgroundColor: BRAND.navy, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  exportBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },
  tableSearchInput: { height: 32, minWidth: 180, borderWidth: 1, borderColor: BRAND.border, borderRadius: 8, paddingHorizontal: 10, fontSize: 12, color: BRAND.navyDark, backgroundColor: BRAND.slateBg },
  tHead: { flexDirection: 'row', backgroundColor: BRAND.softPinkBg, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 8, borderBottomWidth: 1, borderBottomColor: BRAND.border },
  tHeadCell: { fontSize: 11.5, fontWeight: '800', color: BRAND.navy },
  tRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: BRAND.border },
  tRowAlt: { backgroundColor: '#FCF9FF' },
  tCell: { fontSize: 12, color: BRAND.navyDark },
  typePill: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  typePillText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  emptyText: { textAlign: 'center', paddingVertical: 24, fontSize: 12.5, color: BRAND.muted, fontWeight: '600' },
  paginationFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  pageBtns: { flexDirection: 'row', gap: 6 },
  pageBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: BRAND.border, backgroundColor: BRAND.surface },
  pageBtnTxt: { fontSize: 12, fontWeight: '700', color: BRAND.navy },
});
