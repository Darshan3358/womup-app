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
  CreditCard,
  Share2,
  Layers,
  Store,
  UserCheck,
  Wallet,
  ShoppingCart,
  Tag,
  TrendingUp,
  Trophy,
  Info,
} from 'lucide-react-native';
import { ApiService } from '../../services/api';
import { DatePickerInput } from '../../components/common/DatePickerInput';

const BRAND = {
  pink: '#FF3B98',
  pinkLight: '#F472B6',
  softPinkBg: '#FFF1F7',
  indigo: '#4F46E5',
  indigoLight: '#6366F1',
  violet: '#7C3AED',
  navy: '#071B52',
  navyDark: '#0F172A',
  green: '#10B981',
  greenDark: '#059669',
  amber: '#F59E0B',
  red: '#EF4444',
  sky: '#0284C7',
  teal: '#0D9488',
  surface: '#FFFFFF',
  slateBg: '#F8FAFC',
  border: '#E2E8F0',
  muted: '#64748B',
};

const formatTodayDmy = () => {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}-${mm}-${d.getFullYear()}`;
};

const DEFAULT_START = `01-04-${new Date().getFullYear()}`;
const DEFAULT_END = formatTodayDmy();

const formatInr = (val: number) =>
  `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const FinancialReportPage: React.FC = () => {
  const { width } = useWindowDimensions();
  const isWide = width >= 960;

  // Draft filter inputs
  const [country, setCountry] = useState('All Countries');
  const [stateFilter, setStateFilter] = useState('All States');
  const [city, setCity] = useState('All Cities');
  const [vendorQuery, setVendorQuery] = useState('');
  const [startDate, setStartDate] = useState(DEFAULT_START);
  const [endDate, setEndDate] = useState(DEFAULT_END);

  // Applied filter (single source of truth for all sections)
  const [appliedFilter, setAppliedFilter] = useState({
    country: 'All Countries',
    state: 'All States',
    city: 'All Cities',
    vendorQuery: '',
    startDate: DEFAULT_START,
    endDate: DEFAULT_END,
  });

  const [loading, setLoading] = useState(true);
  const [rangeLabel, setRangeLabel] = useState(`${DEFAULT_START} – ${DEFAULT_END}`);
  const [startMonthLabel, setStartMonthLabel] = useState('April 2026');

  const [metrics, setMetrics] = useState({
    pointsPurchaseInr: 0,
    pointsPurchasePts: 0,
    successfulPurchases: 0,
    failedPurchases: 0,
    failedInr: 0,
    failedPts: 0,
    monthlyCredits: 0,
    customerReferralPoints: 0,
    agentReferralPoints: 0,
    totalAllocatedPoints: 0,
    vendorOutstanding: 0,
    vendorOutstandingToken: 0,
    vendorOutstandingDiscount: 0,
    vendorCollections: 0,
    totalCollection: 0,
    totalShoppingAmount: 0,
    pointsUsed: 0,
    grossProfit: 0,
  });

  const [statusDist, setStatusDist] = useState({ successful: 0, failed: 0, pending: 0 });
  const [pointsPurchaseMonthly, setPointsPurchaseMonthly] = useState<
    { label: string; inr: number; points: number }[]
  >([]);
  const [topCustomers, setTopCustomers] = useState<any[]>([]);
  const [revenueMonthly, setRevenueMonthly] = useState<
    { label: string; shoppingAmount: number; vendorCollections: number; pointsUsed: number }[]
  >([]);
  const [dailyGrossProfit, setDailyGrossProfit] = useState<{ label: string; amount: number }[]>([]);
  const [dailyVendorCollections, setDailyVendorCollections] = useState<
    { label: string; amount: number }[]
  >([]);
  const [monthlyProfitVsCollections, setMonthlyProfitVsCollections] = useState<
    { label: string; grossProfit: number; vendorCollections: number }[]
  >([]);

  // Interactive tooltip selection indices
  const [activePpIdx, setActivePpIdx] = useState<number | null>(null);
  const [activeRevIdx, setActiveRevIdx] = useState<number | null>(null);
  const [activeProfitIdx, setActiveProfitIdx] = useState<number | null>(null);

  const loadReport = useCallback(async (filters: typeof appliedFilter) => {
    setLoading(true);
    try {
      const res = await ApiService.getFinancialReport(filters);
      const d = res?.data || res || {};
      if (d.rangeLabel) setRangeLabel(d.rangeLabel);
      if (d.startMonthLabel) setStartMonthLabel(d.startMonthLabel);
      if (d.metrics) setMetrics((prev) => ({ ...prev, ...d.metrics }));
      if (d.statusDistribution) setStatusDist(d.statusDistribution);
      if (Array.isArray(d.pointsPurchaseMonthly)) setPointsPurchaseMonthly(d.pointsPurchaseMonthly);
      if (Array.isArray(d.topCustomers)) setTopCustomers(d.topCustomers);
      if (Array.isArray(d.revenueMonthly)) setRevenueMonthly(d.revenueMonthly);
      if (Array.isArray(d.dailyGrossProfit)) setDailyGrossProfit(d.dailyGrossProfit);
      if (Array.isArray(d.dailyVendorCollections))
        setDailyVendorCollections(d.dailyVendorCollections);
      if (Array.isArray(d.monthlyProfitVsCollections))
        setMonthlyProfitVsCollections(d.monthlyProfitVsCollections);
    } catch {
      // Keep clean zero state when backend is unreachable
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport(appliedFilter);
  }, [appliedFilter, loadReport]);

  const handleSearch = () => {
    setAppliedFilter({
      country,
      state: stateFilter,
      city,
      vendorQuery,
      startDate,
      endDate,
    });
  };

  const handleReset = () => {
    setCountry('All Countries');
    setStateFilter('All States');
    setCity('All Cities');
    setVendorQuery('');
    setStartDate(DEFAULT_START);
    setEndDate(DEFAULT_END);
    setAppliedFilter({
      country: 'All Countries',
      state: 'All States',
      city: 'All Cities',
      vendorQuery: '',
      startDate: DEFAULT_START,
      endDate: DEFAULT_END,
    });
  };

  const scopeSuffix = useMemo(() => {
    const parts: string[] = [];
    if (appliedFilter.city && !appliedFilter.city.toLowerCase().startsWith('all')) {
      parts.push(`City: ${appliedFilter.city}`);
    } else if (appliedFilter.state && !appliedFilter.state.toLowerCase().startsWith('all')) {
      parts.push(`State: ${appliedFilter.state}`);
    }
    if (appliedFilter.vendorQuery.trim()) {
      parts.push(`Vendor: ${appliedFilter.vendorQuery.trim()}`);
    }
    return parts.length > 0 ? ` | ${parts.join(' | ')}` : '';
  }, [appliedFilter]);

  const totalTxCount = metrics.successfulPurchases + metrics.failedPurchases;
  const successRate =
    totalTxCount > 0 ? ((metrics.successfulPurchases / totalTxCount) * 100).toFixed(1) : '0.0';
  const avgPurchase =
    metrics.successfulPurchases > 0
      ? metrics.pointsPurchaseInr / metrics.successfulPurchases
      : 0;

  const kpiSections: {
    heading: string;
    cards: {
      label: string;
      value: string;
      badge?: string;
      accent: string;
      tint: string;
      Icon: any;
    }[];
  }[] = [
    {
      heading: 'Points Purchase Summary',
      cards: [
        {
          label: 'Points Purchase (INR)',
          value: formatInr(metrics.pointsPurchaseInr),
          badge: `${metrics.pointsPurchasePts.toFixed(2)} pts • ${successRate}% success`,
          accent: BRAND.pink,
          tint: BRAND.softPinkBg,
          Icon: IndianRupee,
        },
        {
          label: 'Successful Purchases',
          value: String(metrics.successfulPurchases),
          badge: `${formatInr(avgPurchase)} avg`,
          accent: BRAND.green,
          tint: '#ECFDF5',
          Icon: CheckCircle2,
        },
        {
          label: 'Failed Purchases',
          value: String(metrics.failedPurchases),
          badge: `${formatInr(metrics.failedInr)} | ${metrics.failedPts.toFixed(2)} pts`,
          accent: BRAND.red,
          tint: '#FEF2F2',
          Icon: XCircle,
        },
        {
          label: 'Points Used',
          value: formatInr(metrics.pointsUsed),
          badge: 'Redeemed in Period',
          accent: BRAND.pink,
          tint: BRAND.softPinkBg,
          Icon: Tag,
        },
      ],
    },
    {
      heading: 'Points & Referrals Allocation',
      cards: [
        {
          label: 'Monthly Credits',
          value: formatInr(metrics.monthlyCredits),
          accent: BRAND.indigo,
          tint: '#EEF2FF',
          Icon: CreditCard,
        },
        {
          label: 'Customer Referral Points',
          value: formatInr(metrics.customerReferralPoints),
          accent: BRAND.violet,
          tint: '#F3E8FF',
          Icon: Share2,
        },
        {
          label: 'Agent Referral Points',
          value: formatInr(metrics.agentReferralPoints),
          accent: BRAND.indigo,
          tint: '#EEF2FF',
          Icon: Share2,
        },
        {
          label: 'Total Allocated Points',
          value: formatInr(metrics.totalAllocatedPoints),
          badge: 'Total Liability Summary',
          accent: BRAND.navy,
          tint: '#E2E8F0',
          Icon: Layers,
        },
      ],
    },
    {
      heading: 'Vendor, Collections & Profit',
      cards: [
        {
          label: 'Vendor Outstanding',
          value: formatInr(metrics.vendorOutstanding),
          badge: `Token ${formatInr(metrics.vendorOutstandingToken)} • Disc ${formatInr(metrics.vendorOutstandingDiscount)}`,
          accent: BRAND.amber,
          tint: '#FFFBEB',
          Icon: Store,
        },
        {
          label: 'Vendor Collections',
          value: formatInr(metrics.vendorCollections),
          accent: BRAND.green,
          tint: '#ECFDF5',
          Icon: UserCheck,
        },
        {
          label: 'Total Collection',
          value: formatInr(metrics.totalCollection),
          accent: BRAND.greenDark,
          tint: '#ECFDF5',
          Icon: Wallet,
        },
        {
          label: 'Total Shopping Amount',
          value: formatInr(metrics.totalShoppingAmount),
          accent: BRAND.navy,
          tint: '#E2E8F0',
          Icon: ShoppingCart,
        },
        {
          label: 'Gross Profit',
          value: formatInr(metrics.grossProfit),
          badge: 'Net Margin Earned',
          accent: BRAND.greenDark,
          tint: '#ECFDF5',
          Icon: TrendingUp,
        },
      ],
    },
  ];

  const renderKpiSection = (section: (typeof kpiSections)[0]) => (
    <View key={section.heading} style={styles.kpiSectionWrap}>
      <Text style={styles.kpiSectionHeading}>{section.heading}</Text>
      <View style={styles.kpiRow}>
        {section.cards.map((c) => {
          const IconComp = c.Icon;
          const isHighlightLast = section.cards.length === 5 && c.label === 'Gross Profit';
          const cardWidth = isWide
            ? isHighlightLast
              ? '100%'
              : '24%'
            : isHighlightLast
            ? '100%'
            : '48.4%';
          return (
            <View
              key={c.label}
              style={[styles.kpiCard, { width: cardWidth }]}
            >
              <View style={[styles.kpiAccentTop, { backgroundColor: c.accent }]} />
              <View style={[styles.kpiIconWrap, { backgroundColor: c.tint }]}>
                <IconComp size={20} color={c.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.kpiValue} numberOfLines={1}>
                  {c.value}
                </Text>
                <Text style={styles.kpiLabel}>{c.label}</Text>
                {c.badge ? (
                  <View style={[styles.kpiPill, { backgroundColor: c.tint }]}>
                    <Text style={[styles.kpiPillText, { color: c.accent }]}>{c.badge}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );

  const renderDataSourceStrip = (extra?: string) => (
    <View style={styles.dataSourceStrip}>
      <Info size={13} color={BRAND.indigo} />
      <Text style={styles.dataSourceText}>
        Data Source: Selected range ({rangeLabel}){scopeSuffix}
        {extra ? ` | ${extra}` : ''}
      </Text>
    </View>
  );

  // Reusable SVG Line Chart helper
  const renderLineChart = (
    seriesList: { name: string; color: string; values: number[]; fill?: boolean }[],
    labels: string[],
    activeIdx: number | null,
    onSelectIdx: (i: number) => void,
    tooltipFormatter: (idx: number) => string[],
  ) => {
    const chartW = Math.max(isWide ? 560 : 340, labels.length * (labels.length > 15 ? 28 : 64));
    const chartH = 240;
    const padL = 16;
    const padR = 16;
    const padT = 16;
    const padB = 26;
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

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1 }}
        >
          <View style={{ flex: 1, minWidth: chartW }}>
            <Svg width={chartW} height={chartH}>
              {[0, 0.25, 0.5, 0.75, 1].map((r, i) => {
                const y = padT + innerH * r;
                return (
                  <SvgLine
                    key={i}
                    x1={padL}
                    y1={y}
                    x2={chartW - padR}
                    y2={y}
                    stroke={BRAND.border}
                    strokeDasharray="3,3"
                    strokeWidth={1}
                  />
                );
              })}

              {seriesList.map((s) => {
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
                    {areaPath ? (
                      <Path d={areaPath} fill={s.color} fillOpacity={0.14} />
                    ) : null}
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

            {/* Tap targets & X-axis labels */}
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

  const totalStatus = statusDist.successful + statusDist.failed + statusDist.pending;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Page Title */}
      <View style={styles.pageHeader}>
        <Text style={styles.pageEyebrow}>FINANCIAL REPORT</Text>
        <Text style={styles.pageTitle}>Financial Report Dashboard</Text>
      </View>

      {/* Top Global Filter Bar */}
      <View style={styles.filterCard}>
        <View style={styles.filterGrid}>
          <View style={[styles.filterField, { width: isWide ? '18%' : '48%' }]}>
            <Text style={styles.filterLabel}>Country</Text>
            <TextInput
              style={styles.filterInput}
              value={country}
              onChangeText={setCountry}
              placeholder="All Countries"
              placeholderTextColor={BRAND.muted}
            />
          </View>

          <View style={[styles.filterField, { width: isWide ? '18%' : '48%' }]}>
            <Text style={styles.filterLabel}>State</Text>
            <TextInput
              style={styles.filterInput}
              value={stateFilter}
              onChangeText={setStateFilter}
              placeholder="All States"
              placeholderTextColor={BRAND.muted}
            />
          </View>

          <View style={[styles.filterField, { width: isWide ? '18%' : '48%' }]}>
            <Text style={styles.filterLabel}>City</Text>
            <TextInput
              style={styles.filterInput}
              value={city}
              onChangeText={setCity}
              placeholder="All Cities"
              placeholderTextColor={BRAND.muted}
            />
          </View>

          <View style={[styles.filterField, { width: isWide ? '22%' : '48%' }]}>
            <Text style={styles.filterLabel}>Vendor Code / Mobile</Text>
            <TextInput
              style={styles.filterInput}
              value={vendorQuery}
              onChangeText={setVendorQuery}
              placeholder="Search by code or mobile"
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
          <Text style={styles.loadingText}>Loading Financial Report...</Text>
        </View>
      ) : (
        <>
          {/* 13 KPI Cards (Uniform WOMART 4-Column Sections) */}
          {kpiSections.map(renderKpiSection)}

          {/* Points Purchase Analytics & Status Distribution */}
          <View style={[styles.twoCol, isWide && styles.twoColWide]}>
            <View style={[styles.sectionCard, isWide && { flex: 1.4 }]}>
              <Text style={styles.sectionTitle}>Points Purchase Analytics</Text>
              {renderDataSourceStrip('Successful purchases only')}
              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: BRAND.amber }]} />
                  <Text style={styles.legendText}>Points Purchase (INR)</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: BRAND.pink }]} />
                  <Text style={styles.legendText}>Points Purchased</Text>
                </View>
              </View>
              {renderLineChart(
                [
                  {
                    name: 'INR',
                    color: BRAND.amber,
                    values: pointsPurchaseMonthly.map((m) => m.inr),
                  },
                  {
                    name: 'Points',
                    color: BRAND.pink,
                    values: pointsPurchaseMonthly.map((m) => m.points),
                  },
                ],
                pointsPurchaseMonthly.map((m) => m.label),
                activePpIdx,
                (i) => setActivePpIdx(activePpIdx === i ? null : i),
                (i) => [
                  `Points Purchase (INR): ${formatInr(pointsPurchaseMonthly[i]?.inr || 0)}`,
                  `Points Purchased: ${(pointsPurchaseMonthly[i]?.points || 0).toLocaleString()} points`,
                ],
              )}
            </View>

            <View style={[styles.sectionCard, isWide && { flex: 1 }]}>
              <Text style={styles.sectionTitle}>Points Purchase Status Distribution</Text>
              {renderDataSourceStrip()}
              {totalStatus === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>No transactions in selected date range</Text>
                </View>
              ) : (
                <View style={styles.statusDistWrap}>
                  {[
                    { label: 'Successful', count: statusDist.successful, color: BRAND.green },
                    { label: 'Failed', count: statusDist.failed, color: BRAND.red },
                    { label: 'Pending / Other', count: statusDist.pending, color: BRAND.amber },
                  ].map((s) => {
                    const pct = Math.round((s.count / totalStatus) * 100);
                    return (
                      <View key={s.label} style={styles.statusBarItem}>
                        <View style={styles.statusBarLabelRow}>
                          <Text style={styles.statusBarLabel}>{s.label}</Text>
                          <Text style={[styles.statusBarVal, { color: s.color }]}>
                            {s.count} ({pct}%)
                          </Text>
                        </View>
                        <View style={styles.statusTrack}>
                          <View
                            style={[styles.statusFill, { width: `${pct}%`, backgroundColor: s.color }]}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </View>

          {/* Top Customers by Points Purchase */}
          <View style={styles.sectionCard}>
            <View style={styles.titleWithIcon}>
              <Trophy size={18} color={BRAND.pink} />
              <Text style={styles.sectionTitle}>Top Customers by Points Purchase</Text>
            </View>
            {renderDataSourceStrip()}

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={true}
              contentContainerStyle={{ flexGrow: 1, width: '100%' }}
            >
              <View style={{ minWidth: 740, width: '100%', flex: 1 }}>
                <View style={styles.tHead}>
                  <Text style={[styles.tHeadCell, { width: 64 }]}>Rank</Text>
                  <Text style={[styles.tHeadCell, { flex: 1.4 }]}>Customer Name</Text>
                  <Text style={[styles.tHeadCell, { flex: 1 }]}>Code</Text>
                  <Text style={[styles.tHeadCell, { flex: 1 }]}>Mobile</Text>
                  <Text style={[styles.tHeadCell, { flex: 0.8, textAlign: 'center' }]}>Purchases</Text>
                  <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'right' }]}>Total Points</Text>
                  <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'right' }]}>Total INR</Text>
                  <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'right' }]}>Avg/Txn</Text>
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
                      <View style={{ width: 64 }}>
                        <View
                          style={[
                            styles.rankBadge,
                            {
                              backgroundColor:
                                c.rank <= 3
                                  ? c.rank === 1
                                    ? BRAND.amber
                                    : BRAND.pink
                                  : BRAND.slateBg,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.rankText,
                              { color: c.rank <= 3 ? '#FFFFFF' : BRAND.navy },
                            ]}
                          >
                            #{c.rank}
                          </Text>
                        </View>
                      </View>
                      <Text style={[styles.tCell, { flex: 1.4, fontWeight: '700' }]}>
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
                        {formatInr(c.avgPerTx)}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </ScrollView>
          </View>

          {/* Revenue Analytics (Monthly Bar Chart) */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Revenue Analytics</Text>
            {renderDataSourceStrip()}

            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: BRAND.indigo }]} />
                <Text style={styles.legendText}>Total Shopping Amount</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: BRAND.green }]} />
                <Text style={styles.legendText}>Vendor Collections</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: BRAND.pink }]} />
                <Text style={styles.legendText}>Points Used</Text>
              </View>
            </View>

            {activeRevIdx !== null && revenueMonthly[activeRevIdx] ? (
              <View style={styles.navyTooltip}>
                <Text style={styles.navyTooltipTitle}>{revenueMonthly[activeRevIdx].label}</Text>
                <Text style={styles.navyTooltipText}>
                  Total Shopping Amount: {formatInr(revenueMonthly[activeRevIdx].shoppingAmount)}
                </Text>
                <Text style={styles.navyTooltipText}>
                  Vendor Collections: {formatInr(revenueMonthly[activeRevIdx].vendorCollections)}
                </Text>
                <Text style={styles.navyTooltipText}>
                  Points Used: {formatInr(revenueMonthly[activeRevIdx].pointsUsed)}
                </Text>
              </View>
            ) : null}

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ flexGrow: 1, width: '100%' }}
            >
              <View style={[styles.barChartRow, { flex: 1, width: '100%' }]}>
                {revenueMonthly.map((m, i) => {
                  const maxRev = Math.max(
                    1,
                    ...revenueMonthly.map((r) =>
                      Math.max(r.shoppingAmount, r.vendorCollections, r.pointsUsed),
                    ),
                  );
                  const h1 = Math.max(m.shoppingAmount > 0 ? 4 : 0, (m.shoppingAmount / maxRev) * 140);
                  const h2 = Math.max(m.vendorCollections > 0 ? 4 : 0, (m.vendorCollections / maxRev) * 140);
                  const h3 = Math.max(m.pointsUsed > 0 ? 4 : 0, (m.pointsUsed / maxRev) * 140);
                  return (
                    <TouchableOpacity
                      key={m.label}
                      style={styles.revBarGroup}
                      onPress={() => setActiveRevIdx(activeRevIdx === i ? null : i)}
                    >
                      <View style={styles.revBarsPair}>
                        <View style={[styles.revBar, { height: h1, backgroundColor: BRAND.indigo }]} />
                        <View style={[styles.revBar, { height: h2, backgroundColor: BRAND.green }]} />
                        <View style={[styles.revBar, { height: h3, backgroundColor: BRAND.pink }]} />
                      </View>
                      <Text style={styles.xAxisTick}>{m.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>

          {/* Daily Gross Profit & Daily Vendor Collections */}
          <View style={[styles.twoCol, isWide && styles.twoColWide]}>
            <View style={[styles.sectionCard, isWide && { flex: 1 }]}>
              <Text style={styles.sectionTitle}>Daily Gross Profit</Text>
              {renderDataSourceStrip(`Month: ${startMonthLabel}`)}
              {renderLineChart(
                [
                  {
                    name: 'Daily Gross Profit',
                    color: BRAND.green,
                    values: dailyGrossProfit.map((d) => d.amount),
                    fill: true,
                  },
                ],
                dailyGrossProfit.map((d) => d.label),
                null,
                () => {},
                () => [],
              )}
            </View>

            <View style={[styles.sectionCard, isWide && { flex: 1 }]}>
              <Text style={styles.sectionTitle}>Daily Vendor Collections</Text>
              {renderDataSourceStrip(`Month: ${startMonthLabel}`)}
              {renderLineChart(
                [
                  {
                    name: 'Daily Vendor Collections',
                    color: BRAND.sky,
                    values: dailyVendorCollections.map((d) => d.amount),
                    fill: true,
                  },
                ],
                dailyVendorCollections.map((d) => d.label),
                null,
                () => {},
                () => [],
              )}
            </View>
          </View>

          {/* Monthly Gross Profit vs Vendor Collections */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Monthly Gross Profit vs Vendor Collections</Text>
            {renderDataSourceStrip()}
            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: BRAND.pink }]} />
                <Text style={styles.legendText}>Gross Profit</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: BRAND.green }]} />
                <Text style={styles.legendText}>Vendor Collections</Text>
              </View>
            </View>
            {renderLineChart(
              [
                {
                  name: 'Gross Profit',
                  color: BRAND.pink,
                  values: monthlyProfitVsCollections.map((m) => m.grossProfit),
                },
                {
                  name: 'Vendor Collections',
                  color: BRAND.green,
                  values: monthlyProfitVsCollections.map((m) => m.vendorCollections),
                },
              ],
              monthlyProfitVsCollections.map((m) => m.label),
              activeProfitIdx,
              (i) => setActiveProfitIdx(activeProfitIdx === i ? null : i),
              (i) => [
                `Gross Profit: ${formatInr(monthlyProfitVsCollections[i]?.grossProfit || 0)}`,
                `Vendor Collections: ${formatInr(monthlyProfitVsCollections[i]?.vendorCollections || 0)}`,
              ],
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: BRAND.slateBg,
  },
  content: {
    padding: 16,
    paddingBottom: 115,
    gap: 14,
  },
  pageHeader: {
    marginBottom: 2,
  },
  pageEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: BRAND.pink,
  },
  pageTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: BRAND.navy,
  },
  filterCard: {
    backgroundColor: BRAND.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: BRAND.border,
  },
  filterGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    alignItems: 'flex-end',
  },
  filterField: {
    gap: 4,
  },
  filterLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: BRAND.navy,
  },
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
  filterActions: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    paddingTop: 4,
  },
  searchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BRAND.pink,
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  searchBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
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
  resetBtnText: {
    color: BRAND.pink,
    fontSize: 12.5,
    fontWeight: '700',
  },
  loadingBox: {
    paddingVertical: 64,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    color: BRAND.muted,
  },
  kpiSectionWrap: {
    gap: 8,
  },
  kpiSectionHeading: {
    fontSize: 12.5,
    fontWeight: '800',
    color: BRAND.navy,
    letterSpacing: 0.3,
  },
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'flex-start',
  },
  kpiCard: {
    backgroundColor: BRAND.surface,
    borderRadius: 14,
    padding: 16,
    minHeight: 112,
    borderWidth: 1,
    borderColor: BRAND.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  kpiAccentTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  kpiIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '800',
    color: BRAND.navy,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: BRAND.muted,
    marginTop: 2,
  },
  kpiPill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  kpiPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  twoCol: {
    gap: 14,
  },
  twoColWide: {
    flexDirection: 'row',
  },
  sectionCard: {
    backgroundColor: BRAND.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: BRAND.border,
  },
  titleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: BRAND.navy,
  },
  dataSourceStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BRAND.softPinkBg,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#FCE7F3',
  },
  dataSourceText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: BRAND.navy,
    flexShrink: 1,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginBottom: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
    color: BRAND.muted,
  },
  navyTooltip: {
    backgroundColor: BRAND.navy,
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
    alignSelf: 'flex-start',
  },
  navyTooltipTitle: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 4,
  },
  tooltipLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  tooltipDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  navyTooltipText: {
    color: '#E2E8F0',
    fontSize: 11.5,
    fontWeight: '600',
  },
  xAxisTick: {
    fontSize: 10.5,
    color: BRAND.muted,
    fontWeight: '600',
  },
  emptyBox: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12.5,
    color: BRAND.muted,
    fontWeight: '600',
  },
  statusDistWrap: {
    gap: 12,
    paddingVertical: 8,
  },
  statusBarItem: {
    gap: 6,
  },
  statusBarLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statusBarLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: BRAND.navy,
  },
  statusBarVal: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  statusTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: BRAND.slateBg,
    overflow: 'hidden',
  },
  statusFill: {
    height: '100%',
    borderRadius: 4,
  },
  tHead: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BRAND.softPinkBg,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderBottomWidth: 1,
    borderBottomColor: BRAND.border,
  },
  tHeadCell: {
    fontSize: 12,
    fontWeight: '800',
    color: BRAND.navy,
  },
  tRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: BRAND.border,
  },
  tCell: {
    fontSize: 12.5,
    color: BRAND.navyDark,
  },
  rankBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  rankText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  barChartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 240,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: BRAND.border,
    gap: 16,
  },
  revBarGroup: {
    alignItems: 'center',
    flex: 1,
    minWidth: 44,
  },
  revBarsPair: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 5,
    height: 200,
  },
  revBar: {
    width: 14,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
});
