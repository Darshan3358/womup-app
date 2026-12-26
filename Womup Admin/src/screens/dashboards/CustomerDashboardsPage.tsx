import React, { useMemo, useState } from 'react';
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
import Svg, { Path, Circle, Line as SvgLine, G } from 'react-native-svg';
import {
  Search,
  RotateCcw,
  Coins,
  CreditCard,
  Wallet,
  ShoppingCart,
  Tag,
  Share2,
  Users,
  Gift,
  IndianRupee,
  Info,
} from 'lucide-react-native';
import { ApiService } from '../../services/api';
import { DatePickerInput } from '../../components/common/DatePickerInput';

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
  greenTint: '#ECFDF5',
  amber: '#F59E0B',
  red: '#EF4444',
  redDark: '#DC2626',
  teal: '#0D9488',
  surface: '#FFFFFF',
  slateBg: '#F8FAFC',
  blueTint: '#EFF6FF',
  border: '#E2E8F0',
  muted: '#64748B',
};

const formatInr = (val: number) =>
  `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const CustomerDashboardsPage: React.FC = () => {
  const { width } = useWindowDimensions();
  const isWide = width >= 960;

  const [country, setCountry] = useState('All Countries');
  const [stateFilter, setStateFilter] = useState('All States');
  const [city, setCity] = useState('All Cities');
  const [customerQuery, setCustomerQuery] = useState('');
  const [startDate, setStartDate] = useState('01-12-2026');
  const [endDate, setEndDate] = useState('26-12-2026');

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any | null>(null);
  const [notFound, setNotFound] = useState(false);

  // Transaction History tab & search
  const [txTab, setTxTab] = useState<'all' | 'credit' | 'debit'>('all');
  const [txSearch, setTxSearch] = useState('');
  const [purSearch, setPurSearch] = useState('');

  const handleSearch = async () => {
    const q = customerQuery.trim();
    if (!q) {
      setData(null);
      setNotFound(false);
      return;
    }
    setLoading(true);
    setNotFound(false);
    try {
      const res = await ApiService.getCustomerDashboard({
        customerQuery: q,
        startDate,
        endDate,
      });
      if (res?.found && res?.customer) {
        setData(res);
      } else {
        setData(null);
        setNotFound(true);
      }
    } catch {
      setData(null);
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setCountry('All Countries');
    setStateFilter('All States');
    setCity('All Cities');
    setCustomerQuery('');
    setStartDate('01-12-2026');
    setEndDate('26-12-2026');
    setData(null);
    setNotFound(false);
    setTxSearch('');
    setPurSearch('');
  };

  const filteredTx = useMemo(() => {
    const list: any[] = data?.transactionHistory || [];
    const q = txSearch.trim().toLowerCase();
    return list.filter((item) => {
      if (txTab === 'credit' && item.isDebit) return false;
      if (txTab === 'debit' && !item.isDebit) return false;
      if (!q) return true;
      return (
        String(item.description).toLowerCase().includes(q) ||
        String(item.date).toLowerCase().includes(q)
      );
    });
  }, [data?.transactionHistory, txTab, txSearch]);

  const filteredPurchases = useMemo(() => {
    const list: any[] = data?.purchaseHistory || [];
    const q = purSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) =>
        String(p.vendor).toLowerCase().includes(q) ||
        String(p.code).toLowerCase().includes(q) ||
        String(p.date).toLowerCase().includes(q),
    );
  }, [data?.purchaseHistory, purSearch]);

  const handleExportPurchases = (fmt: 'CSV' | 'Excel' | 'PDF' | 'Copy' | 'Print') => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (fmt === 'Print' || fmt === 'PDF') {
        window.print();
        return;
      }
      const headers = ['Status', 'Date', 'Vendor', 'Code', 'Number', 'Bill Amount', 'Customer %', 'Points Used', 'Vendor %', 'Admin Collection', 'Net Amount'];
      const rows = filteredPurchases.map((p) => [
        p.status,
        p.date,
        p.vendor,
        p.code,
        p.number,
        p.billAmount,
        p.customerPct,
        p.pointsUsed,
        p.vendorPct,
        p.adminCollection,
        p.netAmount,
      ]);
      const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      if (fmt === 'Copy') {
        navigator.clipboard?.writeText(csv);
        Alert.alert('Copied', `${filteredPurchases.length} rows copied.`);
        return;
      }
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `customer-purchases.${fmt === 'Excel' ? 'xls' : 'csv'}`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const renderLineChart = (
    title: string,
    series: { name: string; color: string; values: number[]; fill?: boolean }[],
    labels: string[],
  ) => {
    const chartW = Math.max(340, labels.length * (labels.length > 15 ? 28 : 54));
    const chartH = 160;
    const padL = 16;
    const padR = 16;
    const padT = 16;
    const padB = 24;
    const innerW = chartW - padL - padR;
    const innerH = chartH - padT - padB;
    const maxVal = Math.max(1, ...series.flatMap((s) => s.values));

    const getX = (i: number) =>
      labels.length <= 1 ? padL + innerW / 2 : padL + (i / (labels.length - 1)) * innerW;
    const getY = (v: number) => padT + innerH - (v / maxVal) * innerH;

    return (
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <View style={styles.legendRow}>
          {series.map((s) => (
            <View key={s.name} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: s.color }]} />
              <Text style={styles.legendText}>{s.name}</Text>
            </View>
          ))}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, width: '100%' }}>
          <View style={{ flex: 1, minWidth: chartW }}>
            <Svg width={chartW} height={chartH}>
              {[0, 0.25, 0.5, 0.75, 1].map((r, i) => (
                <SvgLine
                  key={i}
                  x1={padL}
                  y1={padT + innerH * r}
                  x2={chartW - padR}
                  y2={padT + innerH * r}
                  stroke={BRAND.border}
                  strokeDasharray="3,3"
                  strokeWidth={1}
                />
              ))}
              {series.map((s) => {
                if (labels.length === 0) return null;
                const dPath = s.values
                  .map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(v)}`)
                  .join(' ');
                const areaPath =
                  s.fill && labels.length > 1
                    ? `${dPath} L ${getX(labels.length - 1)} ${padT + innerH} L ${getX(0)} ${padT + innerH} Z`
                    : '';
                return (
                  <G key={s.name}>
                    {areaPath ? <Path d={areaPath} fill={s.color} fillOpacity={0.14} /> : null}
                    <Path d={dPath} fill="none" stroke={s.color} strokeWidth={2.5} />
                    {s.values.map((v, i) => (
                      <Circle key={i} cx={getX(i)} cy={getY(v)} r={3} fill={s.color} stroke="#FFFFFF" strokeWidth={1.5} />
                    ))}
                  </G>
                );
              })}
            </Svg>
            <View style={{ flexDirection: 'row', width: chartW, paddingHorizontal: padL - 8 }}>
              {labels.map((lbl, i) => (
                <View key={i} style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={styles.xTick}>{lbl}</Text>
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
      </View>
    );
  };

  const k = data?.kpis;
  const kpiCards = k
    ? [
        { label: 'Total Points Earned', value: formatInr(k.totalPointsEarned), colors: [BRAND.pink, BRAND.magenta] as [string, string], Icon: Coins },
        { label: 'Total Points Credits', value: formatInr(k.totalPointsCredits), colors: [BRAND.indigo, '#6366F1'] as [string, string], Icon: CreditCard },
        { label: 'Total Points Referrals', value: formatInr(k.totalPointsReferrals), colors: [BRAND.violet, '#9333EA'] as [string, string], Icon: Share2 },
        { label: 'Total Points Purchase', value: formatInr(k.totalPointsPurchase), colors: [BRAND.amber, '#FBBF24'] as [string, string], Icon: ShoppingCart },
        { label: 'Total Points Used', value: formatInr(k.totalPointsUsed), colors: [BRAND.green, BRAND.greenDark] as [string, string], Icon: Tag },
        { label: 'Referral Customers', value: String(k.referralCustomersCount), colors: [BRAND.indigo, BRAND.pink] as [string, string], Icon: Users },
        { label: 'Referral Points Given', value: formatInr(k.referralPointsGiven), colors: [BRAND.magenta, '#F472B6'] as [string, string], Icon: Gift },
        { label: 'Available Points', value: formatInr(k.availablePoints), colors: [BRAND.navy, '#1E3A8A'] as [string, string], Icon: Wallet },
        { label: 'Total Purchased INR', value: formatInr(k.totalPurchasedInr), colors: [BRAND.navy, '#1E293B'] as [string, string], Icon: IndianRupee },
        { label: 'Total Purchased Points', value: Number(k.totalPurchasedPoints || 0).toFixed(2), colors: [BRAND.teal, BRAND.green] as [string, string], Icon: Coins },
      ]
    : [];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View>
        <Text style={styles.pageEyebrow}>CUSTOMER DASHBOARD</Text>
        <Text style={styles.pageTitle}>Customer Dashboards</Text>
      </View>

      {/* Top Filter Bar */}
      <View style={styles.filterCard}>
        <View style={styles.filterGrid}>
          <View style={[styles.filterField, { width: isWide ? '18%' : '48%' }]}>
            <Text style={styles.filterLabel}>Country</Text>
            <TextInput style={styles.filterInput} value={country} onChangeText={setCountry} />
          </View>
          <View style={[styles.filterField, { width: isWide ? '18%' : '48%' }]}>
            <Text style={styles.filterLabel}>State</Text>
            <TextInput style={styles.filterInput} value={stateFilter} onChangeText={setStateFilter} />
          </View>
          <View style={[styles.filterField, { width: isWide ? '18%' : '48%' }]}>
            <Text style={styles.filterLabel}>City</Text>
            <TextInput style={styles.filterInput} value={city} onChangeText={setCity} />
          </View>
          <View style={[styles.filterField, { width: isWide ? '22%' : '48%' }]}>
            <Text style={styles.filterLabel}>
              Customer Code / Mobile <Text style={{ color: BRAND.red }}>*</Text>
            </Text>
            <TextInput
              style={styles.filterInput}
              value={customerQuery}
              onChangeText={setCustomerQuery}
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

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={BRAND.pink} />
          <Text style={styles.loadingText}>Loading Customer Dashboard...</Text>
        </View>
      ) : !data?.customer ? (
        <View style={styles.infoBanner}>
          <Info size={16} color={BRAND.indigo} />
          <Text style={styles.infoBannerText}>
            {notFound
              ? 'Customer not found for that code or mobile.'
              : 'Please enter a customer code or mobile to view the dashboard.'}
          </Text>
        </View>
      ) : (
        <>
          {/* Customer Identity Strip */}
          <View style={styles.identityStrip}>
            <View>
              <Text style={styles.custName}>{data.customer.name}</Text>
              <Text style={styles.custMeta}>
                Mobile: {data.customer.mobile}   •   Current Balance:{' '}
                {formatInr(data.customer.currentBalance)}
              </Text>
            </View>
            <Text style={styles.periodText}>Period: {data.customer.periodLabel}</Text>
          </View>

          {/* 10 KPI Cards */}
          <View style={styles.kpiGrid}>
            {kpiCards.map((c, idx) => {
              const IconComp = c.Icon;
              const wideCard = idx >= 8 && isWide ? '49%' : isWide ? '24%' : '48.2%';
              return (
                <LinearGradient
                  key={c.label}
                  colors={c.colors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.kpiCard, { width: wideCard }]}
                >
                  <View style={styles.kpiIconWrap}>
                    <IconComp size={19} color="#FFFFFF" />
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

          {/* 4 Charts */}
          {renderLineChart(
            `Monthly Points Purchase (${new Date().getFullYear()})`,
            [
              { name: 'Revenue (INR)', color: BRAND.amber, values: (data.charts?.monthlyPointsPurchase || []).map((m: any) => m.revenue) },
              { name: 'Points Purchased', color: BRAND.indigo, values: (data.charts?.monthlyPointsPurchase || []).map((m: any) => m.points) },
              { name: 'Transactions', color: BRAND.green, values: (data.charts?.monthlyPointsPurchase || []).map((m: any) => m.transactions) },
            ],
            (data.charts?.monthlyPointsPurchase || []).map((m: any) => m.label),
          )}

          {renderLineChart(
            `Daily Points Activity (${data.customer.startMonthLabel})`,
            [
              { name: 'Points Earned', color: BRAND.green, values: (data.charts?.dailyPointsActivity || []).map((d: any) => d.earned), fill: true },
              { name: 'Points Used', color: BRAND.pink, values: (data.charts?.dailyPointsActivity || []).map((d: any) => d.used) },
            ],
            (data.charts?.dailyPointsActivity || []).map((d: any) => d.label),
          )}

          {/* Monthly Points Overview (Grouped Bar) */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Monthly Points Overview ({new Date().getFullYear()})</Text>
            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: BRAND.indigo }]} />
                <Text style={styles.legendText}>Points Earned</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: BRAND.pink }]} />
                <Text style={styles.legendText}>Points Used</Text>
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, width: '100%' }}>
              <View style={[styles.barRow, { flex: 1, width: '100%' }]}>
                {(data.charts?.monthlyPointsOverview || []).map((m: any) => {
                  const maxOv = Math.max(
                    1,
                    ...(data.charts?.monthlyPointsOverview || []).flatMap((x: any) => [x.earned, x.used]),
                  );
                  return (
                    <View key={m.label} style={styles.barGroup}>
                      <View style={styles.barPair}>
                        <View style={[styles.bar, { height: Math.max(m.earned > 0 ? 4 : 0, (m.earned / maxOv) * 130), backgroundColor: BRAND.indigo }]} />
                        <View style={[styles.bar, { height: Math.max(m.used > 0 ? 4 : 0, (m.used / maxOv) * 130), backgroundColor: BRAND.pink }]} />
                      </View>
                      <Text style={styles.xTick}>{m.label}</Text>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </View>

          {renderLineChart(
            `Monthly Purchase Amount (${new Date().getFullYear()})`,
            [
              { name: 'Purchase Amount (₹)', color: BRAND.pink, values: (data.charts?.monthlyPurchaseAmount || []).map((m: any) => m.amount), fill: true },
            ],
            (data.charts?.monthlyPurchaseAmount || []).map((m: any) => m.label),
          )}

          {/* Points Purchase History Widget */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Points Purchase History</Text>
            <View style={[styles.miniGrid, isWide && { flexDirection: 'row' }]}>
              {[
                { label: 'Successful', val: data.pointsPurchaseSummary?.successful || 0, color: BRAND.green },
                { label: 'Pending', val: data.pointsPurchaseSummary?.pending || 0, color: BRAND.amber },
                { label: 'Failed', val: data.pointsPurchaseSummary?.failed || 0, color: BRAND.red },
                { label: 'Average', val: formatInr(data.pointsPurchaseSummary?.average || 0), color: BRAND.indigo },
              ].map((m) => (
                <View key={m.label} style={styles.miniCard}>
                  <Text style={[styles.miniLbl, { color: m.color }]}>{m.label}</Text>
                  <Text style={styles.miniVal}>{m.val}</Text>
                </View>
              ))}
            </View>
            {(data.pointsPurchaseHistory || []).length === 0 ? (
              <Text style={styles.emptyText}>No points purchase history available</Text>
            ) : (
              data.pointsPurchaseHistory.map((p: any, idx: number) => (
                <View key={idx} style={styles.tRow}>
                  <Text style={[styles.tCell, { flex: 1 }]}>{p.date}</Text>
                  <Text style={[styles.tCell, { flex: 0.8 }]}>{p.time}</Text>
                  <Text style={[styles.tCell, { flex: 1, fontWeight: '700' }]}>{formatInr(p.amountInr)}</Text>
                  <Text style={[styles.tCell, { flex: 1 }]}>{p.points}</Text>
                  <Text style={[styles.tCell, { flex: 1 }]}>{p.status}</Text>
                  <Text style={[styles.tCell, { flex: 1.2 }]}>{p.paymentId}</Text>
                </View>
              ))
            )}
          </View>

          {/* Purchase History Table */}
          <View style={styles.sectionCard}>
            <View style={styles.toolbar}>
              <Text style={styles.sectionTitle}>Purchase History</Text>
              <View style={styles.toolbarRight}>
                <View style={styles.exportRow}>
                  {(['CSV', 'Excel', 'PDF', 'Copy', 'Print'] as const).map((fmt) => (
                    <TouchableOpacity key={fmt} style={styles.exportBtn} onPress={() => handleExportPurchases(fmt)}>
                      <Text style={styles.exportBtnText}>{fmt}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  style={styles.tableSearchInput}
                  placeholder="Search..."
                  placeholderTextColor={BRAND.muted}
                  value={purSearch}
                  onChangeText={setPurSearch}
                />
              </View>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={{ flexGrow: 1, width: '100%' }}>
              <View style={{ minWidth: 960, width: '100%', flex: 1 }}>
                <View style={styles.tHead}>
                  {['Status', 'Date', 'Vendor', 'Code', 'Number', 'Bill Amount', 'Customer %', 'Points Used', 'Vendor %', 'Admin Collection', 'Net Amount'].map((h) => (
                    <Text key={h} style={[styles.tHeadCell, { flex: h === 'Vendor' ? 1.5 : 1 }]}>{h}</Text>
                  ))}
                </View>
                {filteredPurchases.length === 0 ? (
                  <Text style={styles.emptyText}>No purchase history found</Text>
                ) : (
                  filteredPurchases.map((p: any, idx: number) => (
                    <View key={idx} style={styles.tRow}>
                      <Text style={[styles.tCell, { flex: 1, fontWeight: '700', color: BRAND.greenDark }]}>{p.status}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{p.date}</Text>
                      <Text style={[styles.tCell, { flex: 1.5, fontWeight: '700', color: BRAND.navy }]}>{p.vendor}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{p.code}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{p.number}</Text>
                      <Text style={[styles.tCell, { flex: 1, fontWeight: '700' }]}>{formatInr(p.billAmount)}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{p.customerPct}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{formatInr(p.pointsUsed)}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{p.vendorPct}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{formatInr(p.adminCollection)}</Text>
                      <Text style={[styles.tCell, { flex: 1, fontWeight: '800', color: BRAND.greenDark }]}>{formatInr(p.netAmount)}</Text>
                    </View>
                  ))
                )}
              </View>
            </ScrollView>
          </View>

          {/* Referral Points Given to Others */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Referral Points Given to Others</Text>
            <View style={[styles.tHead, { marginTop: 10 }]}>
              <Text style={[styles.tHeadCell, { flex: 1.4 }]}>Customer Name</Text>
              <Text style={[styles.tHeadCell, { flex: 1 }]}>Code</Text>
              <Text style={[styles.tHeadCell, { flex: 1 }]}>Mobile</Text>
              <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'right' }]}>Total Referral Points Earned</Text>
            </View>
            <Text style={styles.emptyText}>No referral points data available</Text>
          </View>

          {/* Referral Customers */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Referral Customers (People you referred)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={{ flexGrow: 1, width: '100%' }} style={{ marginTop: 10 }}>
              <View style={{ minWidth: 680, width: '100%', flex: 1 }}>
                <View style={styles.tHead}>
                  <Text style={[styles.tHeadCell, { flex: 1.5 }]}>Name</Text>
                  <Text style={[styles.tHeadCell, { flex: 1 }]}>Code</Text>
                  <Text style={[styles.tHeadCell, { flex: 1 }]}>Mobile</Text>
                  <Text style={[styles.tHeadCell, { flex: 1 }]}>Join Date</Text>
                  <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'right' }]}>Points Earned</Text>
                </View>
                {(data.referralCustomers || []).length === 0 ? (
                  <Text style={styles.emptyText}>No referred customers yet</Text>
                ) : (
                  data.referralCustomers.slice(0, 30).map((r: any, idx: number) => (
                    <View key={idx} style={styles.tRow}>
                      <Text style={[styles.tCell, { flex: 1.5, fontWeight: '600' }]}>{r.name}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{r.code}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{r.mobile}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{r.joinDate}</Text>
                      <Text style={[styles.tCell, { flex: 1, textAlign: 'right', fontWeight: '700' }]}>
                        {formatInr(r.pointsEarned)}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </ScrollView>
          </View>

          {/* Transaction History (Credited & Debited Points) */}
          <View style={styles.sectionCard}>
            <View style={styles.toolbar}>
              <View style={styles.tabsRow}>
                {(
                  [
                    { key: 'all', label: 'All' },
                    { key: 'credit', label: 'Credits Earned' },
                    { key: 'debit', label: 'Points Used' },
                  ] as const
                ).map((t) => {
                  const active = txTab === t.key;
                  return (
                    <TouchableOpacity
                      key={t.key}
                      style={[styles.txTabBtn, active && styles.txTabBtnActive]}
                      onPress={() => setTxTab(t.key)}
                    >
                      <Text style={[styles.txTabText, active && styles.txTabTextActive]}>
                        {t.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TextInput
                style={styles.tableSearchInput}
                placeholder="Search..."
                placeholderTextColor={BRAND.muted}
                value={txSearch}
                onChangeText={setTxSearch}
              />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={{ flexGrow: 1, width: '100%' }}>
              <View style={{ minWidth: 780, width: '100%', flex: 1 }}>
                <View style={styles.tHead}>
                  <Text style={[styles.tHeadCell, { width: 145 }]}>Date</Text>
                  <Text style={[styles.tHeadCell, { width: 120 }]}>Type</Text>
                  <Text style={[styles.tHeadCell, { flex: 2 }]}>Description</Text>
                  <Text style={[styles.tHeadCell, { width: 110, textAlign: 'right' }]}>Points</Text>
                  <Text style={[styles.tHeadCell, { width: 110, textAlign: 'right' }]}>Amount</Text>
                </View>
                {filteredTx.length === 0 ? (
                  <Text style={styles.emptyText}>No transactions found</Text>
                ) : (
                  filteredTx.slice(0, 50).map((tx: any, idx: number) => (
                    <View key={idx} style={styles.tRow}>
                      <Text style={[styles.tCell, { width: 145 }]}>{tx.date}</Text>
                      <View style={{ width: 120 }}>
                        <View
                          style={[
                            styles.typePill,
                            { backgroundColor: tx.isDebit ? BRAND.red : BRAND.green },
                          ]}
                        >
                          <Text style={styles.typePillText}>{tx.type}</Text>
                        </View>
                      </View>
                      <Text style={[styles.tCell, { flex: 2, paddingRight: 10 }]}>
                        {tx.description}
                      </Text>
                      <Text
                        style={[
                          styles.tCell,
                          {
                            width: 110,
                            textAlign: 'right',
                            fontWeight: '800',
                            color: tx.isDebit ? BRAND.redDark : BRAND.greenDark,
                          },
                        ]}
                      >
                        {tx.isDebit ? '-' : '+'}
                        {formatInr(tx.points)}
                      </Text>
                      <Text style={[styles.tCell, { width: 110, textAlign: 'right', fontWeight: '700', color: BRAND.navy }]}>
                        {formatInr(tx.amount)}
                      </Text>
                    </View>
                  ))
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
  filterActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  searchBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: BRAND.pink, height: 38, paddingHorizontal: 16, borderRadius: 8 },
  searchBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  resetBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: BRAND.softPinkBg, height: 38, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: BRAND.pink },
  resetBtnText: { color: BRAND.pink, fontSize: 12.5, fontWeight: '700' },
  loadingBox: { paddingVertical: 56, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, fontWeight: '600', color: BRAND.muted },
  infoBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: BRAND.blueTint, borderRadius: 10, padding: 14, borderWidth: 1, borderColor: '#DBEAFE' },
  infoBannerText: { fontSize: 12.5, fontWeight: '600', color: BRAND.indigo },
  identityStrip: { backgroundColor: BRAND.blueTint, borderRadius: 12, padding: 14, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: '#DBEAFE' },
  custName: { fontSize: 16, fontWeight: '800', color: BRAND.navy },
  custMeta: { fontSize: 12, color: BRAND.indigo, fontWeight: '600', marginTop: 2 },
  periodText: { fontSize: 12, fontWeight: '700', color: BRAND.indigo },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  kpiCard: { borderRadius: 14, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  kpiIconWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  kpiValue: { fontSize: 19, fontWeight: '800', color: '#FFFFFF' },
  kpiLabel: { fontSize: 11.5, fontWeight: '600', color: 'rgba(255,255,255,0.92)', marginTop: 2 },
  sectionCard: { backgroundColor: BRAND.surface, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: BRAND.border },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: BRAND.navy },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 8, marginBottom: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 12, fontWeight: '600', color: BRAND.navy },
  xTick: { fontSize: 10, color: BRAND.muted, fontWeight: '600' },
  barRow: { flexDirection: 'row', alignItems: 'flex-end', height: 155, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: BRAND.border, gap: 14 },
  barGroup: { alignItems: 'center', minWidth: 40 },
  barPair: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 130 },
  bar: { width: 10, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  miniGrid: { gap: 10, marginTop: 12, marginBottom: 12 },
  miniCard: { flex: 1, backgroundColor: BRAND.slateBg, borderRadius: 10, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: BRAND.border },
  miniLbl: { fontSize: 12, fontWeight: '700' },
  miniVal: { fontSize: 18, fontWeight: '800', color: BRAND.navy, marginTop: 2 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 },
  toolbarRight: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  exportRow: { flexDirection: 'row', gap: 6 },
  exportBtn: { backgroundColor: BRAND.navy, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  exportBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },
  tableSearchInput: { height: 32, minWidth: 180, borderWidth: 1, borderColor: BRAND.border, borderRadius: 8, paddingHorizontal: 10, fontSize: 12, color: BRAND.navyDark, backgroundColor: BRAND.slateBg },
  tHead: { flexDirection: 'row', backgroundColor: BRAND.softPinkBg, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 8, borderBottomWidth: 1, borderBottomColor: BRAND.border },
  tHeadCell: { fontSize: 11.5, fontWeight: '800', color: BRAND.navy },
  tRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: BRAND.border },
  tCell: { fontSize: 12, color: BRAND.navyDark },
  emptyText: { textAlign: 'center', paddingVertical: 22, fontSize: 12.5, color: BRAND.muted, fontWeight: '600' },
  tabsRow: { flexDirection: 'row', gap: 6 },
  txTabBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: BRAND.border, backgroundColor: BRAND.surface },
  txTabBtnActive: { backgroundColor: BRAND.pink, borderColor: BRAND.pink },
  txTabText: { fontSize: 12, fontWeight: '700', color: BRAND.navy },
  txTabTextActive: { color: '#FFFFFF' },
  typePill: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  typePillText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
});
