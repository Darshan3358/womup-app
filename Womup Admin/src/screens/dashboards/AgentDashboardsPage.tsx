import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  useWindowDimensions,
} from 'react-native';
import Svg, { Path, Circle, Line as SvgLine, G } from 'react-native-svg';
import {
  Search,
  RotateCcw,
  Wallet,
  IndianRupee,
  ArrowDownLeft,
  CheckCircle2,
  Calendar,
  Target,
  Store,
  UserPlus,
  TrendingUp,
  Award,
  Info,
} from 'lucide-react-native';
import { ApiService } from '../../services/api';
import { DatePickerInput } from '../../components/common/DatePickerInput';

const BRAND = {
  pink: '#FF3B98',
  softPinkBg: '#FFF1F7',
  navy: '#071B52',
  navyDark: '#0F172A',
  indigo: '#4F46E5',
  violet: '#7C3AED',
  green: '#10B981',
  greenDark: '#059669',
  amber: '#F59E0B',
  red: '#EF4444',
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

export const AgentDashboardsPage: React.FC = () => {
  const { width } = useWindowDimensions();
  const isWide = width >= 960;

  const [country, setCountry] = useState('All Countries');
  const [stateFilter, setStateFilter] = useState('All States');
  const [city, setCity] = useState('All Cities');
  const [agentQuery, setAgentQuery] = useState('');
  const [startDate, setStartDate] = useState('01-12-2026');
  const [endDate, setEndDate] = useState('26-12-2026');

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any | null>(null);
  const [notFound, setNotFound] = useState(false);

  const handleSearch = async () => {
    const q = agentQuery.trim();
    if (!q) {
      setData(null);
      setNotFound(false);
      return;
    }
    setLoading(true);
    setNotFound(false);
    try {
      const res = await ApiService.getAgentDashboard({
        agentQuery: q,
        city,
        state: stateFilter,
        startDate,
        endDate,
      });
      if (res?.found && res?.agent) {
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
    setAgentQuery('');
    setStartDate('01-12-2026');
    setEndDate('26-12-2026');
    setData(null);
    setNotFound(false);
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
                      <Circle
                        key={i}
                        cx={getX(i)}
                        cy={getY(v)}
                        r={3}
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

  const renderGroupedBarChart = (
    title: string,
    items: { label: string; target: number; achieved: number }[],
    targetColor: string,
    achievedColor: string,
  ) => {
    const maxVal = Math.max(1, ...items.flatMap((i) => [i.target, i.achieved]));
    return (
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: targetColor }]} />
            <Text style={styles.legendText}>Target</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: achievedColor }]} />
            <Text style={styles.legendText}>Achieved</Text>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, width: '100%' }}>
          <View style={[styles.barRow, { flex: 1, width: '100%' }]}>
            {items.map((m) => (
              <View key={m.label} style={styles.barGroup}>
                <View style={styles.barPair}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: Math.max(m.target > 0 ? 4 : 0, (m.target / maxVal) * 130),
                        backgroundColor: targetColor,
                      },
                    ]}
                  />
                  <View
                    style={[
                      styles.bar,
                      {
                        height: Math.max(m.achieved > 0 ? 4 : 0, (m.achieved / maxVal) * 130),
                        backgroundColor: achievedColor,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.xTick}>{m.label}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      </View>
    );
  };

  const kpis = data?.kpis;
  const kpiCards = kpis
    ? [
        { label: 'Agent Wallet', value: formatInr(kpis.agentWallet), accent: BRAND.pink, tint: BRAND.softPinkBg, Icon: Wallet },
        { label: 'Collections Amount', value: formatInr(kpis.collectionsAmount), accent: BRAND.indigo, tint: '#EEF2FF', Icon: IndianRupee },
        { label: 'Vendor Collections', value: formatInr(kpis.vendorCollections), accent: BRAND.green, tint: '#ECFDF5', Icon: ArrowDownLeft },
        { label: 'Admin Collections', value: formatInr(kpis.adminCollections), accent: BRAND.navy, tint: '#E2E8F0', Icon: CheckCircle2 },
        { label: 'Daily Vendor Target', value: String(kpis.dailyVendorTarget), accent: BRAND.amber, tint: '#FEF3C7', Icon: Calendar },
        { label: 'Daily Customer Target', value: String(kpis.dailyCustomerTarget), accent: BRAND.amber, tint: '#FEF3C7', Icon: Calendar },
        { label: 'Total Target Vendor', value: String(kpis.totalTargetVendor), sub: `Achieved: ${kpis.achievedVendor}`, accent: BRAND.violet, tint: '#F3E8FF', Icon: Target },
        { label: 'Total Target Customer', value: String(kpis.totalTargetCustomer), sub: `Achieved: ${kpis.achievedCustomer}`, accent: BRAND.violet, tint: '#F3E8FF', Icon: Target },
        { label: 'New Vendors', value: String(kpis.newVendors), accent: BRAND.green, tint: '#ECFDF5', Icon: Store },
        { label: 'New Customers', value: String(kpis.newCustomers), accent: BRAND.pink, tint: BRAND.softPinkBg, Icon: UserPlus },
        { label: 'Vendor Achievement', value: `${kpis.vendorAchievementPct}%`, accent: BRAND.greenDark, tint: '#D1FAE5', Icon: TrendingUp },
        { label: 'Customer Achievement', value: `${kpis.customerAchievementPct}%`, accent: BRAND.pink, tint: BRAND.softPinkBg, Icon: Award },
      ]
    : [];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View>
        <Text style={styles.pageEyebrow}>AGENT DASHBOARD</Text>
        <Text style={styles.pageTitle}>Agent Dashboards</Text>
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
              Agent Code / Mobile <Text style={{ color: BRAND.red }}>*</Text>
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

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={BRAND.pink} />
          <Text style={styles.loadingText}>Loading Agent Dashboard...</Text>
        </View>
      ) : !data?.agent ? (
        <View style={styles.infoBanner}>
          <Info size={16} color={BRAND.indigo} />
          <Text style={styles.infoBannerText}>
            {notFound
              ? 'No agent found with that code or mobile. Please check and try again.'
              : 'Please enter an agent code or mobile to view the dashboard.'}
          </Text>
        </View>
      ) : (
        <>
          {/* Agent Identity Strip */}
          <View style={styles.identityStrip}>
            <View>
              <Text style={styles.agentName}>{data.agent.name}</Text>
              <Text style={styles.agentMeta}>
                Code: {data.agent.code}   •   Mobile: {data.agent.mobile}
              </Text>
            </View>
            <Text style={styles.periodText}>Period: {data.agent.periodLabel}</Text>
          </View>

          {/* 12 KPI Cards (WOMART Brand Accents) */}
          <View style={styles.kpiGrid}>
            {kpiCards.map((c) => {
              const IconComp = c.Icon;
              return (
                <View
                  key={c.label}
                  style={[styles.kpiCard, { width: isWide ? '24%' : '48.2%' }]}
                >
                  <View style={[styles.kpiLeftBar, { backgroundColor: c.accent }]} />
                  <View style={styles.kpiTop}>
                    <View style={[styles.kpiIcon, { backgroundColor: c.tint }]}>
                      <IconComp size={18} color={c.accent} />
                    </View>
                    <Text style={styles.kpiVal}>{c.value}</Text>
                  </View>
                  <Text style={styles.kpiLbl}>{c.label}</Text>
                  {c.sub ? (
                    <View style={styles.kpiSubPill}>
                      <Text style={styles.kpiSubText}>{c.sub}</Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>

          {/* 5 Charts */}
          {renderLineChart(
            `Monthly Collection (${new Date().getFullYear()})`,
            [
              {
                name: 'Monthly Collection',
                color: BRAND.pink,
                values: (data.charts?.monthlyCollection || []).map((m: any) => m.amount),
                fill: true,
              },
            ],
            (data.charts?.monthlyCollection || []).map((m: any) => m.label),
          )}

          {renderLineChart(
            `Daily Vendor & Customer Achievement (${data.agent.periodLabel})`,
            [
              {
                name: 'Vendor Achievement',
                color: BRAND.amber,
                values: (data.charts?.dailyAchievement || []).map((d: any) => d.vendorAchieved),
              },
              {
                name: 'Customer Achievement',
                color: BRAND.indigo,
                values: (data.charts?.dailyAchievement || []).map((d: any) => d.customerAchieved),
              },
            ],
            (data.charts?.dailyAchievement || []).map((d: any) => d.label),
          )}

          {renderGroupedBarChart(
            `Monthly Customer Target vs Achievement (${new Date().getFullYear()})`,
            data.charts?.monthlyCustomerTarget || [],
            '#F472B6',
            BRAND.indigo,
          )}

          {renderGroupedBarChart(
            `Monthly Vendor Target vs Achievement (${new Date().getFullYear()})`,
            data.charts?.monthlyVendorTarget || [],
            BRAND.amber,
            BRAND.green,
          )}

          {renderLineChart(
            `Monthly Total Transaction Collection (${new Date().getFullYear()})`,
            [
              {
                name: 'Total Collection (₹)',
                color: BRAND.green,
                values: (data.charts?.monthlyTxCollection || []).map((m: any) => m.amount),
                fill: true,
              },
            ],
            (data.charts?.monthlyTxCollection || []).map((m: any) => m.label),
          )}

          {/* Table 1: Transaction List */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Transaction List</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={{ flexGrow: 1, width: '100%' }} style={{ marginTop: 10 }}>
              <View style={{ minWidth: 880, width: '100%', flex: 1 }}>
                <View style={styles.tHead}>
                  {['ID', 'Date', 'Agent', 'Amount', 'Agent Amount', 'Vendor Amount', 'Customer Amount', 'Agent %', 'Remark', 'Available Balance'].map((h) => (
                    <Text key={h} style={[styles.tHeadCell, { flex: 1 }]}>{h}</Text>
                  ))}
                </View>
                {(data.tables?.transactions || []).length === 0 ? (
                  <Text style={styles.emptyTableText}>No transactions found</Text>
                ) : (
                  data.tables.transactions.map((t: any, idx: number) => (
                    <View key={idx} style={styles.tRow}>
                      <Text style={[styles.tCell, { flex: 1 }]}>{t.id}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{t.date}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{t.agent}</Text>
                      <Text style={[styles.tCell, { flex: 1, fontWeight: '700' }]}>{formatInr(t.amount)}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{formatInr(t.agentAmount)}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{formatInr(t.vendorAmount)}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{formatInr(t.customerAmount)}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{t.agentPct}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{t.remark}</Text>
                      <Text style={[styles.tCell, { flex: 1, fontWeight: '700', color: BRAND.navy }]}>{formatInr(t.availableBalance)}</Text>
                    </View>
                  ))
                )}
              </View>
            </ScrollView>
          </View>

          {/* Table 2: Collection List */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Collection List</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={{ flexGrow: 1, width: '100%' }} style={{ marginTop: 10 }}>
              <View style={{ minWidth: 1050, width: '100%', flex: 1 }}>
                <View style={styles.tHead}>
                  {['ID', 'Date', 'Time', 'Agent', 'Vendor', 'Amount', 'Tokens', 'Payment Type', 'Status', 'Collected Amount', 'Collected By', 'Remark', 'Image', 'Admin Remark'].map((h) => (
                    <Text key={h} style={[styles.tHeadCell, { flex: 1 }]}>{h}</Text>
                  ))}
                </View>
                {(data.tables?.collections || []).length === 0 ? (
                  <Text style={styles.emptyTableText}>No collections found for this agent in the selected period.</Text>
                ) : (
                  data.tables.collections.map((c: any, idx: number) => (
                    <View key={idx} style={styles.tRow}>
                      <Text style={[styles.tCell, { flex: 1 }]}>{c.id}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{c.date}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{c.time}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{c.agent}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{c.vendor}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{formatInr(c.amount)}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{c.tokens}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{c.paymentType}</Text>
                      <Text style={[styles.tCell, { flex: 1, fontWeight: '700' }]}>{c.status}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{formatInr(c.collectedAmount)}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{c.collectedBy}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{c.remark}</Text>
                      <View style={{ flex: 1 }}>
                        {c.image ? <Image source={{ uri: c.image }} style={styles.thumb} /> : <Text style={styles.tCell}>-</Text>}
                      </View>
                      <Text style={[styles.tCell, { flex: 1 }]}>{c.adminRemark}</Text>
                    </View>
                  ))
                )}
              </View>
            </ScrollView>
          </View>

          {/* Table 3: Target Details */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Target Details</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={{ flexGrow: 1, width: '100%' }} style={{ marginTop: 10 }}>
              <View style={{ minWidth: 780, width: '100%', flex: 1 }}>
                <View style={styles.tHead}>
                  {['Date', 'Vendor Target', 'Vendor Achieved', 'Vendor %', 'Customer Target', 'Customer Achieved', 'Customer %', 'Status'].map((h) => (
                    <Text key={h} style={[styles.tHeadCell, { flex: 1 }]}>{h}</Text>
                  ))}
                </View>
                {(data.tables?.targetDetails || []).map((td: any, idx: number) => (
                  <View key={idx} style={styles.tRow}>
                    <Text style={[styles.tCell, { flex: 1 }]}>{td.date}</Text>
                    <Text style={[styles.tCell, { flex: 1 }]}>{td.vendorTarget}</Text>
                    <Text style={[styles.tCell, { flex: 1 }]}>{td.vendorAchieved}</Text>
                    <View style={{ flex: 1 }}>
                      <View style={[styles.pctPill, { backgroundColor: td.vendorPct > 0 ? '#DCFCE7' : '#FEE2E2' }]}>
                        <Text style={[styles.pctText, { color: td.vendorPct > 0 ? BRAND.greenDark : BRAND.red }]}>{td.vendorPct}%</Text>
                      </View>
                    </View>
                    <Text style={[styles.tCell, { flex: 1 }]}>{td.customerTarget}</Text>
                    <Text style={[styles.tCell, { flex: 1 }]}>{td.customerAchieved}</Text>
                    <View style={{ flex: 1 }}>
                      <View style={[styles.pctPill, { backgroundColor: td.customerPct > 0 ? '#DCFCE7' : '#FEE2E2' }]}>
                        <Text style={[styles.pctText, { color: td.customerPct > 0 ? BRAND.greenDark : BRAND.red }]}>{td.customerPct}%</Text>
                      </View>
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={[styles.pctPill, { backgroundColor: td.status === 'Achieved' ? '#DCFCE7' : '#FEF3C7' }]}>
                        <Text style={[styles.pctText, { color: td.status === 'Achieved' ? BRAND.greenDark : '#B45309' }]}>{td.status}</Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>

          {/* Table 4: Customers */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Customers</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={{ flexGrow: 1, width: '100%' }} style={{ marginTop: 10 }}>
              <View style={{ minWidth: 680, width: '100%', flex: 1 }}>
                <View style={styles.tHead}>
                  <Text style={[styles.tHeadCell, { width: 80 }]}>ID</Text>
                  <Text style={[styles.tHeadCell, { flex: 1.5 }]}>Name</Text>
                  <Text style={[styles.tHeadCell, { flex: 1 }]}>Mobile</Text>
                  <Text style={[styles.tHeadCell, { flex: 1 }]}>Join Date</Text>
                  <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'right' }]}>Balance</Text>
                </View>
                {(data.tables?.customers || []).length === 0 ? (
                  <Text style={styles.emptyTableText}>No customers found</Text>
                ) : (
                  data.tables.customers.map((cu: any, idx: number) => (
                    <View key={idx} style={styles.tRow}>
                      <Text style={[styles.tCell, { width: 80 }]}>{cu.id}</Text>
                      <Text style={[styles.tCell, { flex: 1.5, fontWeight: '700' }]}>{cu.name}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{cu.mobile}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{cu.joinDate}</Text>
                      <Text style={[styles.tCell, { flex: 1, textAlign: 'right', fontWeight: '700', color: BRAND.greenDark }]}>
                        {formatInr(cu.balance)}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </ScrollView>
          </View>

          {/* Table 5: Vendors */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Vendors</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={{ flexGrow: 1, width: '100%' }} style={{ marginTop: 10 }}>
              <View style={{ minWidth: 740, width: '100%', flex: 1 }}>
                <View style={styles.tHead}>
                  <Text style={[styles.tHeadCell, { width: 70 }]}>ID</Text>
                  <Text style={[styles.tHeadCell, { flex: 1.4 }]}>Firm Name</Text>
                  <Text style={[styles.tHeadCell, { flex: 1.4 }]}>Owner</Text>
                  <Text style={[styles.tHeadCell, { flex: 1 }]}>Mobile</Text>
                  <Text style={[styles.tHeadCell, { flex: 1 }]}>Join Date</Text>
                  <Text style={[styles.tHeadCell, { flex: 1, textAlign: 'right' }]}>Balance</Text>
                </View>
                {(data.tables?.vendors || []).length === 0 ? (
                  <Text style={styles.emptyTableText}>No vendors found</Text>
                ) : (
                  data.tables.vendors.map((v: any, idx: number) => (
                    <View key={idx} style={styles.tRow}>
                      <Text style={[styles.tCell, { width: 70 }]}>{v.id}</Text>
                      <Text style={[styles.tCell, { flex: 1.4, fontWeight: '700', color: BRAND.navy }]}>{v.firmName}</Text>
                      <Text style={[styles.tCell, { flex: 1.4 }]} numberOfLines={1}>{v.owner}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{v.mobile}</Text>
                      <Text style={[styles.tCell, { flex: 1 }]}>{v.joinDate}</Text>
                      <Text style={[styles.tCell, { flex: 1, textAlign: 'right', fontWeight: '700', color: BRAND.navy }]}>
                        {formatInr(v.balance)}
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
  agentName: { fontSize: 16, fontWeight: '800', color: BRAND.navy },
  agentMeta: { fontSize: 12, color: BRAND.indigo, fontWeight: '600', marginTop: 2 },
  periodText: { fontSize: 12, fontWeight: '700', color: BRAND.indigo },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  kpiCard: { backgroundColor: BRAND.surface, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: BRAND.border, position: 'relative', overflow: 'hidden' },
  kpiLeftBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  kpiTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  kpiIcon: { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  kpiVal: { fontSize: 18, fontWeight: '800', color: BRAND.navy },
  kpiLbl: { fontSize: 12, fontWeight: '700', color: BRAND.navyDark },
  kpiSubPill: { alignSelf: 'flex-start', marginTop: 4, backgroundColor: BRAND.softPinkBg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  kpiSubText: { fontSize: 10.5, fontWeight: '700', color: BRAND.pink },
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
  tHead: { flexDirection: 'row', backgroundColor: BRAND.softPinkBg, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 8, borderBottomWidth: 1, borderBottomColor: BRAND.border },
  tHeadCell: { fontSize: 11.5, fontWeight: '800', color: BRAND.navy },
  tRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: BRAND.border },
  tCell: { fontSize: 12, color: BRAND.navyDark },
  emptyTableText: { textAlign: 'center', paddingVertical: 20, fontSize: 12.5, color: BRAND.muted, fontWeight: '600' },
  thumb: { width: 28, height: 28, borderRadius: 4 },
  pctPill: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  pctText: { fontSize: 11, fontWeight: '800' },
});
