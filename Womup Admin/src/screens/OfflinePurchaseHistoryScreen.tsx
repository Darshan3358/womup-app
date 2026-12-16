import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Search, RefreshCw, Store, Calendar } from 'lucide-react-native';
import { COLORS } from '../theme/colors';
import { ApiService } from '../services/api';

interface OfflinePurchaseItem {
  id: string;
  vendorName: string;
  vendorCode: string;
  vendorPhone: string;
  category: string;
  amount: number;
  customerDiscountAmt: number;
  customerDiscountPct: number;
  customerPaid: number;
  vendorPayable: number;
  vendorPct: number;
  vendorAmount: number;
  adminAmount: number;
  customerName?: string;
  customerPhone?: string;
  paymentMethod?: string;
  createdAt?: string;
}

export const OfflinePurchaseHistoryScreen: React.FC = () => {
  const [items, setItems] = useState<OfflinePurchaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchHistory = useCallback(async () => {
    try {
      const res: any = await (ApiService as any).request?.('/admin/offline-purchases').catch(() => null);
      const rawList = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      const mapped: OfflinePurchaseItem[] = rawList.map((r: any, idx: number) => ({
        id: r._id || r.id || String(idx),
        vendorName: r.vendorName || r.storeName || r.vendor?.storeName || 'Unknown Vendor',
        vendorCode: r.vendorCode || r.vendor?.vendorCode || 'N/A',
        vendorPhone: r.vendorPhone || r.vendor?.phone || '',
        category: r.category || r.businessCategory || r.vendor?.category || 'General',
        amount: Number(r.amount || r.totalAmount || 0),
        customerDiscountAmt: Number(r.customerDiscountAmt || r.discountAmount || 0),
        customerDiscountPct: Number(r.customerDiscountPct || r.discountPercent || 0),
        customerPaid: Number(r.customerPaid || r.paidAmount || 0),
        vendorPayable: Number(r.vendorPayable || 0),
        vendorPct: Number(r.vendorPct || r.commissionPercent || 0),
        vendorAmount: Number(r.vendorAmount || 0),
        adminAmount: Number(r.adminAmount || r.adminCommission || 0),
        customerName: r.customerName || r.user?.fullName || '',
        customerPhone: r.customerPhone || r.user?.phoneNumber || '',
        paymentMethod: r.paymentMethod || 'QR',
        createdAt: r.createdAt || r.date || '',
      }));
      setItems(mapped);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const filtered = items.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.vendorName.toLowerCase().includes(q) ||
      item.vendorCode.toLowerCase().includes(q) ||
      item.vendorPhone.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      (item.customerName || '').toLowerCase().includes(q)
    );
  });

  const totalAmount = filtered.reduce((sum, i) => sum + i.amount, 0);
  const totalCustomerPaid = filtered.reduce((sum, i) => sum + i.customerPaid, 0);
  const totalVendorAmount = filtered.reduce((sum, i) => sum + i.vendorAmount, 0);
  const totalAdminAmount = filtered.reduce((sum, i) => sum + i.adminAmount, 0);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            fetchHistory();
          }}
        />
      }
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Offline Purchase History</Text>
          <Text style={styles.subtitle}>
            In-store QR & offline vendor transactions with discount & commission breakdown
          </Text>
        </View>
        <TouchableOpacity style={styles.refreshBtn} onPress={fetchHistory}>
          <RefreshCw size={15} color="#FFFFFF" />
          <Text style={styles.refreshBtnText}>Refresh</Text>
        </TouchableOpacity>
      </View>

      {/* Summary KPIs */}
      <View style={styles.kpiRow}>
        <View style={[styles.kpiCard, { borderLeftColor: '#2563EB' }]}>
          <Text style={styles.kpiLabel}>Total Bill Amount</Text>
          <Text style={styles.kpiValue}>₹{totalAmount.toFixed(2)}</Text>
        </View>
        <View style={[styles.kpiCard, { borderLeftColor: '#16A34A' }]}>
          <Text style={styles.kpiLabel}>Customer Paid</Text>
          <Text style={styles.kpiValue}>₹{totalCustomerPaid.toFixed(2)}</Text>
        </View>
        <View style={[styles.kpiCard, { borderLeftColor: '#9333EA' }]}>
          <Text style={styles.kpiLabel}>Vendor Amount</Text>
          <Text style={styles.kpiValue}>₹{totalVendorAmount.toFixed(2)}</Text>
        </View>
        <View style={[styles.kpiCard, { borderLeftColor: '#EA580C' }]}>
          <Text style={styles.kpiLabel}>Admin Amount</Text>
          <Text style={styles.kpiValue}>₹{totalAdminAmount.toFixed(2)}</Text>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchBox}>
        <Search size={16} color={COLORS.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by vendor name, code, phone, category, or customer..."
          placeholderTextColor={COLORS.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Table */}
      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.purple} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.centerBox}>
          <Store size={36} color={COLORS.textMuted} />
          <Text style={styles.emptyText}>No offline purchase records found</Text>
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator style={styles.tableScroll}>
          <View style={styles.table}>
            {/* Table Header */}
            <View style={[styles.tableRow, styles.tableHeader]}>
              <Text style={[styles.cell, styles.colVendor, styles.headerText]}>Vendor</Text>
              <Text style={[styles.cell, styles.colCategory, styles.headerText]}>Category</Text>
              <Text style={[styles.cell, styles.colNum, styles.headerText]}>Amount</Text>
              <Text style={[styles.cell, styles.colNum, styles.headerText]}>Customer Discount Amt</Text>
              <Text style={[styles.cell, styles.colNum, styles.headerText]}>Customer Discount %</Text>
              <Text style={[styles.cell, styles.colNum, styles.headerText]}>Customer Paid</Text>
              <Text style={[styles.cell, styles.colNum, styles.headerText]}>Vendor Payable</Text>
              <Text style={[styles.cell, styles.colNum, styles.headerText]}>Vendor %</Text>
              <Text style={[styles.cell, styles.colNum, styles.headerText]}>Vendor Amount</Text>
              <Text style={[styles.cell, styles.colNum, styles.headerText]}>Admin Amount</Text>
              <Text style={[styles.cell, styles.colExtra, styles.headerText]}>Customer / Method</Text>
              <Text style={[styles.cell, styles.colExtra, styles.headerText]}>Date</Text>
            </View>

            {/* Table Rows */}
            {filtered.map((item) => (
              <View key={item.id} style={styles.tableRow}>
                <View style={[styles.cell, styles.colVendor]}>
                  <Text style={styles.vendorName}>{item.vendorName}</Text>
                  <Text style={styles.vendorSub}>Code: {item.vendorCode}</Text>
                  {item.vendorPhone ? <Text style={styles.vendorSub}>{item.vendorPhone}</Text> : null}
                </View>
                <Text style={[styles.cell, styles.colCategory, styles.cellText]}>{item.category}</Text>
                <Text style={[styles.cell, styles.colNum, styles.cellText]}>{item.amount.toFixed(2)}</Text>
                <Text style={[styles.cell, styles.colNum, styles.cellText]}>{item.customerDiscountAmt.toFixed(2)}</Text>
                <Text style={[styles.cell, styles.colNum, styles.cellText]}>{item.customerDiscountPct.toFixed(2)}%</Text>
                <Text style={[styles.cell, styles.colNum, styles.cellTextBold]}>{item.customerPaid.toFixed(2)}</Text>
                <Text style={[styles.cell, styles.colNum, styles.cellText]}>{item.vendorPayable.toFixed(2)}</Text>
                <Text style={[styles.cell, styles.colNum, styles.cellText]}>{item.vendorPct.toFixed(2)}%</Text>
                <Text style={[styles.cell, styles.colNum, styles.cellTextBold]}>{item.vendorAmount.toFixed(2)}</Text>
                <Text style={[styles.cell, styles.colNum, styles.cellTextBold]}>{item.adminAmount.toFixed(2)}</Text>
                <View style={[styles.cell, styles.colExtra]}>
                  <Text style={styles.cellText}>{item.customerName || 'Walk-in'}</Text>
                  <Text style={styles.vendorSub}>{item.paymentMethod || 'QR'}</Text>
                </View>
                <Text style={[styles.cell, styles.colExtra, styles.vendorSub]}>
                  {item.createdAt ? new Date(item.createdAt).toLocaleString('en-IN') : 'N/A'}
                </Text>
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 40 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    gap: 12,
  },
  title: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#2563EB',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  refreshBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  kpiCard: {
    flex: 1,
    minWidth: 150,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  kpiLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  kpiValue: { fontSize: 16, fontWeight: '800', color: '#0F172A', marginTop: 4 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 14,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A' },
  centerBox: { paddingVertical: 50, alignItems: 'center', gap: 10 },
  emptyText: { fontSize: 14, color: '#64748B', fontWeight: '600' },
  tableScroll: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  table: { minWidth: 1280 },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  tableHeader: { backgroundColor: '#F8FAFC', borderBottomColor: '#E2E8F0' },
  cell: { paddingHorizontal: 6 },
  colVendor: { width: 190 },
  colCategory: { width: 150 },
  colNum: { width: 110 },
  colExtra: { width: 130 },
  headerText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  vendorName: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  vendorSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  cellText: { fontSize: 12, color: '#334155' },
  cellTextBold: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
});
