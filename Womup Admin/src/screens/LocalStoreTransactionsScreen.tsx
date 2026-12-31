import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  StyleSheet,
  Platform,
} from 'react-native';
import {
  Receipt,
  RefreshCw,
  Search,
  Download,
  Eye,
  X,
  Store,
  User,
  Wallet,
  CreditCard,
  CheckCircle2,
} from 'lucide-react-native';
import { NEST_API_BASE_URL } from '../services/api';

const STATUS_TABS = ['ALL', 'SUCCESS', 'VERIFIED', 'PENDING', 'REJECTED'] as const;
const METHOD_TABS = ['ALL', 'CASH', 'UPI', 'WALLET', 'COIN'] as const;

const fmtMoney = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const fmtDate = (raw: string | null) => {
  if (!raw) return '-';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const LocalStoreTransactionsScreen: React.FC = () => {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({
    totalTransactions: 0,
    totalBillAmount: 0,
    totalCoinsUsed: 0,
    totalWalletUsed: 0,
    totalCashPaid: 0,
    totalCoinsEarned: 0,
    totalPlatformCommission: 0,
    totalVendorPayout: 0,
    statusCounts: { success: 0, verified: 0, pending: 0, rejected: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [methodFilter, setMethodFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedTx, setSelectedTx] = useState<any | null>(null);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'ALL') qs.append('status', statusFilter);
      if (methodFilter !== 'ALL') qs.append('paymentMethod', methodFilter);
      if (search.trim()) qs.append('search', search.trim());
      if (startDate.trim()) qs.append('startDate', startDate.trim());
      if (endDate.trim()) qs.append('endDate', endDate.trim());

      const res = await fetch(`${NEST_API_BASE_URL}/admin/local-store-transactions?${qs.toString()}`);
      const data = await res.json();
      setTransactions(Array.isArray(data?.transactions) ? data.transactions : []);
      if (data?.summary) setSummary(data.summary);
    } catch (e) {
      console.warn('Failed loading local store transactions:', e);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, methodFilter, search, startDate, endDate]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const handleExportCsv = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const headers = [
      'Order Number',
      'Date',
      'Status',
      'Store Name',
      'Vendor Code',
      'Store City',
      'Category',
      'Customer Name',
      'Customer Code',
      'Customer Phone',
      'Payment Method',
      'Gateway',
      'Bill Amount',
      'Coins Used',
      'Wallet Used',
      'Cash/UPI Paid',
      'Platform Commission',
      'Vendor Payout',
      'Coins Earned',
      'Razorpay Payment ID',
    ];
    const rows = transactions.map((t) => [
      t.orderNumber,
      t.createdAt ? new Date(t.createdAt).toISOString() : '',
      t.status,
      t.vendorName,
      t.vendorCode,
      t.vendorCity,
      t.vendorCategory,
      t.customerName,
      t.customerCode,
      t.customerPhone,
      t.paymentMethod,
      t.paymentGateway,
      t.billAmount,
      t.coinsUsed,
      t.walletUsed,
      t.cashPaid,
      t.platformCommission,
      t.vendorPayout,
      t.coinsEarned,
      t.razorpayPaymentId || '',
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `local_store_transactions_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusBadge = (st: string) => {
    switch ((st || '').toUpperCase()) {
      case 'SUCCESS':
      case 'VERIFIED':
        return { bg: '#ECFDF5', text: '#059669' };
      case 'REJECTED':
        return { bg: '#FEF2F2', text: '#DC2626' };
      default:
        return { bg: '#FFFBEB', text: '#D97706' };
    }
  };

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={styles.iconBox}>
            <Receipt size={20} color="#FF3B98" />
          </View>
          <View>
            <Text style={styles.title}>Local Store Transactions</Text>
            <Text style={styles.subtitle}>
              Deep counter billing, QR Scan &amp; Pay, coin/wallet split, commission &amp; settlement ledger
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {Platform.OS === 'web' && (
            <TouchableOpacity onPress={handleExportCsv} style={styles.navyBtn}>
              <Download size={14} color="#FFFFFF" />
              <Text style={styles.navyBtnText}>Export CSV</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={fetchTransactions} style={styles.refreshBtn}>
            <RefreshCw size={15} color="#071B52" />
            <Text style={styles.refreshText}>Refresh</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* KPI Strip */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 84, marginBottom: 12 }} contentContainerStyle={{ gap: 10 }}>
        <View style={[styles.kpiCard, { borderTopColor: '#071B52' }]}>
          <Text style={styles.kpiLabel}>Total Txns</Text>
          <Text style={[styles.kpiVal, { color: '#071B52' }]}>{summary.totalTransactions}</Text>
        </View>
        <View style={[styles.kpiCard, { borderTopColor: '#FF3B98' }]}>
          <Text style={styles.kpiLabel}>Gross Bill Volume</Text>
          <Text style={[styles.kpiVal, { color: '#FF3B98' }]}>{fmtMoney(summary.totalBillAmount)}</Text>
        </View>
        <View style={[styles.kpiCard, { borderTopColor: '#F59E0B' }]}>
          <Text style={styles.kpiLabel}>Shopping Coins Used</Text>
          <Text style={[styles.kpiVal, { color: '#D97706' }]}>{fmtMoney(summary.totalCoinsUsed)}</Text>
        </View>
        <View style={[styles.kpiCard, { borderTopColor: '#6366F1' }]}>
          <Text style={styles.kpiLabel}>Wallet Used</Text>
          <Text style={[styles.kpiVal, { color: '#4F46E5' }]}>{fmtMoney(summary.totalWalletUsed)}</Text>
        </View>
        <View style={[styles.kpiCard, { borderTopColor: '#10B981' }]}>
          <Text style={styles.kpiLabel}>Cash / UPI Paid</Text>
          <Text style={[styles.kpiVal, { color: '#059669' }]}>{fmtMoney(summary.totalCashPaid)}</Text>
        </View>
        <View style={[styles.kpiCard, { borderTopColor: '#8B5CF6' }]}>
          <Text style={styles.kpiLabel}>Platform Commission</Text>
          <Text style={[styles.kpiVal, { color: '#7C3AED' }]}>{fmtMoney(summary.totalPlatformCommission)}</Text>
        </View>
        <View style={[styles.kpiCard, { borderTopColor: '#0EA5E9' }]}>
          <Text style={styles.kpiLabel}>Vendor Payout</Text>
          <Text style={[styles.kpiVal, { color: '#0284C7' }]}>{fmtMoney(summary.totalVendorPayout)}</Text>
        </View>
        <View style={[styles.kpiCard, { borderTopColor: '#EC4899' }]}>
          <Text style={styles.kpiLabel}>Coins Earned</Text>
          <Text style={[styles.kpiVal, { color: '#DB2777' }]}>{Number(summary.totalCoinsEarned || 0).toLocaleString('en-IN')}</Text>
        </View>
      </ScrollView>

      {/* Filters */}
      <View style={styles.controls}>
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
          <View style={[styles.searchBox, { flex: 2, minWidth: 240 }]}>
            <Search size={16} color="#64748B" />
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder="Search Order #, Store Name/Code, Customer Name/Code/Phone, Razorpay ID..."
              placeholderTextColor="#94A3B8"
            />
          </View>
          <TextInput
            style={[styles.dateInput, { minWidth: 130 }]}
            value={startDate}
            onChangeText={setStartDate}
            placeholder="From YYYY-MM-DD"
            placeholderTextColor="#94A3B8"
          />
          <TextInput
            style={[styles.dateInput, { minWidth: 130 }]}
            value={endDate}
            onChangeText={setEndDate}
            placeholder="To YYYY-MM-DD"
            placeholderTextColor="#94A3B8"
          />
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {STATUS_TABS.map((st) => {
              const active = statusFilter === st;
              return (
                <TouchableOpacity key={st} onPress={() => setStatusFilter(st)} style={[styles.chip, active && styles.chipActive]}>
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{st}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {METHOD_TABS.map((m) => {
              const active = methodFilter === m;
              return (
                <TouchableOpacity key={m} onPress={() => setMethodFilter(m)} style={[styles.chip, active && styles.chipNavyActive]}>
                  <Text style={[styles.chipText, active && { color: '#FFFFFF' }]}>{m === 'ALL' ? 'All Methods' : m}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {/* Transactions List */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#FF3B98" />
        </View>
      ) : transactions.length === 0 ? (
        <View style={styles.center}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: '#64748B' }}>No local store transactions found.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {transactions.map((t) => {
            const badge = statusBadge(t.status);
            return (
              <TouchableOpacity key={t.id} onPress={() => setSelectedTx(t)} activeOpacity={0.85} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Text style={styles.orderNum}>{t.orderNumber}</Text>
                    <View style={styles.methodPill}>
                      <Text style={styles.methodPillText}>{t.paymentMethod}</Text>
                    </View>
                    <View style={styles.gwPill}>
                      <Text style={styles.gwPillText}>{t.paymentGateway}</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={styles.billAmt}>{fmtMoney(t.billAmount)}</Text>
                    <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
                      <Text style={[styles.statusPillText, { color: badge.text }]}>{t.status}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.twoColRow}>
                  <View style={{ flex: 1, minWidth: 200 }}>
                    <Text style={styles.partyLabel}>LOCAL STORE</Text>
                    <Text style={styles.partyName}>
                      {t.vendorName} <Text style={styles.codeTag}>({t.vendorCode})</Text>
                    </Text>
                    <Text style={styles.partySub}>
                      {t.vendorCategory} • {t.vendorCity} • {t.vendorPhone}
                    </Text>
                  </View>

                  <View style={{ flex: 1, minWidth: 200 }}>
                    <Text style={styles.partyLabel}>CUSTOMER</Text>
                    <Text style={styles.partyName}>
                      {t.customerName} <Text style={styles.codeTag}>({t.customerCode})</Text>
                    </Text>
                    <Text style={styles.partySub}>
                      {t.customerPhone} • {fmtDate(t.createdAt)}
                    </Text>
                  </View>
                </View>

                {/* Financial Waterfall */}
                <View style={styles.waterfall}>
                  <View style={styles.wfItem}>
                    <Text style={styles.wfLbl}>Coins Used</Text>
                    <Text style={[styles.wfVal, { color: '#D97706' }]}>-{fmtMoney(t.coinsUsed)}</Text>
                  </View>
                  <View style={styles.wfItem}>
                    <Text style={styles.wfLbl}>Wallet Used</Text>
                    <Text style={[styles.wfVal, { color: '#4F46E5' }]}>-{fmtMoney(t.walletUsed)}</Text>
                  </View>
                  <View style={styles.wfItem}>
                    <Text style={styles.wfLbl}>Cash/UPI Paid</Text>
                    <Text style={[styles.wfVal, { color: '#059669' }]}>{fmtMoney(t.cashPaid)}</Text>
                  </View>
                  <View style={styles.wfItem}>
                    <Text style={styles.wfLbl}>Commission</Text>
                    <Text style={[styles.wfVal, { color: '#7C3AED' }]}>{fmtMoney(t.platformCommission)}</Text>
                  </View>
                  <View style={styles.wfItem}>
                    <Text style={styles.wfLbl}>Vendor Payout</Text>
                    <Text style={[styles.wfVal, { color: '#0284C7' }]}>{fmtMoney(t.vendorPayout)}</Text>
                  </View>
                  <View style={styles.wfItem}>
                    <Text style={styles.wfLbl}>Coins Earned</Text>
                    <Text style={[styles.wfVal, { color: '#DB2777' }]}>+{t.coinsEarned}</Text>
                  </View>
                  <TouchableOpacity onPress={() => setSelectedTx(t)} style={styles.detailBtn}>
                    <Eye size={13} color="#071B52" />
                    <Text style={styles.detailBtnText}>Deep Details</Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* Deep Transaction Detail Modal */}
      <Modal visible={!!selectedTx} transparent animationType="fade" onRequestClose={() => setSelectedTx(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Transaction {selectedTx?.orderNumber}</Text>
                <Text style={{ fontSize: 11, color: '#64748B' }}>ID: {selectedTx?.id}</Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedTx(null)} style={{ padding: 6 }}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 540 }} contentContainerStyle={{ padding: 18, gap: 14 }}>
              {/* 1. Order & Verification */}
              <View style={styles.sectionBox}>
                <View style={styles.secHead}>
                  <CheckCircle2 size={15} color="#059669" />
                  <Text style={styles.secTitle}>Order &amp; Verification</Text>
                </View>
                <DetailRow label="Order Number" value={selectedTx?.orderNumber} />
                <DetailRow label="Status" value={selectedTx?.status} />
                <DetailRow label="Created At" value={fmtDate(selectedTx?.createdAt)} />
                <DetailRow label="QR Scanned" value={selectedTx?.qrScanned ? 'Yes' : 'No'} />
                <DetailRow label="Verified By" value={selectedTx?.verifiedBy || '-'} />
                <DetailRow label="Verified At" value={fmtDate(selectedTx?.verifiedAt)} />
              </View>

              {/* 2. Financial Waterfall */}
              <View style={styles.sectionBox}>
                <View style={styles.secHead}>
                  <Wallet size={15} color="#FF3B98" />
                  <Text style={styles.secTitle}>Financial &amp; Settlement Breakdown</Text>
                </View>
                <DetailRow label="Gross Bill Amount" value={fmtMoney(selectedTx?.billAmount)} bold />
                <DetailRow label="Shopping Coins Redeemed" value={`-${fmtMoney(selectedTx?.coinsUsed)}`} />
                <DetailRow label="Income Wallet / Womup Money Used" value={`-${fmtMoney(selectedTx?.walletUsed)}`} />
                <DetailRow label="Cash / UPI Collected" value={fmtMoney(selectedTx?.cashPaid)} bold />
                <DetailRow label="Platform Commission" value={fmtMoney(selectedTx?.platformCommission)} />
                <DetailRow label="Vendor Net Settlement Payout" value={fmtMoney(selectedTx?.vendorPayout)} bold />
                <DetailRow label="Customer Coins Earned" value={`+${selectedTx?.coinsEarned || 0} Coins`} />
              </View>

              {/* 3. Local Store (Vendor) */}
              <View style={styles.sectionBox}>
                <View style={styles.secHead}>
                  <Store size={15} color="#4F46E5" />
                  <Text style={styles.secTitle}>Local Store (Vendor) Details</Text>
                </View>
                <DetailRow label="Store Name" value={selectedTx?.vendorName} />
                <DetailRow label="Vendor Code" value={selectedTx?.vendorCode} />
                <DetailRow label="Owner Name" value={selectedTx?.vendorOwnerName} />
                <DetailRow label="Phone" value={selectedTx?.vendorPhone} />
                <DetailRow label="City / Category" value={`${selectedTx?.vendorCity} • ${selectedTx?.vendorCategory}`} />
                <DetailRow label="Configured Coin % / Commission %" value={`${selectedTx?.vendorCoinPct}% / ${selectedTx?.vendorCommissionPct}%`} />
              </View>

              {/* 4. Customer Details */}
              <View style={styles.sectionBox}>
                <View style={styles.secHead}>
                  <User size={15} color="#0EA5E9" />
                  <Text style={styles.secTitle}>Customer Details</Text>
                </View>
                <DetailRow label="Customer Name" value={selectedTx?.customerName} />
                <DetailRow label="Customer Code" value={selectedTx?.customerCode} />
                <DetailRow label="Phone" value={selectedTx?.customerPhone} />
                <DetailRow label="Email" value={selectedTx?.customerEmail} />
                <DetailRow label="Sponsor Code" value={selectedTx?.customerSponsorCode} />
              </View>

              {/* 5. Payment Gateway */}
              <View style={styles.sectionBox}>
                <View style={styles.secHead}>
                  <CreditCard size={15} color="#7C3AED" />
                  <Text style={styles.secTitle}>Payment Gateway &amp; Razorpay Tracking</Text>
                </View>
                <DetailRow label="Payment Method" value={selectedTx?.paymentMethod} />
                <DetailRow label="Payment Gateway" value={selectedTx?.paymentGateway} />
                <DetailRow label="Gateway Status" value={selectedTx?.gatewayStatus} />
                <DetailRow label="Razorpay Order ID" value={selectedTx?.razorpayOrderId || '-'} />
                <DetailRow label="Razorpay Payment ID" value={selectedTx?.razorpayPaymentId || '-'} />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const DetailRow: React.FC<{ label: string; value: any; bold?: boolean }> = ({ label, value, bold }) => (
  <View style={styles.detailRow}>
    <Text style={styles.detailLbl}>{label}</Text>
    <Text style={[styles.detailVal, bold && { fontWeight: '800', color: '#071B52' }]}>{String(value ?? '-')}</Text>
  </View>
);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC', padding: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 },
  iconBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#FFF1F7', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: '#071B52' },
  subtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  navyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#071B52', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  navyBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  refreshBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  refreshText: { fontSize: 12, fontWeight: '700', color: '#071B52' },
  kpiCard: { backgroundColor: '#FFFFFF', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: '#E2E8F0', borderTopWidth: 3, minWidth: 138 },
  kpiLabel: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  kpiVal: { fontSize: 17, fontWeight: '800', marginTop: 3 },
  controls: { gap: 10, marginBottom: 14 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A' },
  dateInput: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, fontSize: 12.5, color: '#0F172A' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  chipActive: { backgroundColor: '#FFF1F7', borderColor: '#FF3B98' },
  chipNavyActive: { backgroundColor: '#071B52', borderColor: '#071B52' },
  chipText: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  chipTextActive: { color: '#FF3B98' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  list: { gap: 12, paddingBottom: 80 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#E2E8F0', gap: 10 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  orderNum: { fontSize: 14, fontWeight: '800', color: '#071B52' },
  methodPill: { backgroundColor: '#EEF2FF', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  methodPillText: { fontSize: 10.5, fontWeight: '800', color: '#4338CA' },
  gwPill: { backgroundColor: '#F1F5F9', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  gwPillText: { fontSize: 10.5, fontWeight: '700', color: '#475569' },
  billAmt: { fontSize: 16, fontWeight: '800', color: '#071B52' },
  statusPill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 },
  statusPillText: { fontSize: 11, fontWeight: '800' },
  twoColRow: { flexDirection: 'row', gap: 14, flexWrap: 'wrap', backgroundColor: '#F8FAFC', borderRadius: 10, padding: 10 },
  partyLabel: { fontSize: 10, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.4 },
  partyName: { fontSize: 13, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  codeTag: { fontSize: 12, fontWeight: '700', color: '#4F46E5' },
  partySub: { fontSize: 11.5, color: '#64748B', marginTop: 2 },
  waterfall: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 10 },
  wfItem: { minWidth: 86 },
  wfLbl: { fontSize: 10, fontWeight: '700', color: '#64748B' },
  wfVal: { fontSize: 12.5, fontWeight: '800', marginTop: 1 },
  detailBtn: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#F1F5F9', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 },
  detailBtnText: { fontSize: 11.5, fontWeight: '700', color: '#071B52' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 18, width: '100%', maxWidth: 620, overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#071B52' },
  sectionBox: { backgroundColor: '#F8FAFC', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E2E8F0', gap: 6 },
  secHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  secTitle: { fontSize: 12.5, fontWeight: '800', color: '#071B52' },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 2 },
  detailLbl: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  detailVal: { fontSize: 12, color: '#0F172A', fontWeight: '600' },
});
