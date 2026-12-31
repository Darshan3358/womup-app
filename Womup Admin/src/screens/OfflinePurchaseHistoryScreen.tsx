import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Platform,
} from 'react-native';
import { Search, RefreshCw, RotateCcw, Download, Printer, Copy, X } from 'lucide-react-native';
import { NEST_API_BASE_URL } from '../services/api';

const PAGE_SIZES = [10, 25, 50, 100, 9999] as const;

export const OfflinePurchaseHistoryScreen: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  // Top filter bar (matching screenshot)
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [referrerFilter, setReferrerFilter] = useState('');
  const [vendorFilter, setVendorFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All Categories');
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);

  // Table controls
  const [searchQuery, setSearchQuery] = useState('');
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState(1);
  const [selectedTx, setSelectedTx] = useState<any | null>(null);

  useEffect(() => {
    fetch(`${NEST_API_BASE_URL}/admin/business-categories`)
      .then((r) => r.json())
      .then((res) => {
        const raw = Array.isArray(res?.data) ? res.data : [];
        const names = raw.filter((c: any) => c && c.isActive !== false && c.name).map((c: any) => String(c.name));
        setCategories(names);
      })
      .catch(() => {});
  }, []);

  const fetchHistory = useCallback(async (opts?: { reset?: boolean }) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (!opts?.reset) {
        if (startDate.trim()) qs.append('startDate', startDate.trim());
        if (endDate.trim()) qs.append('endDate', endDate.trim());
        if (referrerFilter.trim()) qs.append('referrer', referrerFilter.trim());
        if (vendorFilter.trim()) qs.append('vendor', vendorFilter.trim());
        if (categoryFilter && categoryFilter !== 'All Categories') qs.append('category', categoryFilter);
      }
      const res = await fetch(`${NEST_API_BASE_URL}/admin/offline-purchases?${qs.toString()}`);
      const data = await res.json();
      const list = Array.isArray(data?.transactions) ? data.transactions : Array.isArray(data?.data) ? data.data : [];
      setItems(list);
      setPage(1);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, referrerFilter, vendorFilter, categoryFilter]);

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleReset = () => {
    setStartDate('');
    setEndDate('');
    setReferrerFilter('');
    setVendorFilter('');
    setCategoryFilter('All Categories');
    setSearchQuery('');
    fetchHistory({ reset: true });
  };

  const filtered = items.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return [
      item.orderNumber,
      item.vendorName,
      item.vendorCode,
      item.vendorPhone,
      item.vendorCategory,
      item.customerName,
      item.customerCode,
      item.customerPhone,
    ].some((v) => String(v || '').toLowerCase().includes(q));
  });

  const totalPages = pageSize >= 9999 ? 1 : Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = pageSize >= 9999 ? filtered : filtered.slice((page - 1) * pageSize, page * pageSize);

  const fmtDateOnly = (raw: string | null) => {
    if (!raw) return '-';
    const d = new Date(raw);
    if (isNaN(d.getTime())) return '-';
    return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
  };

  const fmtTimeOnly = (raw: string | null) => {
    if (!raw) return '-';
    const d = new Date(raw);
    if (isNaN(d.getTime())) return '-';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  };

  const handleExport = (kind: 'CSV' | 'Excel' | 'Copy' | 'Print') => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (kind === 'Print') {
      window.print();
      return;
    }
    const headers = [
      '#',
      'ID',
      'Date',
      'Time',
      'Customer',
      'Customer Code',
      'Customer Phone',
      'Vendor',
      'Vendor Code',
      'Vendor Phone',
      'Category',
      'Amount',
      'Customer Discount Amt',
      'Customer Discount %',
      'Customer Paid',
      'Vendor Payable',
      'Vendor %',
    ];
    const rows = filtered.map((r, i) => [
      i + 1,
      r.orderNumber || r.id,
      fmtDateOnly(r.createdAt),
      fmtTimeOnly(r.createdAt),
      r.customerName,
      r.customerCode,
      r.customerPhone,
      r.vendorName,
      r.vendorCode,
      r.vendorPhone,
      r.vendorCategory,
      Number(r.billAmount || 0).toFixed(2),
      Number(r.customerDiscountAmt || 0).toFixed(2),
      `${Number(r.customerDiscountPct || 0).toFixed(2)}%`,
      Number(r.customerPaid || 0).toFixed(2),
      Number(r.vendorPayable || 0).toFixed(2),
      `${Number(r.vendorPct || 0).toFixed(2)}%`,
    ]);
    const sep = kind === 'Excel' ? '\t' : ',';
    const text = [headers, ...rows]
      .map((row) => row.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(sep))
      .join('\n');
    if (kind === 'Copy') {
      navigator.clipboard?.writeText(text).catch(() => {});
      return;
    }
    const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `offline_purchase_list_${Date.now()}.${kind === 'Excel' ? 'xls' : 'csv'}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <View style={styles.screen}>
      {/* Top Filter Card (matching screenshot) */}
      <View style={styles.filterCard}>
        <View style={styles.filterGrid}>
          <View style={styles.filterField}>
            <Text style={styles.filterLabel}>Start Date</Text>
            <TextInput
              style={styles.filterInput}
              value={startDate}
              onChangeText={setStartDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#94A3B8"
            />
          </View>
          <View style={styles.filterField}>
            <Text style={styles.filterLabel}>End Date</Text>
            <TextInput
              style={styles.filterInput}
              value={endDate}
              onChangeText={setEndDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#94A3B8"
            />
          </View>
          <View style={styles.filterField}>
            <Text style={styles.filterLabel}>Referrer (Mobile / Code)</Text>
            <TextInput
              style={styles.filterInput}
              value={referrerFilter}
              onChangeText={setReferrerFilter}
              placeholder="Enter referrer mobile or code"
              placeholderTextColor="#94A3B8"
            />
          </View>
          <View style={styles.filterField}>
            <Text style={styles.filterLabel}>Vendor (Mobile / Code)</Text>
            <TextInput
              style={styles.filterInput}
              value={vendorFilter}
              onChangeText={setVendorFilter}
              placeholder="Enter vendor mobile or code"
              placeholderTextColor="#94A3B8"
            />
          </View>
        </View>

        <View style={styles.filterRow2}>
          <View style={[styles.filterField, { maxWidth: 260 }]}>
            <Text style={styles.filterLabel}>Business Category</Text>
            <TouchableOpacity
              onPress={() => setCatDropdownOpen((v) => !v)}
              style={[styles.filterInput, { justifyContent: 'center' }]}
            >
              <Text style={{ fontSize: 13, color: '#0F172A', fontWeight: '600' }} numberOfLines={1}>
                {categoryFilter} ▾
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={() => fetchHistory()} style={styles.searchBtn}>
            <Search size={14} color="#FFFFFF" />
            <Text style={styles.searchBtnText}>Search</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={handleReset} style={styles.resetBtn}>
            <RotateCcw size={14} color="#7C3AED" />
            <Text style={styles.resetBtnText}>Reset</Text>
          </TouchableOpacity>
        </View>

        {catDropdownOpen && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 10 }}>
            {['All Categories', ...categories].map((cat) => {
              const active = categoryFilter === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  onPress={() => {
                    setCategoryFilter(cat);
                    setCatDropdownOpen(false);
                  }}
                  style={[styles.catChip, active && styles.catChipActive]}
                >
                  <Text style={[styles.catChipText, active && { color: '#FF3B98' }]}>{cat}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Purchase List Table Card */}
      <View style={styles.tableCard}>
        <View style={styles.tableTopRow}>
          <Text style={styles.tableTitle}>Purchase List</Text>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {Platform.OS === 'web' && (
              <>
                <TouchableOpacity onPress={() => handleExport('CSV')} style={styles.darkBtn}>
                  <Text style={styles.darkBtnText}>CSV</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleExport('Excel')} style={styles.darkBtn}>
                  <Text style={styles.darkBtnText}>Excel</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleExport('Copy')} style={styles.darkBtn}>
                  <Copy size={12} color="#FFFFFF" />
                  <Text style={styles.darkBtnText}>Copy</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleExport('Print')} style={styles.darkBtn}>
                  <Printer size={12} color="#FFFFFF" />
                  <Text style={styles.darkBtnText}>Print</Text>
                </TouchableOpacity>
              </>
            )}
            <TouchableOpacity onPress={() => fetchHistory()} style={styles.refreshBtn}>
              <RefreshCw size={14} color="#071B52" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.toolbarRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ fontSize: 12, color: '#475569' }}>Show</Text>
            {PAGE_SIZES.map((sz) => (
              <TouchableOpacity
                key={sz}
                onPress={() => {
                  setPageSize(sz);
                  setPage(1);
                }}
                style={[styles.pageSizeBtn, pageSize === sz && styles.pageSizeBtnActive]}
              >
                <Text style={[styles.pageSizeText, pageSize === sz && { color: '#FFFFFF' }]}>
                  {sz >= 9999 ? 'All' : sz}
                </Text>
              </TouchableOpacity>
            ))}
            <Text style={{ fontSize: 12, color: '#475569' }}>entries</Text>
          </View>

          <View style={styles.inlineSearch}>
            <Search size={14} color="#64748B" />
            <TextInput
              style={{ flex: 1, fontSize: 12.5, color: '#0F172A' }}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search..."
              placeholderTextColor="#94A3B8"
            />
          </View>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#FF3B98" />
          </View>
        ) : paged.length === 0 ? (
          <View style={styles.center}>
            <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#64748B' }}>No offline purchases found.</Text>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
            <View style={{ flex: 1, minWidth: 1240, width: '100%' }}>
              {/* Table Header */}
              <View style={styles.tHead}>
                <Text style={[styles.th, { width: 46, textAlign: 'center' }]}>#</Text>
                <Text style={[styles.th, { flex: 1.1, minWidth: 115 }]}>ID</Text>
                <Text style={[styles.th, { flex: 0.9, minWidth: 92 }]}>Date</Text>
                <Text style={[styles.th, { flex: 0.75, minWidth: 76 }]}>Time</Text>
                <Text style={[styles.th, { flex: 1.6, minWidth: 165 }]}>Customer</Text>
                <Text style={[styles.th, { flex: 1.7, minWidth: 175 }]}>Vendor</Text>
                <Text style={[styles.th, { flex: 1.35, minWidth: 140 }]}>Category</Text>
                <Text style={[styles.th, { flex: 0.85, minWidth: 85, textAlign: 'right' }]}>Amount</Text>
                <Text style={[styles.th, { flex: 1.15, minWidth: 120, textAlign: 'right' }]}>Customer Discount Amt</Text>
                <Text style={[styles.th, { flex: 1.05, minWidth: 110, textAlign: 'right' }]}>Customer Discount %</Text>
                <Text style={[styles.th, { flex: 1.0, minWidth: 100, textAlign: 'right' }]}>Customer Paid</Text>
                <Text style={[styles.th, { flex: 1.0, minWidth: 100, textAlign: 'right' }]}>Vendor Payable</Text>
                <Text style={[styles.th, { flex: 0.8, minWidth: 80, textAlign: 'right' }]}>Vendor %</Text>
              </View>

              {/* Table Rows */}
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12 }}>
                {paged.map((r, idx) => (
                  <TouchableOpacity
                    key={r.id || idx}
                    onPress={() => setSelectedTx(r)}
                    style={[styles.tRow, idx % 2 === 1 && { backgroundColor: '#FAFAFC' }]}
                  >
                    <Text style={[styles.td, { width: 46, textAlign: 'center', fontWeight: '700', color: '#64748B' }]}>
                      {(pageSize >= 9999 ? 0 : (page - 1) * pageSize) + idx + 1}
                    </Text>
                    <Text style={[styles.td, { flex: 1.1, minWidth: 115, fontWeight: '700', color: '#071B52' }]} numberOfLines={1}>
                      {r.orderNumber || r.id}
                    </Text>
                    <Text style={[styles.td, { flex: 0.9, minWidth: 92 }]}>{fmtDateOnly(r.createdAt)}</Text>
                    <Text style={[styles.td, { flex: 0.75, minWidth: 76 }]}>{fmtTimeOnly(r.createdAt)}</Text>
                    <View style={{ flex: 1.6, minWidth: 165, paddingHorizontal: 6 }}>
                      <Text style={styles.cellMain} numberOfLines={1}>{r.customerName}</Text>
                      <Text style={styles.cellSub} numberOfLines={1}>Code: {r.customerCode}</Text>
                      <Text style={styles.cellSub} numberOfLines={1}>{r.customerPhone}</Text>
                    </View>
                    <View style={{ flex: 1.7, minWidth: 175, paddingHorizontal: 6 }}>
                      <Text style={styles.cellMain} numberOfLines={1}>{r.vendorName}</Text>
                      <Text style={styles.cellSub} numberOfLines={1}>Code: {r.vendorCode}</Text>
                      <Text style={styles.cellSub} numberOfLines={1}>{r.vendorPhone}</Text>
                    </View>
                    <Text style={[styles.td, { flex: 1.35, minWidth: 140 }]} numberOfLines={2}>{r.vendorCategory}</Text>
                    <Text style={[styles.td, { flex: 0.85, minWidth: 85, textAlign: 'right', fontWeight: '700' }]}>
                      {Number(r.billAmount || 0).toFixed(2)}
                    </Text>
                    <Text style={[styles.td, { flex: 1.15, minWidth: 120, textAlign: 'right' }]}>
                      {Number(r.customerDiscountAmt || 0).toFixed(2)}
                    </Text>
                    <Text style={[styles.td, { flex: 1.05, minWidth: 110, textAlign: 'right' }]}>
                      {Number(r.customerDiscountPct || 0).toFixed(2)}%
                    </Text>
                    <Text style={[styles.td, { flex: 1.0, minWidth: 100, textAlign: 'right', fontWeight: '700', color: '#059669' }]}>
                      {Number(r.customerPaid || 0).toFixed(2)}
                    </Text>
                    <Text style={[styles.td, { flex: 1.0, minWidth: 100, textAlign: 'right' }]}>
                      {Number(r.vendorPayable || 0).toFixed(2)}
                    </Text>
                    <Text style={[styles.td, { flex: 0.8, minWidth: 80, textAlign: 'right' }]}>
                      {Number(r.vendorPct || 0).toFixed(2)}%
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </ScrollView>
        )}

        <View style={styles.paginationRow}>
          <Text style={{ fontSize: 12, color: '#64748B' }}>
            Showing {paged.length} of {filtered.length} entries (Page {page} / {totalPages})
          </Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <TouchableOpacity disabled={page <= 1} onPress={() => setPage((p) => Math.max(1, p - 1))} style={styles.pgBtn}>
              <Text style={styles.pgBtnText}>Previous</Text>
            </TouchableOpacity>
            <TouchableOpacity disabled={page >= totalPages} onPress={() => setPage((p) => Math.min(totalPages, p + 1))} style={styles.pgBtn}>
              <Text style={styles.pgBtnText}>Next</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Deep Detail Modal */}
      <Modal visible={!!selectedTx} transparent animationType="fade" onRequestClose={() => setSelectedTx(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#071B52' }}>
                Purchase {selectedTx?.orderNumber}
              </Text>
              <TouchableOpacity onPress={() => setSelectedTx(null)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 440 }} contentContainerStyle={{ padding: 16, gap: 6 }}>
              <Row k="Customer" v={`${selectedTx?.customerName} (${selectedTx?.customerCode}) • ${selectedTx?.customerPhone}`} />
              <Row k="Vendor" v={`${selectedTx?.vendorName} (${selectedTx?.vendorCode}) • ${selectedTx?.vendorPhone}`} />
              <Row k="Category" v={selectedTx?.vendorCategory} />
              <Row k="Gross Amount" v={`₹${Number(selectedTx?.billAmount || 0).toFixed(2)}`} />
              <Row k="Customer Discount" v={`₹${Number(selectedTx?.customerDiscountAmt || 0).toFixed(2)} (${Number(selectedTx?.customerDiscountPct || 0).toFixed(2)}%)`} />
              <Row k="Wallet Used" v={`₹${Number(selectedTx?.walletUsed || 0).toFixed(2)}`} />
              <Row k="Customer Paid" v={`₹${Number(selectedTx?.customerPaid || 0).toFixed(2)}`} />
              <Row k="Vendor Payable / Commission" v={`₹${Number(selectedTx?.vendorPayable || 0).toFixed(2)} (${Number(selectedTx?.vendorPct || 0).toFixed(2)}%)`} />
              <Row k="Vendor Settlement Payout" v={`₹${Number(selectedTx?.vendorPayout || 0).toFixed(2)}`} />
              <Row k="Coins Earned" v={`+${selectedTx?.coinsEarned || 0}`} />
              <Row k="Payment Method / Status" v={`${selectedTx?.paymentMethod} • ${selectedTx?.status}`} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const Row: React.FC<{ k: string; v: any }> = ({ k, v }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}>
    <Text style={{ fontSize: 12, color: '#64748B', fontWeight: '600' }}>{k}</Text>
    <Text style={{ fontSize: 12, color: '#0F172A', fontWeight: '700' }}>{String(v ?? '-')}</Text>
  </View>
);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC', padding: 16, paddingBottom: 76, gap: 14 },
  filterCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  filterGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  filterField: { flex: 1, minWidth: 180 },
  filterLabel: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 5 },
  filterInput: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 12.5, color: '#0F172A', minHeight: 38 },
  filterRow2: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 12, flexWrap: 'wrap' },
  searchBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#0284C7', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  searchBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12.5 },
  resetBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#F3E8FF', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  resetBtnText: { color: '#7C3AED', fontWeight: '700', fontSize: 12.5 },
  catChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' },
  catChipActive: { backgroundColor: '#FFF1F7', borderColor: '#FF3B98' },
  catChipText: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  tableCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  tableTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 },
  tableTitle: { fontSize: 18, fontWeight: '800', color: '#071B52' },
  darkBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#071B52', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  darkBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },
  refreshBtn: { padding: 7, borderRadius: 6, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC' },
  toolbarRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 },
  pageSizeBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  pageSizeBtnActive: { backgroundColor: '#FF3B98', borderColor: '#FF3B98' },
  pageSizeText: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  inlineSearch: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, minWidth: 200 },
  center: { padding: 40, alignItems: 'center', justifyContent: 'center' },
  tHead: { flexDirection: 'row', backgroundColor: '#F8FAFC', borderBottomWidth: 1.5, borderBottomColor: '#CBD5E1', paddingVertical: 10, paddingHorizontal: 8 },
  th: { fontSize: 11.5, fontWeight: '800', color: '#071B52', paddingHorizontal: 6 },
  tRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#E2E8F0', paddingVertical: 10, paddingHorizontal: 8 },
  td: { fontSize: 12, color: '#334155', paddingHorizontal: 6 },
  cellMain: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  cellSub: { fontSize: 10.5, color: '#64748B' },
  paginationRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  pgBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF' },
  pgBtnText: { fontSize: 12, fontWeight: '700', color: '#071B52' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 16, width: '100%', maxWidth: 520, overflow: 'hidden' },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
});
