import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import Svg, { Path, Circle, Line as SvgLine, G } from 'react-native-svg';
import {
  Search,
  RotateCcw,
  IndianRupee,
  CheckCircle2,
  XCircle,
  Calendar,
  ShoppingCart,
  TrendingUp,
  Trophy,
  Clock,
  Hourglass,
  AlertCircle,
  Info,
} from 'lucide-react-native';
import { ApiService } from '../../services/api';
import { DatePickerInput } from '../../components/common/DatePickerInput';

const BRAND = {
  pink: '#FF3B98',
  softPinkBg: '#FFF1F7',
  indigo: '#6366F1',
  navy: '#071B52',
  navyDark: '#0F172A',
  green: '#10B981',
  amber: '#F59E0B',
  red: '#EF4444',
  surface: '#FFFFFF',
  slateBg: '#F8FAFC',
  blueTint: '#EFF6FF',
  border: '#E2E8F0',
  muted: '#64748B',
};

const formatTodayDmy = () => {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
};

const DEFAULT_START = `01-${String(new Date().getMonth() + 1).padStart(2, '0')}-${new Date().getFullYear()}`;
const DEFAULT_END = formatTodayDmy();

const formatInr = (val: number) =>
  `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const PointPurchaseReportPage: React.FC = () => {
  const { width } = useWindowDimensions();
  const isWide = width >= 960;

  const [country, setCountry] = useState('All Countries');
  const [stateFilter, setStateFilter] = useState('All States');
  const [city, setCity] = useState('All Cities');
  const [startDate, setStartDate] = useState(DEFAULT_START);
  const [endDate, setEndDate] = useState(DEFAULT_END);

  const [applied, setApplied] = useState({
    country: 'All Countries',
    state: 'All States',
    city: 'All Cities',
    startDate: DEFAULT_START,
    endDate: DEFAULT_END,
  });

  const [loading, setLoading] = useState(true);
  const [rangeLabel, setRangeLabel] = useState(`${DEFAULT_START} to ${DEFAULT_END}`);
  const [startMonthLabel, setStartMonthLabel] = useState(
    new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
  );
  const [todayLabel, setTodayLabel] = useState(
    new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
  );

  const [kpis, setKpis] = useState({
    totalRevenueInr: 0,
    totalPointsSold: 0,
    successfulPurchases: 0,
    failedPurchases: 0,
    failedInr: 0,
    failedPts: 0,
    pendingPurchases: 0,
    pendingInr: 0,
    pendingPts: 0,
  });

  const [today, setToday] = useState({
    revenue: 0,
    pointsSold: 0,
    transactions: 0,
    yesterdayTransactions: 0,
    aov: 0,
  });

  const [monthlyTrend, setMonthlyTrend] = useState<
    { label: string; revenue: number; points: number; transactions: number }[]
  >([]);
  const [dailyTrend, setDailyTrend] = useState<
    { label: string; revenue: number; transactions: number }[]
  >([]);
  const [hourlyPattern, setHourlyPattern] = useState<
    { label: string; transactions: number; revenue: number }[]
  >([]);
  const [paymentMethods, setPaymentMethods] = useState<
    { method: string; count: number; amount: number }[]
  >([]);
  const [topCustomers, setTopCustomers] = useState<any[]>([]);
  const [recentPurchases, setRecentPurchases] = useState<any[]>([]);

  const [activeMonthIdx, setActiveMonthIdx] = useState<number | null>(null);
  const [activeDailyIdx, setActiveDailyIdx] = useState<number | null>(null);

  const loadData = useCallback(async (f: typeof applied) => {
    setLoading(true);
    try {
      const res = await ApiService.getPointsPurchaseReport(f);
      const d = res?.data || res || {};
      if (d.rangeLabel) setRangeLabel(d.rangeLabel);
      if (d.startMonthLabel) setStartMonthLabel(d.startMonthLabel);
      if (d.todayLabel) setTodayLabel(d.todayLabel);
      if (d.kpis) setKpis((prev) => ({ ...prev, ...d.kpis }));
      if (d.today) setToday((prev) => ({ ...prev, ...d.today }));
      if (Array.isArray(d.monthlyTrend)) setMonthlyTrend(d.monthlyTrend);
      if (Array.isArray(d.dailyTrend)) setDailyTrend(d.dailyTrend);
      if (Array.isArray(d.hourlyPattern)) setHourlyPattern(d.hourlyPattern);
      if (Array.isArray(d.paymentMethods)) setPaymentMethods(d.paymentMethods);
      if (Array.isArray(d.topCustomers)) setTopCustomers(d.topCustomers);
      if (Array.isArray(d.recentPurchases)) setRecentPurchases(d.recentPurchases);
    } catch {
      // Keep clean default state
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(applied);
  }, [applied, loadData]);

  const handleSearch = () => {
    setApplied({ country, state: stateFilter, city, startDate, endDate });
  };

  const handleReset = () => {
    setCountry('All Countries');
    setStateFilter('All States');
    setCity('All Cities');
    setStartDate(DEFAULT_START);
    setEndDate(DEFAULT_END);
    setApplied({
      country: 'All Countries',
      state: 'All States',
      city: 'All Cities',
      startDate: DEFAULT_START,
      endDate: DEFAULT_END,
    });
  };

  const totalTx = kpis.successfulPurchases + kpis.failedPurchases + kpis.pendingPurchases;
  const successRate = totalTx > 0 ? ((kpis.successfulPurchases / totalTx) * 100).toFixed(1) : '0.0';
  const pendingPct = totalTx > 0 ? ((kpis.pendingPurchases / totalTx) * 100).toFixed(1) : '0.0';
  const avgSuccessInr =
    kpis.successfulPurchases > 0 ? kpis.totalRevenueInr / kpis.successfulPurchases : 0;

  const todayComparisonText = useMemo(() => {
    if (today.yesterdayTransactions === 0 && today.transactions === 0) {
      return 'No data for comparison';
    }
    if (today.yesterdayTransactions === 0) {
      return `+${today.transactions} vs yesterday`;
    }
    const diffPct = (
      ((today.transactions - today.yesterdayTransactions) / today.yesterdayTransactions) *
      100
    ).toFixed(1);
    return `${Number(diffPct) >= 0 ? '+' : ''}${diffPct}% vs yesterday`;
  }, [today]);

  const renderLineChart = (
    seriesList: { name: string; color: string; values: number[] }[],
    labels: string[],
    activeIdx: number | null,
    onSelectIdx: (i: number) => void,
    tooltipFormatter: (idx: number) => string[],
  ) => {
    const chartW = Math.max(320, labels.length * (labels.length > 16 ? 26 : 52));
    const chartH = 165;
    const padL = 16;
    const padR = 16;
    const padT = 16;
    const padB = 24;
    const innerW = chartW - padL - padR;
    const innerH = chartH - padT - padB;
    const maxVal = Math.max(1, ...seriesList.flatMap((s) => s.values));

    const getX = (i: number) =>
      labels.length <= 1 ? padL + innerW / 2 : padL + (i / (labels.length - 1)) * innerW;
    const getY = (v: number) => padT + innerH - (v / maxVal) * innerH;

    return (
      <View>
        {activeIdx !== null && labels[activeIdx] ? (
          <View style={styles.navyTooltip}>
            <Text style={styles.navyTooltipTitle}>{labels[activeIdx]}</Text>
            {tooltipFormatter(activeIdx).map((line, i) => (
              <View key={i} style={styles.tooltipLineRow}>
                <View
                  style={[
                    styles.tooltipDot,
                    { backgroundColor: seriesList[i]?.color || BRAND.pink },
                  ]}
                />
                <Text style={styles.navyTooltipText}>{line}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View>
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
              {seriesList.map((s) => {
                if (labels.length === 0) return null;
                const dPath = s.values
                  .map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(v)}`)
                  .join(' ');
                return (
                  <G key={s.name}>
                    <Path d={dPath} fill="none" stroke={s.color} strokeWidth={2.5} />
                    {s.values.map((v, i) => (
                      <Circle
                        key={i}
                        cx={getX(i)}
                        cy={getY(v)}
                        r={activeIdx === i ? 5 : 3}
                        fill={s.color}
                        stroke="#FFFFFF"
                        strokeWidth={1.5}
                      />
                    ))}
                  </G>
                );
              })}
            </Svg>
            <View style={{ flexDirection: 'row', width: chartW, paddingHorizontal: padL - 8 }}>
              {labels.map((lbl, i) => (
                <TouchableOpacity
                  key={i}
                  style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}
                  onPress={() => onSelectIdx(i)}
                >
                  <Text style={styles.xAxisTick}>{lbl}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </ScrollView>
      </View>
    );
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View>
        <Text style={styles.pageEyebrow}>POINT PURCHASE REPORT</Text>
        <Text style={styles.pageTitle}>Point Purchase Report</Text>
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

        <View style={styles.infoLineRow}>
          <Info size={13} color={BRAND.indigo} />
          <Text style={styles.infoLineText}>Showing data from {rangeLabel}</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={BRAND.pink} />
          <Text style={styles.loadingText}>Loading Point Purchase Report...</Text>
        </View>
      ) : (
        <>
          {/* Top 3 KPI Cards */}
          <View style={styles.kpiRow}>
            <LinearGradient
              colors={[BRAND.amber, '#FBBF24']}
              style={[styles.kpiCard, { width: isWide ? '32.4%' : '100%' }]}
            >
              <View style={styles.kpiIconWrap}>
                <IndianRupee size={20} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.kpiValue}>{formatInr(kpis.totalRevenueInr)}</Text>
                <Text style={styles.kpiLabel}>Total Revenue (INR)</Text>
                <View style={styles.kpiPill}>
                  <Text style={styles.kpiPillText}>
                    {kpis.totalPointsSold.toLocaleString()} points  •  {successRate}% success
                  </Text>
                </View>
              </View>
            </LinearGradient>

            <LinearGradient
              colors={[BRAND.green, '#34D399']}
              style={[styles.kpiCard, { width: isWide ? '32.4%' : '100%' }]}
            >
              <View style={styles.kpiIconWrap}>
                <CheckCircle2 size={20} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.kpiValue}>{kpis.successfulPurchases}</Text>
                <Text style={styles.kpiLabel}>Successful Purchase</Text>
                <View style={styles.kpiPill}>
                  <Text style={styles.kpiPillText}>{formatInr(avgSuccessInr)} avg</Text>
                </View>
              </View>
            </LinearGradient>

            <LinearGradient
              colors={[BRAND.red, '#F87171']}
              style={[styles.kpiCard, { width: isWide ? '32.4%' : '100%' }]}
            >
              <View style={styles.kpiIconWrap}>
                <XCircle size={20} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.kpiValue}>{kpis.failedPurchases}</Text>
                <Text style={styles.kpiLabel}>Failed Purchase</Text>
                <View style={styles.kpiPill}>
                  <Text style={styles.kpiPillText}>
                    {formatInr(kpis.failedInr)} | {kpis.failedPts.toLocaleString()} points
                  </Text>
                </View>
              </View>
            </LinearGradient>
          </View>

          {/* Today's Performance */}
          <View style={styles.sectionCard}>
            <View style={styles.titleWithIcon}>
              <Calendar size={17} color={BRAND.pink} />
              <Text style={styles.sectionTitle}>Today&apos;s Performance ({todayLabel})</Text>
            </View>
            <View style={[styles.todayGrid, isWide && { flexDirection: 'row' }]}>
              <View style={styles.todayItem}>
                <View style={[styles.todayIcon, { backgroundColor: '#EFF6FF' }]}>
                  <IndianRupee size={18} color={BRAND.indigo} />
                </View>
                <View>
                  <Text style={styles.todayVal}>{formatInr(today.revenue)}</Text>
                  <Text style={styles.todayLabel}>Today&apos;s Revenue</Text>
                  <Text style={styles.todaySub}>
                    {today.pointsSold.toLocaleString()} Points Sold
                  </Text>
                </View>
              </View>

              <View style={styles.todayItem}>
                <View style={[styles.todayIcon, { backgroundColor: '#ECFDF5' }]}>
                  <ShoppingCart size={18} color={BRAND.green} />
                </View>
                <View>
                  <Text style={styles.todayVal}>{today.transactions}</Text>
                  <Text style={styles.todayLabel}>Transaction Today</Text>
                  <Text style={styles.todaySub}>{todayComparisonText}</Text>
                </View>
              </View>

              <View style={styles.todayItem}>
                <View style={[styles.todayIcon, { backgroundColor: BRAND.softPinkBg }]}>
                  <TrendingUp size={18} color={BRAND.pink} />
                </View>
                <View>
                  <Text style={styles.todayVal}>{formatInr(today.aov)}</Text>
                  <Text style={styles.todayLabel}>Average Order Value</Text>
                  <Text style={styles.todaySub}>Per Transaction Average</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Monthly Trend + Purchase Status Distribution */}
          <View style={[styles.twoCol, isWide && styles.twoColWide]}>
            <View style={[styles.sectionCard, isWide && { flex: 1.5 }]}>
              <Text style={styles.sectionTitle}>Monthly Points Purchase Trend ({new Date().getFullYear()})</Text>
              <View style={styles.dataSourceStrip}>
                <Text style={styles.dataSourceText}>
                  Data Source: Successful purchases ({rangeLabel})
                </Text>
              </View>
              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: BRAND.amber }]} />
                  <Text style={styles.legendText}>Revenue (INR)</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: BRAND.indigo }]} />
                  <Text style={styles.legendText}>Points Purchased</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: BRAND.green }]} />
                  <Text style={styles.legendText}>Transactions</Text>
                </View>
              </View>
              {renderLineChart(
                [
                  { name: 'Revenue', color: BRAND.amber, values: monthlyTrend.map((m) => m.revenue) },
                  { name: 'Points', color: BRAND.indigo, values: monthlyTrend.map((m) => m.points) },
                  { name: 'Transactions', color: BRAND.green, values: monthlyTrend.map((m) => m.transactions) },
                ],
                monthlyTrend.map((m) => m.label),
                activeMonthIdx,
                (i) => setActiveMonthIdx(activeMonthIdx === i ? null : i),
                (i) => [
                  `Revenue (INR): ${formatInr(monthlyTrend[i]?.revenue || 0)}`,
                  `Points Purchased: ${(monthlyTrend[i]?.points || 0).toLocaleString()} points`,
                  `Transactions: ${monthlyTrend[i]?.transactions || 0} transactions`,
                ],
              )}
            </View>

            <View style={[styles.sectionCard, isWide && { flex: 1 }]}>
              <Text style={styles.sectionTitle}>Purchase Status Distribution</Text>
              <View style={styles.dataSourceStrip}>
                <Text style={styles.dataSourceText}>Data Source: Selected date range</Text>
              </View>
              {totalTx === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>No transactions in selected date range</Text>
                </View>
              ) : (
                <View style={{ gap: 12, paddingVertical: 8 }}>
                  {[
                    { label: 'Successful', count: kpis.successfulPurchases, color: BRAND.green },
                    { label: 'Failed', count: kpis.failedPurchases, color: BRAND.red },
                    { label: 'Pending', count: kpis.pendingPurchases, color: BRAND.amber },
                  ].map((s) => {
                    const pct = Math.round((s.count / totalTx) * 100);
                    return (
                      <View key={s.label} style={{ gap: 6 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text style={{ fontSize: 12.5, fontWeight: '700', color: BRAND.navy }}>
                            {s.label}
                          </Text>
                          <Text style={{ fontSize: 12.5, fontWeight: '800', color: s.color }}>
                            {s.count} ({pct}%)
                          </Text>
                        </View>
                        <View style={styles.track}>
                          <View style={[styles.fill, { width: `${pct}%`, backgroundColor: s.color }]} />
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </View>

          {/* Daily Points Purchase & Hourly Purchase Pattern */}
          <View style={[styles.twoCol, isWide && styles.twoColWide]}>
            <View style={[styles.sectionCard, isWide && { flex: 1 }]}>
              <Text style={styles.sectionTitle}>Daily Points Purchase ({startMonthLabel})</Text>
              <View style={styles.dataSourceStrip}>
                <Text style={styles.dataSourceText}>
                  Data Source: Successful purchases for {startMonthLabel}
                </Text>
              </View>
              {renderLineChart(
                [
                  { name: 'Revenue', color: BRAND.indigo, values: dailyTrend.map((d) => d.revenue) },
                  { name: 'Transactions', color: BRAND.green, values: dailyTrend.map((d) => d.transactions) },
                ],
                dailyTrend.map((d) => d.label),
                activeDailyIdx,
                (i) => setActiveDailyIdx(activeDailyIdx === i ? null : i),
                (i) => [
                  `Revenue (INR): ${formatInr(dailyTrend[i]?.revenue || 0)}`,
                  `Transactions: ${dailyTrend[i]?.transactions || 0} transactions`,
                ],
              )}
            </View>

            <View style={[styles.sectionCard, isWide && { flex: 1 }]}>
              <Text style={styles.sectionTitle}>Hourly Purchase Pattern (Today)</Text>
              <View style={styles.dataSourceStrip}>
                <Text style={styles.dataSourceText}>
                  Data Source: Today&apos;s successful purchases ({todayLabel})
                </Text>
              </View>
              {renderLineChart(
                [
                  { name: 'Transactions', color: BRAND.pink, values: hourlyPattern.map((h) => h.transactions) },
                  { name: 'Revenue', color: BRAND.green, values: hourlyPattern.map((h) => h.revenue) },
                ],
                hourlyPattern.map((h) => h.label),
                null,
                () => {},
                () => [],
              )}
            </View>
          </View>

          {/* Top Customer by Points Purchase + Recent Points Purchases */}
          <View style={[styles.twoCol, isWide && styles.twoColWide]}>
            <View style={[styles.sectionCard, isWide && { flex: 1.5 }]}>
              <View style={styles.titleWithIcon}>
                <Trophy size={18} color={BRAND.pink} />
                <Text style={styles.sectionTitle}>Top Customer by Points Purchase</Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={{ flexGrow: 1, width: '100%' }} style={{ marginTop: 10 }}>
                <View style={{ minWidth: 680, width: '100%', flex: 1 }}>
                  <View style={styles.tHead}>
                    <Text style={[styles.tHeadCell, { width: 54 }]}>Rank</Text>
                    <Text style={[styles.tHeadCell, { flex: 1.3 }]}>Customer Name</Text>
                    <Text style={[styles.tHeadCell, { flex: 1 }]}>Code</Text>
                    <Text style={[styles.tHeadCell, { flex: 1 }]}>Mobile</Text>
                    <Text style={[styles.tHeadCell, { flex: 0.8, textAlign: 'center' }]}>Purchases</Text>
                    <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'right' }]}>Total Points</Text>
                    <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'right' }]}>Total INR</Text>
                    <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'right' }]}>Average</Text>
                  </View>
                  {topCustomers.length === 0 ? (
                    <View style={styles.emptyBox}>
                      <Text style={styles.emptyText}>
                        No points purchase data available for selected period
                      </Text>
                    </View>
                  ) : (
                    topCustomers.map((c, idx) => (
                      <View key={idx} style={styles.tRow}>
                        <Text style={[styles.tCell, { width: 54, fontWeight: '800', color: BRAND.pink }]}>
                          #{c.rank}
                        </Text>
                        <Text style={[styles.tCell, { flex: 1.3, fontWeight: '700' }]}>
                          {c.customerName}
                        </Text>
                        <Text style={[styles.tCell, { flex: 1 }]}>{c.code}</Text>
                        <Text style={[styles.tCell, { flex: 1 }]}>{c.mobile}</Text>
                        <Text style={[styles.tCell, { flex: 0.8, textAlign: 'center' }]}>
                          {c.purchases}
                        </Text>
                        <Text style={[styles.tCell, { flex: 1, textAlign: 'right', fontWeight: '700' }]}>
                          {Number(c.totalPoints || 0).toLocaleString()}
                        </Text>
                        <Text style={[styles.tCell, { flex: 1, textAlign: 'right', fontWeight: '700' }]}>
                          {formatInr(c.totalInr)}
                        </Text>
                        <Text style={[styles.tCell, { flex: 1, textAlign: 'right' }]}>
                          {formatInr(c.average)}
                        </Text>
                      </View>
                    ))
                  )}
                </View>
              </ScrollView>
            </View>

            <View style={[styles.sectionCard, isWide && { flex: 1 }]}>
              <View style={styles.titleWithIcon}>
                <Clock size={17} color={BRAND.navy} />
                <Text style={styles.sectionTitle}>Recent Points Purchases</Text>
              </View>
              <View style={styles.navyHeader}>
                <Text style={[styles.navyHeaderCell, { flex: 1.4 }]}>Customer</Text>
                <Text style={[styles.navyHeaderCell, { flex: 1, textAlign: 'right' }]}>Amount</Text>
                <Text style={[styles.navyHeaderCell, { flex: 0.9, textAlign: 'center' }]}>Status</Text>
                <Text style={[styles.navyHeaderCell, { width: 48, textAlign: 'right' }]}>Time</Text>
              </View>
              {recentPurchases.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>No recent purchases</Text>
                </View>
              ) : (
                recentPurchases.slice(0, 10).map((item, idx) => {
                  const st = item.status.toUpperCase();
                  const isPending = st === 'PENDING';
                  const isFailed = st === 'FAILED' || st === 'REJECTED';
                  return (
                    <View key={item.id || idx} style={styles.recentRow}>
                      <View style={{ flex: 1.4 }}>
                        <Text style={styles.recentName} numberOfLines={1}>
                          {item.customerName}
                        </Text>
                        <Text style={styles.recentSub} numberOfLines={1}>
                          {item.code}
                          {item.mobile ? ` | ${item.mobile}` : ''}
                        </Text>
                      </View>
                      <View style={{ flex: 1, alignItems: 'flex-end' }}>
                        <Text style={styles.recentAmt}>{formatInr(item.amountInr)}</Text>
                        <Text style={styles.recentSub}>
                          {Number(item.points || 0).toLocaleString()} pts
                        </Text>
                      </View>
                      <View style={{ flex: 0.9, alignItems: 'center' }}>
                        <View
                          style={[
                            styles.statusPill,
                            {
                              backgroundColor: isFailed
                                ? '#FEE2E2'
                                : isPending
                                ? '#FEF3C7'
                                : '#DCFCE7',
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusPillText,
                              {
                                color: isFailed
                                  ? BRAND.red
                                  : isPending
                                  ? '#B45309'
                                  : BRAND.green,
                              },
                            ]}
                          >
                            {item.status}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.recentTime}>{item.time}</Text>
                    </View>
                  );
                })
              )}
            </View>
          </View>

          {/* Payment Method Distribution & Pending/Failed Summary */}
          <View style={[styles.twoCol, isWide && styles.twoColWide]}>
            <View style={[styles.sectionCard, isWide && { flex: 1 }]}>
              <Text style={styles.sectionTitle}>Payment Method Distribution</Text>
              <View style={styles.dataSourceStrip}>
                <Text style={styles.dataSourceText}>
                  Data Source: Successful purchases in selected period
                </Text>
              </View>
              {paymentMethods.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>No successful payment method data in range</Text>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  {paymentMethods.map((pm) => (
                    <View key={pm.method} style={styles.pmRow}>
                      <Text style={styles.pmLabel}>{pm.method}</Text>
                      <Text style={styles.pmMeta}>
                        {pm.count} txns • {formatInr(pm.amount)}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>

            <View style={[styles.sectionCard, isWide && { flex: 1 }]}>
              <Text style={styles.sectionTitle}>Pending &amp; Failed Transactions Summary</Text>
              <View style={styles.pfGrid}>
                <View style={styles.pfCol}>
                  <Hourglass size={22} color={BRAND.amber} />
                  <View>
                    <Text style={styles.pfCount}>{kpis.pendingPurchases}</Text>
                    <Text style={styles.pfLabel}>Pending Transactions</Text>
                    <Text style={styles.pfSub}>
                      {formatInr(kpis.pendingInr)} | {kpis.pendingPts.toLocaleString()} points
                    </Text>
                  </View>
                </View>
                <View style={styles.pfCol}>
                  <AlertCircle size={22} color={BRAND.red} />
                  <View>
                    <Text style={styles.pfCount}>{kpis.failedPurchases}</Text>
                    <Text style={styles.pfLabel}>Failed Transactions</Text>
                    <Text style={styles.pfSub}>
                      {formatInr(kpis.failedInr)} | {kpis.failedPts.toLocaleString()} points
                    </Text>
                  </View>
                </View>
              </View>
              <View style={styles.pfBarTrack}>
                <View
                  style={[
                    styles.pfBarFill,
                    {
                      width: `${Math.min(100, Number(pendingPct))}%`,
                      backgroundColor: BRAND.amber,
                    },
                  ]}
                >
                  <Text style={styles.pfBarText}>Pending: {pendingPct}%</Text>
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
  infoLineRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  infoLineText: { fontSize: 11.5, fontWeight: '600', color: BRAND.muted },
  loadingBox: { paddingVertical: 64, alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 13, fontWeight: '600', color: BRAND.muted },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  kpiCard: { borderRadius: 15, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  kpiIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  kpiLabel: { fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.9)', marginTop: 2 },
  kpiPill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  kpiPillText: { fontSize: 10.5, fontWeight: '700', color: '#FFFFFF' },
  sectionCard: {
    backgroundColor: BRAND.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: BRAND.border,
  },
  titleWithIcon: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: BRAND.navy },
  todayGrid: { gap: 14, marginTop: 12, justifyContent: 'space-between' },
  todayItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  todayIcon: { width: 42, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  todayVal: { fontSize: 18, fontWeight: '800', color: BRAND.navy },
  todayLabel: { fontSize: 12, fontWeight: '700', color: BRAND.navyDark },
  todaySub: { fontSize: 11, color: BRAND.muted },
  twoCol: { gap: 14 },
  twoColWide: { flexDirection: 'row' },
  dataSourceStrip: {
    backgroundColor: BRAND.blueTint,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 8,
    marginBottom: 12,
  },
  dataSourceText: { fontSize: 11.5, fontWeight: '600', color: BRAND.indigo },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginBottom: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 12, fontWeight: '600', color: BRAND.muted },
  navyTooltip: {
    backgroundColor: BRAND.navy,
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
    alignSelf: 'flex-start',
  },
  navyTooltipTitle: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', marginBottom: 4 },
  tooltipLineRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  tooltipDot: { width: 8, height: 8, borderRadius: 4 },
  navyTooltipText: { color: '#E2E8F0', fontSize: 11.5, fontWeight: '600' },
  xAxisTick: { fontSize: 10, color: BRAND.muted, fontWeight: '600' },
  emptyBox: { paddingVertical: 30, alignItems: 'center' },
  emptyText: { fontSize: 12.5, color: BRAND.muted, fontWeight: '600' },
  track: { height: 8, borderRadius: 4, backgroundColor: BRAND.slateBg, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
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
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: BRAND.border,
  },
  tCell: { fontSize: 12, color: BRAND.navyDark },
  navyHeader: {
    flexDirection: 'row',
    backgroundColor: BRAND.navy,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 8,
    marginTop: 10,
  },
  navyHeaderCell: { fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: BRAND.border,
    gap: 6,
  },
  recentName: { fontSize: 12.5, fontWeight: '700', color: BRAND.navyDark },
  recentSub: { fontSize: 10.5, color: BRAND.muted },
  recentAmt: { fontSize: 12.5, fontWeight: '800', color: BRAND.green },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  statusPillText: { fontSize: 10.5, fontWeight: '700' },
  recentTime: { width: 48, textAlign: 'right', fontSize: 11, color: BRAND.muted, fontWeight: '600' },
  pmRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: BRAND.border,
  },
  pmLabel: { fontSize: 13, fontWeight: '700', color: BRAND.navy },
  pmMeta: { fontSize: 12.5, fontWeight: '600', color: BRAND.muted },
  pfGrid: { flexDirection: 'row', gap: 16, marginTop: 14, marginBottom: 16, flexWrap: 'wrap' },
  pfCol: { flex: 1, minWidth: 180, flexDirection: 'row', alignItems: 'center', gap: 12 },
  pfCount: { fontSize: 22, fontWeight: '800', color: BRAND.navy },
  pfLabel: { fontSize: 12, fontWeight: '700', color: BRAND.muted },
  pfSub: { fontSize: 11, color: BRAND.muted, marginTop: 2 },
  pfBarTrack: {
    height: 24,
    borderRadius: 6,
    backgroundColor: BRAND.slateBg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: BRAND.border,
  },
  pfBarFill: {
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  pfBarText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
});
