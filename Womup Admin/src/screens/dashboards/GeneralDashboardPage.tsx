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
import {
  Users,
  Clock,
  CheckCircle2,
  Store,
  Hourglass,
  XCircle,
  Warehouse,
  RefreshCw,
  Calendar,
  MapPin,
  Search,
} from 'lucide-react-native';
import { COLORS, GRADIENTS, RADIUS, SPACING } from '../../theme';
import { ApiService } from '../../services/api';
import { useAdminState } from '../../context/AdminStateContext';

interface RegistrationPoint {
  label: string;
  customers: number;
  vendors: number;
  darkstores: number;
}

interface CityDistributionRow {
  city: string;
  state: string;
  totalCustomers: number;
  totalVendors: number;
  totalDarkstores: number;
}

interface GeneralDashboardStats {
  totalCustomers: number;
  pendingVerification: number;
  verifiedCustomers: number;
  totalVendors: number;
  vendorsPending: number;
  vendorsActive: number;
  vendorsRejected: number;
  totalDarkstores: number;
}

// Explicit series & distribution badge colors requested
const SERIES_COLORS = {
  customer: '#2563EB', // Blue
  vendor: '#16A34A', // Green
  darkstore: '#DC2626', // Red
};

const SERIES_BG = {
  customer: '#EFF6FF',
  vendor: '#F0FDF4',
  darkstore: '#FEF2F2',
};

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const GeneralDashboardPage: React.FC = () => {
  const { width } = useWindowDimensions();
  const isWide = width >= 920;
  const adminState = useAdminState() as any;
  const customers = adminState.customers || [];
  const stores = adminState.darkStores || adminState.stores || [];

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [monthLabel, setMonthLabel] = useState(
    new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
  );
  const [yearLabel, setYearLabel] = useState(String(new Date().getFullYear()));
  const [stats, setStats] = useState<GeneralDashboardStats>({
    totalCustomers: 0,
    pendingVerification: 0,
    verifiedCustomers: 0,
    totalVendors: 0,
    vendorsPending: 0,
    vendorsActive: 0,
    vendorsRejected: 0,
    totalDarkstores: 0,
  });
  const [dailyRegs, setDailyRegs] = useState<RegistrationPoint[]>([]);
  const [monthlyRegs, setMonthlyRegs] = useState<RegistrationPoint[]>([]);
  const [cityDist, setCityDist] = useState<CityDistributionRow[]>([]);

  const [citySearch, setCitySearch] = useState('');
  const [pageSize, setPageSize] = useState<number>(25);
  const [cityPage, setCityPage] = useState(1);
  const [activeDailyIdx, setActiveDailyIdx] = useState<number | null>(null);
  const [activeMonthlyIdx, setActiveMonthlyIdx] = useState<number | null>(null);
  const [soloSeries, setSoloSeries] = useState<'all' | 'customers' | 'vendors' | 'darkstores'>('all');

  const toggleSeries = (key: 'customers' | 'vendors' | 'darkstores') => {
    setSoloSeries((prev) => (prev === key ? 'all' : key));
  };

  const buildFallbackFromState = useCallback(() => {
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const verified = customers.filter(
      (c: any) => c.kycStatus === 'APPROVED' || c.verificationStatus === 'VERIFIED',
    ).length;

    setStats({
      totalCustomers: customers.length,
      pendingVerification: Math.max(0, customers.length - verified),
      verifiedCustomers: verified,
      totalVendors: 0,
      vendorsPending: 0,
      vendorsActive: 0,
      vendorsRejected: 0,
      totalDarkstores: stores.length,
    });

    setDailyRegs(
      Array.from({ length: daysInMonth }, (_, i) => ({
        label: String(i + 1),
        customers: 0,
        vendors: 0,
        darkstores: 0,
      })),
    );
    setMonthlyRegs(
      MONTH_LABELS.map((label) => ({
        label,
        customers: 0,
        vendors: 0,
        darkstores: 0,
      })),
    );

    const map = new Map<string, CityDistributionRow>();
    customers.forEach((c: any) => {
      const city = String(c.city || 'Unknown').trim().toUpperCase();
      const row = map.get(city) || {
        city,
        state: 'Gujarat',
        totalCustomers: 0,
        totalVendors: 0,
        totalDarkstores: 0,
      };
      row.totalCustomers += 1;
      map.set(city, row);
    });
    stores.forEach((s: any) => {
      const city = String(s.city || 'Unknown').trim().toUpperCase();
      const row = map.get(city) || {
        city,
        state: 'Gujarat',
        totalCustomers: 0,
        totalVendors: 0,
        totalDarkstores: 0,
      };
      row.totalDarkstores += 1;
      map.set(city, row);
    });
    setCityDist(Array.from(map.values()));
  }, [customers, stores]);

  const fetchDashboard = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await ApiService.getGeneralDashboard();
        const d = res?.data || res || {};
        if (d.monthLabel) setMonthLabel(d.monthLabel);
        if (d.yearLabel) setYearLabel(d.yearLabel);
        if (d.stats) {
          setStats({
            totalCustomers: Number(d.stats.totalCustomers || 0),
            pendingVerification: Number(d.stats.pendingVerification || 0),
            verifiedCustomers: Number(d.stats.verifiedCustomers || 0),
            totalVendors: Number(d.stats.totalVendors || 0),
            vendorsPending: Number(d.stats.vendorsPending || 0),
            vendorsActive: Number(d.stats.vendorsActive || 0),
            vendorsRejected: Number(d.stats.vendorsRejected || 0),
            totalDarkstores: Number(d.stats.totalDarkstores || 0),
          });
        }
        if (Array.isArray(d.dailyRegistrations)) setDailyRegs(d.dailyRegistrations);
        if (Array.isArray(d.monthlyRegistrations)) setMonthlyRegs(d.monthlyRegistrations);
        if (Array.isArray(d.cityDistribution)) setCityDist(d.cityDistribution);
      } catch {
        buildFallbackFromState();
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [buildFallbackFromState],
  );

  useEffect(() => {
    fetchDashboard(false);
  }, [fetchDashboard]);

  const filteredCities = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    if (!q) return cityDist;
    return cityDist.filter(
      (c) => c.city.toLowerCase().includes(q) || c.state.toLowerCase().includes(q),
    );
  }, [cityDist, citySearch]);

  const effectiveSize = pageSize === -1 ? Math.max(1, filteredCities.length) : pageSize;
  const totalPages = Math.max(1, Math.ceil(filteredCities.length / effectiveSize));
  const pagedCities = filteredCities.slice((cityPage - 1) * effectiveSize, cityPage * effectiveSize);

  const kpiCards = [
    {
      label: 'Total Customer',
      sub: 'With KYC & Not KYC Both',
      value: stats.totalCustomers,
      accent: COLORS.primaryPurple,
      tint: '#F3E8FF',
      Icon: Users,
    },
    {
      label: 'Pending Verification',
      sub: 'Not KYC',
      value: stats.pendingVerification,
      accent: COLORS.warning,
      tint: '#FEF3C7',
      Icon: Clock,
    },
    {
      label: 'Verified Customer',
      sub: 'With KYC',
      value: stats.verifiedCustomers,
      accent: COLORS.success,
      tint: '#DCFCE7',
      Icon: CheckCircle2,
    },
    {
      label: 'Total Vendor',
      sub: 'All Registered Vendors',
      value: stats.totalVendors,
      accent: COLORS.blue,
      tint: '#E0E7FF',
      Icon: Store,
    },
    {
      label: 'Vendor Pending',
      sub: 'Not KYC',
      value: stats.vendorsPending,
      accent: COLORS.metricOrange,
      tint: '#FFEDD5',
      Icon: Hourglass,
    },
    {
      label: 'Vendor Active',
      sub: 'Approved & Live',
      value: stats.vendorsActive,
      accent: COLORS.metricGreen,
      tint: '#D1FAE5',
      Icon: CheckCircle2,
    },
    {
      label: 'Vendor Rejected',
      sub: 'Rejected KYC',
      value: stats.vendorsRejected,
      accent: COLORS.error,
      tint: '#FEE2E2',
      Icon: XCircle,
    },
    {
      label: 'Total Darkstore',
      sub: 'Active Fulfillment Hubs',
      value: stats.totalDarkstores,
      accent: COLORS.hotPink,
      tint: COLORS.lightPink,
      Icon: Warehouse,
    },
  ];

  const renderBarGraph = (
    title: string,
    data: RegistrationPoint[],
    xAxisLabel: string,
    compactBars: boolean,
    activeIdx: number | null,
    onSelectIdx: (idx: number) => void,
  ) => {
    const showC = soloSeries === 'all' || soloSeries === 'customers';
    const showV = soloSeries === 'all' || soloSeries === 'vendors';
    const showD = soloSeries === 'all' || soloSeries === 'darkstores';

    const maxVal = Math.max(
      1,
      ...data.map((d) =>
        Math.max(showC ? d.customers : 0, showV ? d.vendors : 0, showD ? d.darkstores : 0),
      ),
    );
    const yTicks = [maxVal, Math.round(maxVal * 0.75), Math.round(maxVal * 0.5), Math.round(maxVal * 0.25), 0];
    const selectedPoint = activeIdx !== null ? data[activeIdx] : null;

    return (
      <View style={[styles.chartCard, isWide && { flex: 1 }]}>
        <View style={styles.chartHeaderRow}>
          <View style={styles.chartTitleWrap}>
            <View style={styles.chartIconBadge}>
              <Calendar size={16} color={COLORS.primaryPurple} />
            </View>
            <Text style={styles.chartTitle}>{title}</Text>
          </View>
        </View>

        {/* Interactive Legend: Click to show only Customer / Vendor / Darkstore */}
        <View style={styles.legendRow}>
          <TouchableOpacity
            onPress={() => toggleSeries('customers')}
            style={[
              styles.legendBtn,
              showC && soloSeries === 'customers' && styles.legendBtnSolo,
              !showC && styles.legendBtnDim,
            ]}
          >
            <View style={[styles.legendDot, { backgroundColor: SERIES_COLORS.customer }]} />
            <Text style={styles.legendText}>New Customer</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => toggleSeries('vendors')}
            style={[
              styles.legendBtn,
              showV && soloSeries === 'vendors' && styles.legendBtnSolo,
              !showV && styles.legendBtnDim,
            ]}
          >
            <View style={[styles.legendDot, { backgroundColor: SERIES_COLORS.vendor }]} />
            <Text style={styles.legendText}>New Vendor</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => toggleSeries('darkstores')}
            style={[
              styles.legendBtn,
              showD && soloSeries === 'darkstores' && styles.legendBtnSolo,
              !showD && styles.legendBtnDim,
            ]}
          >
            <View style={[styles.legendDot, { backgroundColor: SERIES_COLORS.darkstore }]} />
            <Text style={styles.legendText}>New Darkstore</Text>
          </TouchableOpacity>
        </View>

        {selectedPoint ? (
          <View style={styles.navyTooltip}>
            <Text style={styles.navyTooltipTitle}>
              {xAxisLabel}: {selectedPoint.label}
            </Text>
            <Text style={styles.navyTooltipText}>
              {showC ? `New Customer: ${selectedPoint.customers}   ` : ''}
              {showV ? `New Vendor: ${selectedPoint.vendors}   ` : ''}
              {showD ? `New Darkstore: ${selectedPoint.darkstores}` : ''}
            </Text>
          </View>
        ) : null}

        <View style={styles.chartBody}>
          {/* Y-Axis Ticks */}
          <View style={styles.yAxis}>
            {yTicks.map((tick, idx) => (
              <Text key={idx} style={styles.yTickLabel}>
                {tick.toLocaleString()}
              </Text>
            ))}
          </View>

          <ScrollView
            horizontal={!isWide && compactBars}
            showsHorizontalScrollIndicator={false}
            style={{ flex: 1, width: '100%' }}
            contentContainerStyle={{ flexGrow: 1, width: '100%' }}
          >
            <View style={[styles.barsArea, { flex: 1, width: '100%', justifyContent: 'space-between' }]}>
              {data.map((item, idx) => {
                const cH = showC ? Math.max(item.customers > 0 ? 4 : 0, Math.round((item.customers / maxVal) * 180)) : 0;
                const vH = showV ? Math.max(item.vendors > 0 ? 4 : 0, Math.round((item.vendors / maxVal) * 180)) : 0;
                const dH = showD ? Math.max(item.darkstores > 0 ? 4 : 0, Math.round((item.darkstores / maxVal) * 180)) : 0;
                const barW = compactBars ? 5 : 10;

                return (
                  <TouchableOpacity
                    key={item.label}
                    onPress={() => onSelectIdx(idx)}
                    {...({
                      onMouseEnter: () => onSelectIdx(idx),
                    } as any)}
                    activeOpacity={0.75}
                    style={[
                      styles.barGroup,
                      { flex: 1, minWidth: compactBars ? 18 : 34 },
                      activeIdx === idx && styles.barGroupActive,
                    ]}
                  >
                    <View style={styles.barPair}>
                      {showC ? (
                        <View
                          style={[
                            styles.bar,
                            { width: barW, height: cH, backgroundColor: SERIES_COLORS.customer },
                          ]}
                        />
                      ) : null}
                      {showV ? (
                        <View
                          style={[
                            styles.bar,
                            { width: barW, height: vH, backgroundColor: SERIES_COLORS.vendor },
                          ]}
                        />
                      ) : null}
                      {showD ? (
                        <View
                          style={[
                            styles.bar,
                            { width: barW, height: dH, backgroundColor: SERIES_COLORS.darkstore },
                          ]}
                        />
                      ) : null}
                    </View>
                    <Text style={styles.xTickLabel}>{item.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>

        <Text style={styles.axisFooter}>{xAxisLabel} (Hover or tap any bar for details)</Text>
      </View>
    );
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* WOMUP Branded Header Banner */}
      <LinearGradient
        colors={GRADIENTS.navyHeader}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroBanner}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.heroEyebrow}>GENERAL DASHBOARD</Text>
          <Text style={styles.heroTitle}>Customer, Vendor, Darkstore Dashboard</Text>
          <Text style={styles.heroSub}>Live overview across KYC, Vendors, Darkstores & Cities</Text>
        </View>

        <TouchableOpacity
          style={styles.refreshBtn}
          onPress={() => fetchDashboard(true)}
          activeOpacity={0.8}
          disabled={refreshing}
        >
          {refreshing ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <RefreshCw size={16} color={COLORS.white} />
          )}
          <Text style={styles.refreshBtnText}>Refresh</Text>
        </TouchableOpacity>
      </LinearGradient>

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={COLORS.primaryPurple} />
          <Text style={styles.loadingText}>Loading General Dashboard...</Text>
        </View>
      ) : (
        <>
          {/* 8 KPI Cards Grid */}
          <View style={styles.kpiGrid}>
            {kpiCards.map((card) => {
              const IconComp = card.Icon;
              return (
                <View
                  key={card.label}
                  style={[
                    styles.kpiCard,
                    { width: isWide ? '23.8%' : '48.2%' },
                  ]}
                >
                  <View style={[styles.kpiAccentBar, { backgroundColor: card.accent }]} />
                  <View style={styles.kpiTopRow}>
                    <View style={[styles.kpiIconCircle, { backgroundColor: card.tint }]}>
                      <IconComp size={18} color={card.accent} />
                    </View>
                    <Text style={styles.kpiValue}>{card.value.toLocaleString()}</Text>
                  </View>
                  <Text style={styles.kpiLabel}>{card.label}</Text>
                  <Text style={styles.kpiSub}>{card.sub}</Text>
                </View>
              );
            })}
          </View>

          {/* Daily & Monthly New Registration Graphs */}
          <View style={[styles.graphsRow, isWide && styles.graphsRowWide]}>
            {renderBarGraph(
              `Daily New Registration Graph – ${monthLabel}`,
              dailyRegs,
              'Day of Month',
              true,
              activeDailyIdx,
              (idx) => setActiveDailyIdx(activeDailyIdx === idx ? null : idx),
            )}
            {renderBarGraph(
              `Monthly New Registration Graph – ${yearLabel}`,
              monthlyRegs,
              'Month',
              false,
              activeMonthlyIdx,
              (idx) => setActiveMonthlyIdx(activeMonthlyIdx === idx ? null : idx),
            )}
          </View>

          {/* City Wise - Vendor, Customer and Darkstore Distribution */}
          <View style={styles.tableCard}>
            <View style={styles.tableHeaderTop}>
              <View style={styles.tableTitleRow}>
                <View style={styles.chartIconBadge}>
                  <MapPin size={16} color={COLORS.hotPink} />
                </View>
                <Text style={styles.tableTitle}>
                  City Wise - Vendor, Customer and Darkstore Distribution
                </Text>
              </View>

              <View style={styles.summaryPillsRow}>
                <View style={[styles.summaryPill, { backgroundColor: SERIES_COLORS.customer }]}>
                  <Text style={styles.summaryPillText}>
                    Customers: {stats.totalCustomers.toLocaleString()}
                  </Text>
                </View>
                <View style={[styles.summaryPill, { backgroundColor: SERIES_COLORS.vendor }]}>
                  <Text style={styles.summaryPillText}>
                    Vendors: {stats.totalVendors.toLocaleString()}
                  </Text>
                </View>
                <View style={[styles.summaryPill, { backgroundColor: SERIES_COLORS.darkstore }]}>
                  <Text style={styles.summaryPillText}>
                    Darkstores: {stats.totalDarkstores.toLocaleString()}
                  </Text>
                </View>
              </View>
            </View>

            {/* Controls: Page Size + Search */}
            <View style={styles.tableControls}>
              <View style={styles.entriesRow}>
                <Text style={styles.entriesLabel}>Show</Text>
                {[10, 25, 50, -1].map((sz) => {
                  const active = pageSize === sz;
                  return (
                    <TouchableOpacity
                      key={sz}
                      style={[styles.entryChip, active && styles.entryChipActive]}
                      onPress={() => {
                        setPageSize(sz);
                        setCityPage(1);
                      }}
                    >
                      <Text style={[styles.entryChipText, active && styles.entryChipTextActive]}>
                        {sz === -1 ? 'All' : sz}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                <Text style={styles.entriesLabel}>entries</Text>
              </View>

              <View style={styles.searchBox}>
                <Search size={15} color={COLORS.textMuted} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search city or state..."
                  placeholderTextColor={COLORS.textMuted}
                  value={citySearch}
                  onChangeText={(t) => {
                    setCitySearch(t);
                    setCityPage(1);
                  }}
                />
              </View>
            </View>

            {/* Full-width table */}
            <ScrollView
              horizontal={!isWide}
              showsHorizontalScrollIndicator={true}
              style={{ width: '100%' }}
              contentContainerStyle={{ flexGrow: 1, width: '100%' }}
            >
              <View style={{ minWidth: isWide ? undefined : 680, width: '100%' }}>
                {/* Header */}
                <View style={styles.tHead}>
                  <Text style={[styles.tHeadCell, { width: 52, textAlign: 'center' }]}>#</Text>
                  <Text style={[styles.tHeadCell, { flex: 1.4, textAlign: 'center' }]}>City</Text>
                  <Text style={[styles.tHeadCell, { flex: 1.2, textAlign: 'center' }]}>State</Text>
                  <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'center' }]}>Customer</Text>
                  <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'center' }]}>Vendor</Text>
                  <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'center' }]}>Darkstore</Text>
                </View>

                {/* Totals Row */}
                <View style={styles.tTotalsRow}>
                  <Text style={[styles.tTotalsCell, { width: 52 }]} />
                  <Text style={[styles.tTotalsCell, { flex: 1.4 }]} />
                  <Text style={[styles.tTotalsCell, { flex: 1.2, textAlign: 'center' }]}>
                    Totals
                  </Text>
                  <Text style={[styles.tTotalsCell, { flex: 1, textAlign: 'center', color: SERIES_COLORS.customer }]}>
                    {filteredCities.reduce((s, r) => s + r.totalCustomers, 0).toLocaleString()}
                  </Text>
                  <Text style={[styles.tTotalsCell, { flex: 1, textAlign: 'center', color: SERIES_COLORS.vendor }]}>
                    {filteredCities.reduce((s, r) => s + r.totalVendors, 0).toLocaleString()}
                  </Text>
                  <Text style={[styles.tTotalsCell, { flex: 1, textAlign: 'center', color: SERIES_COLORS.darkstore }]}>
                    {filteredCities.reduce((s, r) => s + r.totalDarkstores, 0).toLocaleString()}
                  </Text>
                </View>

                {/* Data Rows */}
                {pagedCities.length === 0 ? (
                  <View style={styles.emptyRow}>
                    <Text style={styles.emptyRowText}>No city records found</Text>
                  </View>
                ) : (
                  pagedCities.map((row, idx) => {
                    const rowIndex = (cityPage - 1) * effectiveSize + idx + 1;
                    return (
                      <View
                        key={`${row.city}-${idx}`}
                        style={[styles.tRow, idx % 2 === 1 && styles.tRowAlt]}
                      >
                        <Text style={[styles.tCell, { width: 52, color: COLORS.textMuted, textAlign: 'center' }]}>
                          {rowIndex}
                        </Text>
                        <Text style={[styles.tCell, { flex: 1.4, fontWeight: '700', textAlign: 'center' }]}>
                          {row.city}
                        </Text>
                        <Text style={[styles.tCell, { flex: 1.2, color: COLORS.secondaryText, textAlign: 'center' }]}>
                          {row.state}
                        </Text>

                        {/* Customer (Blue) */}
                        <View style={[styles.tBadgeCell, { flex: 1 }]}>
                          <View
                            style={[
                              styles.countBadge,
                              {
                                backgroundColor:
                                  row.totalCustomers > 0 ? SERIES_COLORS.customer : SERIES_BG.customer,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.countBadgeText,
                                {
                                  color:
                                    row.totalCustomers > 0 ? '#FFFFFF' : SERIES_COLORS.customer,
                                },
                              ]}
                            >
                              {row.totalCustomers.toLocaleString()}
                            </Text>
                          </View>
                        </View>

                        {/* Vendor (Green) */}
                        <View style={[styles.tBadgeCell, { flex: 1 }]}>
                          <View
                            style={[
                              styles.countBadge,
                              {
                                backgroundColor:
                                  row.totalVendors > 0 ? SERIES_COLORS.vendor : SERIES_BG.vendor,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.countBadgeText,
                                {
                                  color: row.totalVendors > 0 ? '#FFFFFF' : SERIES_COLORS.vendor,
                                },
                              ]}
                            >
                              {row.totalVendors.toLocaleString()}
                            </Text>
                          </View>
                        </View>

                        {/* Darkstore (Red) */}
                        <View style={[styles.tBadgeCell, { flex: 1 }]}>
                          <View
                            style={[
                              styles.countBadge,
                              {
                                backgroundColor:
                                  row.totalDarkstores > 0
                                    ? SERIES_COLORS.darkstore
                                    : SERIES_BG.darkstore,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.countBadgeText,
                                {
                                  color:
                                    row.totalDarkstores > 0 ? '#FFFFFF' : SERIES_COLORS.darkstore,
                                },
                              ]}
                            >
                              {row.totalDarkstores.toLocaleString()}
                            </Text>
                          </View>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            </ScrollView>

            {/* Pagination Footer */}
            <View style={styles.paginationFooter}>
              <Text style={styles.paginationInfo}>
                Showing {filteredCities.length === 0 ? 0 : (cityPage - 1) * effectiveSize + 1} to{' '}
                {Math.min(cityPage * effectiveSize, filteredCities.length)} of{' '}
                {filteredCities.length} cities
              </Text>

              <View style={styles.paginationBtns}>
                <TouchableOpacity
                  style={[styles.pageBtn, cityPage <= 1 && styles.pageBtnDisabled]}
                  onPress={() => setCityPage((p) => Math.max(1, p - 1))}
                  disabled={cityPage <= 1}
                >
                  <Text style={styles.pageBtnText}>Prev</Text>
                </TouchableOpacity>
                <Text style={styles.pageNumberText}>
                  {cityPage} / {totalPages}
                </Text>
                <TouchableOpacity
                  style={[styles.pageBtn, cityPage >= totalPages && styles.pageBtnDisabled]}
                  onPress={() => setCityPage((p) => Math.min(totalPages, p + 1))}
                  disabled={cityPage >= totalPages}
                >
                  <Text style={styles.pageBtnText}>Next</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.screenBackground,
  },
  content: {
    padding: SPACING.md,
    paddingBottom: 115,
    gap: 16,
  },
  heroBanner: {
    borderRadius: RADIUS.card,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: COLORS.softPinkGradient,
    marginBottom: 4,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.white,
  },
  heroSub: {
    fontSize: 12,
    color: '#CBD5E1',
    marginTop: 2,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryPurple,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.input,
  },
  refreshBtnText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
  },
  loadingBox: {
    paddingVertical: 64,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    color: COLORS.secondaryText,
    fontWeight: '600',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  kpiCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.card,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.lavenderBorder,
    overflow: 'hidden',
    position: 'relative',
  },
  kpiAccentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  kpiIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  kpiLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  kpiSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  graphsRow: {
    gap: 14,
  },
  graphsRowWide: {
    flexDirection: 'row',
  },
  chartCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.card,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.lavenderBorder,
  },
  chartHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  chartTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  chartIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: COLORS.mutedSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chartTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginBottom: 14,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.lavenderBorder,
  },
  legendBtnSolo: {
    backgroundColor: '#FFF1F7',
    borderColor: '#FF3B98',
  },
  legendBtnDim: {
    opacity: 0.35,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.secondaryText,
  },
  chartBody: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 215,
  },
  yAxis: {
    height: 195,
    justifyContent: 'space-between',
    paddingRight: 8,
    paddingBottom: 18,
    alignItems: 'flex-end',
  },
  yTickLabel: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  barsArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 205,
    borderLeftWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.lavenderBorder,
    paddingHorizontal: 6,
    paddingBottom: 2,
  },
  barGroup: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginHorizontal: 1,
    borderRadius: 4,
    paddingVertical: 2,
  },
  barGroupActive: {
    backgroundColor: '#F3E8FF',
  },
  barPair: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    height: 180,
  },
  navyTooltip: {
    backgroundColor: '#071B52',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
    alignSelf: 'flex-start',
  },
  navyTooltipTitle: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  navyTooltipText: {
    color: '#E2E8F0',
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
  bar: {
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  xTickLabel: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 4,
    fontWeight: '600',
  },
  axisFooter: {
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.secondaryText,
    marginTop: 6,
  },
  tableCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.card,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.lavenderBorder,
  },
  tableHeaderTop: {
    gap: 10,
    marginBottom: 12,
  },
  tableTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tableTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  summaryPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  summaryPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  summaryPillText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  tableControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  entriesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  entriesLabel: {
    fontSize: 12,
    color: COLORS.secondaryText,
    fontWeight: '600',
  },
  entryChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: COLORS.mutedSurface,
  },
  entryChipActive: {
    backgroundColor: COLORS.primaryPurple,
  },
  entryChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.secondaryText,
  },
  entryChipTextActive: {
    color: '#FFFFFF',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.lavenderBorder,
    borderRadius: RADIUS.input,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minWidth: 210,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  tHead: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.mutedSurface,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lavenderBorder,
  },
  tHeadCell: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  tTotalsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAF5FF',
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lavenderBorder,
  },
  tTotalsCell: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  tRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1EBF9',
  },
  tRowAlt: {
    backgroundColor: '#FCF9FF',
  },
  tCell: {
    fontSize: 12.5,
    color: COLORS.textPrimary,
  },
  tBadgeCell: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadge: {
    minWidth: 44,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    alignItems: 'center',
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  emptyRow: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  emptyRowText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  paginationFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 12,
  },
  paginationInfo: {
    fontSize: 12,
    color: COLORS.secondaryText,
    fontWeight: '600',
  },
  paginationBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pageBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: COLORS.mutedSurface,
  },
  pageBtnDisabled: {
    opacity: 0.45,
  },
  pageBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryPurple,
  },
  pageNumberText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
});
