import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Alert,
  Platform,
  useWindowDimensions,
} from 'react-native';
import {
  Search,
  RotateCcw,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  PlusCircle,
  MinusCircle,
  ArrowUpDown,
  X,
} from 'lucide-react-native';
import { ApiService } from '../../services/api';
import { DatePickerInput } from '../../components/common/DatePickerInput';

const BRAND = {
  pink: '#FF3B98',
  softPinkBg: '#FFF1F7',
  navy: '#071B52',
  navyDark: '#0F172A',
  green: '#10B981',
  greenDark: '#059669',
  greenTint: '#ECFDF5',
  red: '#EF4444',
  redDark: '#DC2626',
  redTint: '#FEF2F2',
  surface: '#FFFFFF',
  slateBg: '#F8FAFC',
  border: '#E2E8F0',
  borderDark: '#CBD5E1',
  muted: '#64748B',
};

interface LedgerEntry {
  id: string;
  date: string;
  purchaseId: string;
  remarks: string;
  percent: string;
  creditAmount: number;
  debitAmount: number;
  availableAmount: number;
  createdAt?: string;
}

type SortKey = 'id' | 'date' | 'remarks' | 'creditAmount' | 'debitAmount' | 'availableAmount';

const formatInr = (val: number) =>
  `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const TransactionPage: React.FC = () => {
  const { width } = useWindowDimensions();
  const isWide = width >= 960;

  const [partyType, setPartyType] = useState<'customer' | 'vendor'>('customer');
  const [country, setCountry] = useState('All Countries');
  const [stateFilter, setStateFilter] = useState('All States');
  const [city, setCity] = useState('All Cities');
  const [codeOrMobile, setCodeOrMobile] = useState('');
  const [startDate, setStartDate] = useState('01-03-2026');
  const [endDate, setEndDate] = useState('31-12-2026');

  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [party, setParty] = useState<{
    id: string;
    name: string;
    code: string;
    mobile: string;
  } | null>(null);
  const [summary, setSummary] = useState({ inTotal: 0, outTotal: 0, balance: 0 });
  const [entries, setEntries] = useState<LedgerEntry[]>([]);

  // Table controls
  const [tableSearch, setTableSearch] = useState('');
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState<number>(1);
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  // Add / Remove Points Modal
  const [adjustModal, setAdjustModal] = useState<'add' | 'remove' | null>(null);
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustRemarks, setAdjustRemarks] = useState('');
  const [adjustDate, setAdjustDate] = useState(new Date().toISOString().slice(0, 10));
  const [adjustSaving, setAdjustSaving] = useState(false);

  const loadLedger = useCallback(async () => {
    const q = codeOrMobile.trim();
    if (!q) {
      Alert.alert(
        'Required Field',
        `Please enter a ${partyType === 'customer' ? 'Customer' : 'Vendor'} Code or Mobile.`,
      );
      return;
    }

    setLoading(true);
    setHasSearched(true);
    setPage(1);
    try {
      const res = await ApiService.getTransactionLedger({
        partyType,
        codeOrMobile: q,
        city,
        state: stateFilter,
        startDate,
        endDate,
      });
      setParty(res?.party || null);
      setSummary(res?.summary || { inTotal: 0, outTotal: 0, balance: 0 });
      setEntries(Array.isArray(res?.entries) ? res.entries : []);
    } catch {
      setParty(null);
      setSummary({ inTotal: 0, outTotal: 0, balance: 0 });
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [partyType, codeOrMobile, city, stateFilter, startDate, endDate]);

  const handleResetAll = () => {
    setPartyType('customer');
    setCountry('All Countries');
    setStateFilter('All States');
    setCity('All Cities');
    setCodeOrMobile('');
    setStartDate('01-03-2026');
    setEndDate('31-12-2026');
    setTableSearch('');
    setPage(1);
    setHasSearched(false);
    setParty(null);
    setSummary({ inTotal: 0, outTotal: 0, balance: 0 });
    setEntries([]);
  };

  const handleToggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((prev) => !prev);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const filteredAndSorted = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    const list = q
      ? entries.filter(
          (e) =>
            e.id.toLowerCase().includes(q) ||
            e.date.toLowerCase().includes(q) ||
            e.purchaseId.toLowerCase().includes(q) ||
            e.remarks.toLowerCase().includes(q) ||
            String(e.creditAmount).includes(q) ||
            String(e.debitAmount).includes(q),
        )
      : [...entries];

    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'creditAmount' || sortKey === 'debitAmount' || sortKey === 'availableAmount') {
        cmp = a[sortKey] - b[sortKey];
      } else if (sortKey === 'date') {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        cmp = ta - tb;
      } else {
        cmp = String(a[sortKey] || '').localeCompare(String(b[sortKey] || ''));
      }
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [entries, tableSearch, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const pagedEntries = filteredAndSorted.slice((page - 1) * pageSize, page * pageSize);

  const handleExport = (format: 'CSV' | 'Excel' | 'PDF' | 'Copy' | 'Print') => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (format === 'Print' || format === 'PDF') {
        window.print();
        return;
      }
      const headers = [
        'ID',
        'Date',
        'Purchase ID',
        'Remarks',
        '%',
        'Credit Amount',
        'Debit Amount',
        'Available Amount',
      ];
      const rows = filteredAndSorted.map((e) => [
        e.id,
        e.date,
        e.purchaseId,
        `"${(e.remarks || '').replace(/"/g, '""')}"`,
        e.percent,
        e.creditAmount.toFixed(2),
        e.debitAmount.toFixed(2),
        e.availableAmount.toFixed(2),
      ]);
      const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      if (format === 'Copy') {
        navigator.clipboard?.writeText(csv);
        Alert.alert('Copied', `${filteredAndSorted.length} rows copied to clipboard.`);
        return;
      }
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `transaction-ledger-${party?.code || 'export'}.${format === 'Excel' ? 'xls' : 'csv'}`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      Alert.alert(format, `${filteredAndSorted.length} ledger rows ready for ${format}.`);
    }
  };

  const handleSaveAdjustment = async () => {
    if (!party?.id || !adjustModal) return;
    const amt = Number(adjustAmount);
    if (!amt || amt <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid positive amount.');
      return;
    }
    setAdjustSaving(true);
    try {
      const res = await ApiService.adjustTransactionPoints({
        partyType,
        partyId: party.id,
        action: adjustModal,
        amount: amt,
        remarks: adjustRemarks.trim(),
        date: adjustDate,
      });
      if (res?.success) {
        setAdjustModal(null);
        setAdjustAmount('');
        setAdjustRemarks('');
        await loadLedger();
      } else {
        Alert.alert('Error', res?.message || 'Failed to save adjustment');
      }
    } catch {
      Alert.alert('Error', 'Unable to save point adjustment');
    } finally {
      setAdjustSaving(false);
    }
  };

  const listTitle = party
    ? `Transaction List – ${partyType === 'customer' ? 'Customer' : 'Vendor'}: ${party.name} [Code: ${party.code}] [Mobile: ${party.mobile}]`
    : `Transaction List – ${partyType === 'customer' ? 'Customer' : 'Vendor'} Ledger`;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View>
        <Text style={styles.pageEyebrow}>TRANSACTION DASHBOARD</Text>
        <Text style={styles.pageTitle}>Transaction Dashboard</Text>
      </View>

      {/* 1. Top Global Filter Bar */}
      <View style={styles.filterCard}>
        <View style={styles.filterGrid}>
          {/* Segmented Party Type Toggle */}
          <View style={[styles.filterField, { width: isWide ? '24%' : '100%' }]}>
            <Text style={styles.filterLabel}>
              Select Party Type <Text style={{ color: BRAND.red }}>*</Text>
            </Text>
            <View style={styles.toggleRow}>
              {(['customer', 'vendor'] as const).map((t) => {
                const active = partyType === t;
                return (
                  <TouchableOpacity
                    key={t}
                    style={[styles.toggleBtn, active && styles.toggleBtnActive]}
                    onPress={() => {
                      setPartyType(t);
                      setParty(null);
                      setEntries([]);
                      setHasSearched(false);
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.toggleText, active && styles.toggleTextActive]}>
                      {t === 'customer' ? 'Customer' : 'Vendor'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={[styles.filterField, { width: isWide ? '23%' : '48%' }]}>
            <Text style={styles.filterLabel}>Country</Text>
            <TextInput style={styles.filterInput} value={country} onChangeText={setCountry} />
          </View>

          <View style={[styles.filterField, { width: isWide ? '23%' : '48%' }]}>
            <Text style={styles.filterLabel}>State</Text>
            <TextInput
              style={styles.filterInput}
              value={stateFilter}
              onChangeText={setStateFilter}
            />
          </View>

          <View style={[styles.filterField, { width: isWide ? '23%' : '48%' }]}>
            <Text style={styles.filterLabel}>City</Text>
            <TextInput style={styles.filterInput} value={city} onChangeText={setCity} />
          </View>

          <View style={[styles.filterField, { width: isWide ? '24%' : '100%' }]}>
            <Text style={styles.filterLabel}>
              {partyType === 'customer' ? 'Customer Code or Mobile' : 'Vendor Code or Mobile'}{' '}
              <Text style={{ color: BRAND.red }}>*</Text>
            </Text>
            <TextInput
              style={styles.filterInput}
              value={codeOrMobile}
              onChangeText={setCodeOrMobile}
              placeholder={partyType === 'customer' ? 'e.g. WMP000289' : 'e.g. VND000101'}
              placeholderTextColor={BRAND.muted}
            />
          </View>

          <View style={[styles.filterField, { width: isWide ? '20%' : '48%' }]}>
            <Text style={styles.filterLabel}>Start Date</Text>
            <DatePickerInput value={startDate} onChange={setStartDate} />
          </View>

          <View style={[styles.filterField, { width: isWide ? '20%' : '48%' }]}>
            <Text style={styles.filterLabel}>End Date</Text>
            <DatePickerInput value={endDate} onChange={setEndDate} />
          </View>

          <View style={styles.filterActions}>
            <TouchableOpacity style={styles.searchBtn} onPress={loadLedger} activeOpacity={0.85}>
              <Search size={15} color="#FFFFFF" />
              <Text style={styles.searchBtnText}>Search</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.resetBtn} onPress={handleResetAll} activeOpacity={0.85}>
              <RotateCcw size={14} color={BRAND.pink} />
              <Text style={styles.resetBtnText}>Reset All</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* 2. 3 KPI Summary Cards: In / Out / Balance */}
      <View style={[styles.kpiRow, isWide && { flexDirection: 'row' }]}>
        <View style={styles.kpiCard}>
          <View style={[styles.kpiIconBox, { backgroundColor: BRAND.greenTint }]}>
            <ArrowDownLeft size={20} color={BRAND.greenDark} />
          </View>
          <View>
            <Text style={styles.kpiLabel}>In</Text>
            <Text style={[styles.kpiValue, { color: BRAND.greenDark }]}>
              {formatInr(summary.inTotal)}
            </Text>
          </View>
        </View>

        <View style={styles.kpiCard}>
          <View style={[styles.kpiIconBox, { backgroundColor: BRAND.redTint }]}>
            <ArrowUpRight size={20} color={BRAND.redDark} />
          </View>
          <View>
            <Text style={styles.kpiLabel}>Out</Text>
            <Text style={[styles.kpiValue, { color: BRAND.redDark }]}>
              {formatInr(summary.outTotal)}
            </Text>
          </View>
        </View>

        <View style={styles.kpiCard}>
          <View style={[styles.kpiIconBox, { backgroundColor: BRAND.softPinkBg }]}>
            <Wallet size={20} color={BRAND.pink} />
          </View>
          <View>
            <Text style={styles.kpiLabel}>Balance</Text>
            <Text style={[styles.kpiValue, { color: BRAND.navy }]}>
              {formatInr(summary.balance)}
            </Text>
          </View>
        </View>
      </View>

      {/* 3. Transaction List Card */}
      <View style={styles.tableCard}>
        {/* Title + Quick Actions */}
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>{listTitle}</Text>
          {party ? (
            <View style={styles.quickActionRow}>
              <TouchableOpacity
                style={styles.addPtsBtn}
                onPress={() => setAdjustModal('add')}
                activeOpacity={0.85}
              >
                <PlusCircle size={14} color={BRAND.greenDark} />
                <Text style={styles.addPtsText}>+ Add Points</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.removePtsBtn}
                onPress={() => setAdjustModal('remove')}
                activeOpacity={0.85}
              >
                <MinusCircle size={14} color={BRAND.redDark} />
                <Text style={styles.removePtsText}>- Remove Points</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>

        {/* Table Controls & Export Toolbar */}
        <View style={styles.toolbar}>
          <View style={styles.entriesRow}>
            <Text style={styles.entriesLabel}>Show</Text>
            {[10, 25, 50, 100].map((sz) => {
              const active = pageSize === sz;
              return (
                <TouchableOpacity
                  key={sz}
                  style={[styles.entryChip, active && styles.entryChipActive]}
                  onPress={() => {
                    setPageSize(sz);
                    setPage(1);
                  }}
                >
                  <Text style={[styles.entryChipText, active && styles.entryChipTextActive]}>
                    {sz}
                  </Text>
                </TouchableOpacity>
              );
            })}
            <Text style={styles.entriesLabel}>entries</Text>
          </View>

          <View style={styles.toolbarRight}>
            <View style={styles.exportRow}>
              {(['CSV', 'Excel', 'PDF', 'Copy', 'Print'] as const).map((fmt) => (
                <TouchableOpacity
                  key={fmt}
                  style={styles.exportBtn}
                  onPress={() => handleExport(fmt)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.exportBtnText}>{fmt}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.searchBox}>
              <Search size={14} color={BRAND.muted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search..."
                placeholderTextColor={BRAND.muted}
                value={tableSearch}
                onChangeText={(t) => {
                  setTableSearch(t);
                  setPage(1);
                }}
              />
            </View>
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={BRAND.pink} />
            <Text style={styles.loadingText}>Loading transaction ledger...</Text>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={{ flexGrow: 1, width: '100%' }}>
            <View style={{ minWidth: 940, width: '100%', flex: 1 }}>
              {/* Table Header */}
              <View style={styles.tHead}>
                {(
                  [
                    { key: 'id', label: 'ID', w: 80 },
                    { key: 'date', label: 'Date', w: 105 },
                    { key: null, label: 'Purchase ID', w: 95 },
                    { key: 'remarks', label: 'Remarks', flex: 2.2 },
                    { key: null, label: '%', w: 56 },
                    { key: 'creditAmount', label: 'Credit Amount', w: 130, center: true },
                    { key: 'debitAmount', label: 'Debit Amount', w: 120, center: true },
                    { key: 'availableAmount', label: 'Available Amount', w: 140, center: true },
                  ] as any[]
                ).map((col, idx) => (
                  <TouchableOpacity
                    key={idx}
                    disabled={!col.key}
                    onPress={() => col.key && handleToggleSort(col.key)}
                    style={[
                      styles.tHeadCellWrap,
                      col.w ? { width: col.w } : { flex: col.flex },
                      col.center && { justifyContent: 'center' },
                    ]}
                  >
                    <Text style={styles.tHeadCell}>{col.label}</Text>
                    {col.key ? <ArrowUpDown size={11} color={BRAND.muted} /> : null}
                  </TouchableOpacity>
                ))}
              </View>

              {/* Table Rows */}
              {pagedEntries.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>
                    {hasSearched
                      ? 'No transactions found for selected party & date range.'
                      : 'Enter Customer or Vendor Code/Mobile above and click Search.'}
                  </Text>
                </View>
              ) : (
                pagedEntries.map((row, idx) => (
                  <View
                    key={`${row.id}-${idx}`}
                    style={[styles.tRow, idx % 2 === 1 && styles.tRowAlt]}
                  >
                    <Text style={[styles.tCell, { width: 80, color: BRAND.muted }]}>{row.id}</Text>
                    <Text style={[styles.tCell, { width: 105 }]}>{row.date}</Text>
                    <Text style={[styles.tCell, { width: 95, color: BRAND.muted }]}>
                      {row.purchaseId || ''}
                    </Text>
                    <Text style={[styles.tCell, { flex: 2.2, paddingRight: 10 }]}>
                      {row.remarks}
                    </Text>
                    <Text style={[styles.tCell, { width: 56, color: BRAND.muted }]}>
                      {row.percent}
                    </Text>

                    <View style={[styles.pillCell, { width: 130 }]}>
                      {row.creditAmount > 0 ? (
                        <View style={[styles.amtPill, { backgroundColor: BRAND.green }]}>
                          <Text style={styles.amtPillText}>{formatInr(row.creditAmount)}</Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={[styles.pillCell, { width: 120 }]}>
                      {row.debitAmount > 0 ? (
                        <View style={[styles.amtPill, { backgroundColor: BRAND.red }]}>
                          <Text style={styles.amtPillText}>{formatInr(row.debitAmount)}</Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={[styles.pillCell, { width: 140 }]}>
                      <View style={[styles.amtPill, { backgroundColor: BRAND.navy }]}>
                        <Text style={styles.amtPillText}>{formatInr(row.availableAmount)}</Text>
                      </View>
                    </View>
                  </View>
                ))
              )}

              {/* Totals Row */}
              {entries.length > 0 ? (
                <View style={styles.tTotalsRow}>
                  <Text style={[styles.tTotalsLabel, { flex: 1 }]}>Totals:</Text>
                  <Text style={[styles.tTotalsVal, { width: 130, color: BRAND.greenDark }]}>
                    {formatInr(summary.inTotal)}
                  </Text>
                  <Text style={[styles.tTotalsVal, { width: 120, color: BRAND.redDark }]}>
                    {formatInr(summary.outTotal)}
                  </Text>
                  <View style={{ width: 140 }} />
                </View>
              ) : null}
            </View>
          </ScrollView>
        )}

        {/* Pagination Footer */}
        <View style={styles.paginationFooter}>
          <Text style={styles.paginationInfo}>
            Showing {filteredAndSorted.length === 0 ? 0 : (page - 1) * pageSize + 1} to{' '}
            {Math.min(page * pageSize, filteredAndSorted.length)} of {filteredAndSorted.length}{' '}
            entries
          </Text>

          <View style={styles.paginationBtns}>
            <TouchableOpacity
              style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]}
              disabled={page <= 1}
              onPress={() => setPage((p) => Math.max(1, p - 1))}
            >
              <Text style={[styles.pageBtnText, page <= 1 && styles.pageBtnTextDisabled]}>
                Previous
              </Text>
            </TouchableOpacity>

            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => i + 1).map((pNum) => {
              const active = page === pNum;
              return (
                <TouchableOpacity
                  key={pNum}
                  style={[styles.pageNumBtn, active && styles.pageNumBtnActive]}
                  onPress={() => setPage(pNum)}
                >
                  <Text style={[styles.pageNumText, active && styles.pageNumTextActive]}>
                    {pNum}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              style={[styles.pageBtn, page >= totalPages && styles.pageBtnDisabled]}
              disabled={page >= totalPages}
              onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <Text style={[styles.pageBtnText, page >= totalPages && styles.pageBtnTextDisabled]}>
                Next
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Manual Add / Remove Points Modal */}
      <Modal
        visible={adjustModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setAdjustModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {adjustModal === 'add' ? '+ Add Points (Credit)' : '- Remove Points (Debit)'}
              </Text>
              <TouchableOpacity onPress={() => setAdjustModal(null)}>
                <X size={20} color={BRAND.muted} />
              </TouchableOpacity>
            </View>

            <Text style={styles.filterLabel}>Amount (₹ / Points)</Text>
            <TextInput
              style={styles.filterInput}
              keyboardType="numeric"
              value={adjustAmount}
              onChangeText={setAdjustAmount}
              placeholder="e.g. 500"
              placeholderTextColor={BRAND.muted}
            />

            <Text style={[styles.filterLabel, { marginTop: 10 }]}>Remarks</Text>
            <TextInput
              style={styles.filterInput}
              value={adjustRemarks}
              onChangeText={setAdjustRemarks}
              placeholder="Reason for adjustment"
              placeholderTextColor={BRAND.muted}
            />

            <Text style={[styles.filterLabel, { marginTop: 10 }]}>Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.filterInput}
              value={adjustDate}
              onChangeText={setAdjustDate}
            />

            <TouchableOpacity
              style={[
                styles.modalSubmitBtn,
                { backgroundColor: adjustModal === 'add' ? BRAND.greenDark : BRAND.redDark },
              ]}
              onPress={handleSaveAdjustment}
              disabled={adjustSaving}
            >
              <Text style={styles.modalSubmitText}>
                {adjustSaving
                  ? 'Saving...'
                  : adjustModal === 'add'
                  ? 'Confirm Add Points'
                  : 'Confirm Remove Points'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  toggleRow: { flexDirection: 'row', height: 38, borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: BRAND.borderDark },
  toggleBtn: { flex: 1, backgroundColor: BRAND.surface, alignItems: 'center', justifyContent: 'center' },
  toggleBtnActive: { backgroundColor: BRAND.pink },
  toggleText: { fontSize: 12.5, fontWeight: '700', color: BRAND.navy },
  toggleTextActive: { color: '#FFFFFF' },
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
    borderColor: BRAND.pink,
  },
  resetBtnText: { color: BRAND.pink, fontSize: 12.5, fontWeight: '700' },
  kpiRow: { gap: 12 },
  kpiCard: {
    flex: 1,
    backgroundColor: BRAND.surface,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: BRAND.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  kpiIconBox: { width: 42, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  kpiLabel: { fontSize: 12, fontWeight: '600', color: BRAND.muted },
  kpiValue: { fontSize: 20, fontWeight: '800', marginTop: 2 },
  tableCard: {
    backgroundColor: BRAND.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: BRAND.border,
  },
  listHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 },
  listTitle: { fontSize: 16, fontWeight: '800', color: BRAND.navy, flexShrink: 1 },
  quickActionRow: { flexDirection: 'row', gap: 8 },
  addPtsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: BRAND.greenTint,
    borderWidth: 1,
    borderColor: BRAND.green,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addPtsText: { fontSize: 11.5, fontWeight: '700', color: BRAND.greenDark },
  removePtsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: BRAND.redTint,
    borderWidth: 1,
    borderColor: BRAND.red,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  removePtsText: { fontSize: 11.5, fontWeight: '700', color: BRAND.redDark },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 },
  entriesRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  entriesLabel: { fontSize: 12, color: BRAND.muted, fontWeight: '600' },
  entryChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: BRAND.slateBg, borderWidth: 1, borderColor: BRAND.border },
  entryChipActive: { backgroundColor: BRAND.pink, borderColor: BRAND.pink },
  entryChipText: { fontSize: 11.5, fontWeight: '700', color: BRAND.navy },
  entryChipTextActive: { color: '#FFFFFF' },
  toolbarRight: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  exportRow: { flexDirection: 'row', gap: 6 },
  exportBtn: { backgroundColor: BRAND.navy, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  exportBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BRAND.slateBg,
    borderWidth: 1,
    borderColor: BRAND.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 32,
    minWidth: 180,
  },
  searchInput: { flex: 1, fontSize: 12, color: BRAND.navyDark, paddingVertical: 0 },
  loadingBox: { paddingVertical: 48, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, fontWeight: '600', color: BRAND.muted },
  tHead: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BRAND.softPinkBg,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderBottomWidth: 1,
    borderBottomColor: BRAND.border,
  },
  tHeadCellWrap: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tHeadCell: { fontSize: 12, fontWeight: '800', color: BRAND.navy },
  tRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: BRAND.border,
  },
  tRowAlt: { backgroundColor: '#FCF9FF' },
  tCell: { fontSize: 12, color: BRAND.navyDark },
  pillCell: { alignItems: 'center', justifyContent: 'center' },
  amtPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  amtPillText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  tTotalsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BRAND.softPinkBg,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderTopColor: BRAND.border,
  },
  tTotalsLabel: { fontSize: 12.5, fontWeight: '800', color: BRAND.navy },
  tTotalsVal: { fontSize: 12.5, fontWeight: '800', textAlign: 'center' },
  emptyBox: { paddingVertical: 36, alignItems: 'center' },
  emptyText: { fontSize: 13, color: BRAND.muted, fontWeight: '600' },
  paginationFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 14 },
  paginationInfo: { fontSize: 12, color: BRAND.muted, fontWeight: '600' },
  paginationBtns: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pageBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: BRAND.borderDark, backgroundColor: BRAND.surface },
  pageBtnDisabled: { backgroundColor: '#F1F5F9', borderColor: BRAND.border },
  pageBtnText: { fontSize: 12, fontWeight: '700', color: BRAND.navy },
  pageBtnTextDisabled: { color: '#94A3B8' },
  pageNumBtn: { width: 32, height: 32, borderRadius: 6, borderWidth: 1, borderColor: BRAND.borderDark, alignItems: 'center', justifyContent: 'center', backgroundColor: BRAND.surface },
  pageNumBtnActive: { backgroundColor: BRAND.pink, borderColor: BRAND.pink },
  pageNumText: { fontSize: 12, fontWeight: '700', color: BRAND.navy },
  pageNumTextActive: { color: '#FFFFFF' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalCard: { width: '100%', maxWidth: 400, backgroundColor: BRAND.surface, borderRadius: 14, padding: 18, borderWidth: 1, borderColor: BRAND.border },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  modalTitle: { fontSize: 16, fontWeight: '800', color: BRAND.navy },
  modalSubmitBtn: { marginTop: 16, height: 42, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  modalSubmitText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
});
