import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import { Search, Trophy, TrendingUp, BarChart3, PieChart } from 'lucide-react-native';
import { ApiService } from '../../services/api';

export const FinancialReportSection: React.FC = () => {
  const [country, setCountry] = useState('All Countries');
  const [stateFilter, setStateFilter] = useState('All States');
  const [city, setCity] = useState('All Cities');
  const [vendorQuery, setVendorQuery] = useState('');
  const [startDate, setStartDate] = useState('01-12-2026');
  const [endDate, setEndDate] = useState('16-12-2026');

  const [metrics, setMetrics] = useState({
    pointsPurchaseInr: 0,
    pointsPurchasePts: 0,
    successfulPurchases: 0,
    failedPurchases: 0,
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

  const [topCustomers, setTopCustomers] = useState<any[]>([]);

  const fetchFinancialReport = useCallback(async () => {
    try {
      const res: any = await (ApiService as any).request?.('/admin/financial-report').catch(() => null);
      const d = res?.data || res || {};
      if (d.metrics) setMetrics((prev) => ({ ...prev, ...d.metrics }));
      if (Array.isArray(d.topCustomers)) setTopCustomers(d.topCustomers);
    } catch {
      // keep defaults
    }
  }, []);

  useEffect(() => {
    fetchFinancialReport();
  }, [fetchFinancialReport]);

  const handleReset = () => {
    setCountry('All Countries');
    setStateFilter('All States');
    setCity('All Cities');
    setVendorQuery('');
    setStartDate('01-12-2026');
    setEndDate('16-12-2026');
  };

  const kpiCards = [
    { label: 'Points Purchase (INR)', value: `₹${metrics.pointsPurchaseInr.toFixed(2)}`, sub: `${metrics.pointsPurchasePts.toFixed(2)} points`, bg: '#F59E0B' },
    { label: 'Successful Purchases', value: String(metrics.successfulPurchases), sub: '₹0.00 avg', bg: '#1E3A8A' },
    { label: 'Failed Purchases', value: String(metrics.failedPurchases), sub: '₹0.00 | 0.00 points', bg: '#EF4444' },
    { label: 'Monthly Credits', value: `₹${metrics.monthlyCredits.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, bg: '#6366F1' },
    { label: 'Customer Referral Points', value: `₹${metrics.customerReferralPoints.toFixed(2)}`, bg: '#9333EA' },
    { label: 'Agent Referral Points', value: `₹${metrics.agentReferralPoints.toFixed(2)}`, bg: '#7E22CE' },
    { label: 'Total Allocated Points', value: `₹${metrics.totalAllocatedPoints.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, bg: '#10B981' },
    { label: 'Vendor Outstanding', value: `₹${metrics.vendorOutstanding.toFixed(2)}`, sub: `Token ₹${metrics.vendorOutstandingToken.toFixed(2)} • Discount ₹${metrics.vendorOutstandingDiscount.toFixed(2)}`, bg: '#84CC16' },
    { label: 'Vendor Collections', value: `₹${metrics.vendorCollections.toFixed(2)}`, bg: '#3B82F6' },
    { label: 'Total Collection', value: `₹${metrics.totalCollection.toFixed(2)}`, bg: '#0EA5E9' },
    { label: 'Total Shopping Amount', value: `₹${metrics.totalShoppingAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, bg: '#1D4ED8' },
    { label: 'Points Used', value: `₹${metrics.pointsUsed.toFixed(2)}`, bg: '#F59E0B' },
    { label: 'Gross Profit', value: `₹${metrics.grossProfit.toFixed(2)}`, bg: '#0D9488' },
  ];

  return (
    <View style={styles.wrapper}>
      <Text style={styles.heading}>Financial Report Dashboard</Text>

      {/* Filter Bar */}
      <View style={styles.filterCard}>
        <View style={styles.filterRow}>
          <View style={styles.filterField}>
            <Text style={styles.filterLabel}>Country</Text>
            <TextInput style={styles.filterInput} value={country} onChangeText={setCountry} />
          </View>
          <View style={styles.filterField}>
            <Text style={styles.filterLabel}>State</Text>
            <TextInput style={styles.filterInput} value={stateFilter} onChangeText={setStateFilter} />
          </View>
          <View style={styles.filterField}>
            <Text style={styles.filterLabel}>City</Text>
            <TextInput style={styles.filterInput} value={city} onChangeText={setCity} />
          </View>
          <View style={styles.filterField}>
            <Text style={styles.filterLabel}>Vendor Code / Mobile</Text>
            <TextInput
              style={styles.filterInput}
              placeholder="Search by code or mobile"
              placeholderTextColor="#94A3B8"
              value={vendorQuery}
              onChangeText={setVendorQuery}
            />
          </View>
          <View style={styles.filterField}>
            <Text style={styles.filterLabel}>Start Date</Text>
            <TextInput style={styles.filterInput} value={startDate} onChangeText={setStartDate} />
          </View>
          <View style={styles.filterField}>
            <Text style={styles.filterLabel}>End Date</Text>
            <TextInput style={styles.filterInput} value={endDate} onChangeText={setEndDate} />
          </View>
          <TouchableOpacity style={styles.searchBtn} onPress={fetchFinancialReport}>
            <Search size={14} color="#FFFFFF" />
            <Text style={styles.searchBtnText}>Search</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.resetBtn} onPress={handleReset}>
            <Text style={styles.resetBtnText}>Reset</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 13 Financial KPI Cards */}
      <View style={styles.cardsGrid}>
        {kpiCards.map((c) => (
          <View key={c.label} style={[styles.kpiCard, { backgroundColor: c.bg }]}>
            <Text style={styles.kpiValue}>{c.value}</Text>
            <Text style={styles.kpiLabel}>{c.label}</Text>
            {c.sub ? <Text style={styles.kpiSub}>{c.sub}</Text> : null}
          </View>
        ))}
      </View>

      {/* Top Customers by Points Purchase */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Trophy size={16} color="#0F172A" />
          <Text style={styles.sectionTitle}>Top Customers by Points Purchase</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={{ minWidth: 820 }}>
            <View style={[styles.tableRow, styles.tableHeader]}>
              <Text style={[styles.cell, { width: 60 }, styles.headerText]}>Rank</Text>
              <Text style={[styles.cell, { width: 160 }, styles.headerText]}>Customer Name</Text>
              <Text style={[styles.cell, { width: 100 }, styles.headerText]}>Code</Text>
              <Text style={[styles.cell, { width: 110 }, styles.headerText]}>Mobile</Text>
              <Text style={[styles.cell, { width: 90 }, styles.headerText]}>Purchases</Text>
              <Text style={[styles.cell, { width: 100 }, styles.headerText]}>Total Points</Text>
              <Text style={[styles.cell, { width: 100 }, styles.headerText]}>Total INR</Text>
              <Text style={[styles.cell, { width: 110 }, styles.headerText]}>Avg/Transaction</Text>
            </View>
            {topCustomers.length === 0 ? (
              <Text style={styles.emptyText}>No points purchase data available for selected period</Text>
            ) : (
              topCustomers.map((tc, idx) => (
                <View key={tc.id || idx} style={styles.tableRow}>
                  <Text style={[styles.cell, { width: 60 }, styles.cellText]}>{idx + 1}</Text>
                  <Text style={[styles.cell, { width: 160 }, styles.cellTextBold]}>{tc.name}</Text>
                  <Text style={[styles.cell, { width: 100 }, styles.cellText]}>{tc.code}</Text>
                  <Text style={[styles.cell, { width: 110 }, styles.cellText]}>{tc.mobile}</Text>
                  <Text style={[styles.cell, { width: 90 }, styles.cellText]}>{tc.purchases}</Text>
                  <Text style={[styles.cell, { width: 100 }, styles.cellText]}>{tc.totalPoints}</Text>
                  <Text style={[styles.cell, { width: 100 }, styles.cellTextBold]}>₹{tc.totalInr}</Text>
                  <Text style={[styles.cell, { width: 110 }, styles.cellText]}>₹{tc.avg}</Text>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </View>

      {/* Analytics Placeholders */}
      <View style={styles.chartsGrid}>
        {[
          { title: 'Points Purchase Analytics', sub: 'Full year 2026 (Jan - Dec) | Successful purchases only', Icon: TrendingUp },
          { title: 'Points Purchase Status Distribution', sub: `Selected date range (${startDate} to ${endDate})`, Icon: PieChart },
          { title: 'Revenue Analytics', sub: 'Full year 2026 (Jan - Dec) | Shopping, Collections & Points Used', Icon: BarChart3 },
          { title: 'Daily Gross Profit', sub: 'Month of selected Start Date', Icon: TrendingUp },
          { title: 'Daily Vendor Collections', sub: 'Month of selected Start Date', Icon: BarChart3 },
          { title: 'Monthly Gross Profit vs Vendor Collections', sub: 'Full year 2026 (12 months)', Icon: TrendingUp },
        ].map((chart) => {
          const IconComp = chart.Icon;
          return (
            <View key={chart.title} style={styles.chartCard}>
              <View style={styles.sectionHeader}>
                <IconComp size={15} color="#0F172A" />
                <Text style={styles.chartTitle}>{chart.title}</Text>
              </View>
              <View style={styles.dataSourceBanner}>
                <Text style={styles.dataSourceText}>Data Source: {chart.sub}</Text>
              </View>
              <Text style={styles.emptyText}>Chart ready — awaiting live series data</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { marginTop: 22, gap: 14 },
  heading: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  filterCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' },
  filterField: { flex: 1, minWidth: 130 },
  filterLabel: { fontSize: 11, fontWeight: '700', color: '#475569', marginBottom: 4 },
  filterInput: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12, color: '#0F172A', backgroundColor: '#F8FAFC' },
  searchBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#2563EB', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  searchBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  resetBtn: { backgroundColor: '#F3E8FF', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  resetBtnText: { color: '#7E22CE', fontSize: 12, fontWeight: '700' },
  cardsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { flex: 1, minWidth: 165, borderRadius: 12, padding: 14 },
  kpiValue: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
  kpiLabel: { fontSize: 11, color: 'rgba(255,255,255,0.92)', fontWeight: '600', marginTop: 3 },
  kpiSub: { fontSize: 10, color: 'rgba(255,255,255,0.85)', marginTop: 4 },
  sectionCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  tableRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F1F5F9', paddingVertical: 8 },
  tableHeader: { backgroundColor: '#F8FAFC', borderBottomColor: '#E2E8F0' },
  cell: { paddingHorizontal: 6 },
  headerText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  cellText: { fontSize: 12, color: '#334155' },
  cellTextBold: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  emptyText: { textAlign: 'center', paddingVertical: 18, fontSize: 12, color: '#64748B' },
  chartsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  chartCard: { flex: 1, minWidth: 280, backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  chartTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  dataSourceBanner: { backgroundColor: '#EFF6FF', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 8 },
  dataSourceText: { fontSize: 11, color: '#1D4ED8', fontWeight: '600' },
});
