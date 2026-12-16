import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Search, ArrowDownLeft, ArrowUpRight, Wallet } from 'lucide-react-native';
import { COLORS } from '../theme/colors';
import { ApiService } from '../services/api';

interface TxnRow {
  id: string;
  date: string;
  purchaseId: string;
  remarks: string;
  percent: string;
  creditAmount: number;
  debitAmount: number;
}

export const TransactionReportScreen: React.FC = () => {
  const [partyType, setPartyType] = useState<'Customer' | 'Vendor'>('Customer');
  const [country, setCountry] = useState('All Countries');
  const [stateFilter, setStateFilter] = useState('All States');
  const [city, setCity] = useState('All Cities');
  const [partyCode, setPartyCode] = useState('');
  const [startDate, setStartDate] = useState('01-03-2026');
  const [endDate, setEndDate] = useState('31-12-2026');
  const [tableSearch, setTableSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const [partyInfo, setPartyInfo] = useState<{ name: string; code: string; mobile: string } | null>(null);
  const [summary, setSummary] = useState({ totalIn: 0, totalOut: 0, balance: 0 });
  const [rows, setRows] = useState<TxnRow[]>([]);

  const fetchTransactions = useCallback(async () => {
    if (!partyCode.trim()) return;
    setLoading(true);
    try {
      const qs = `partyType=${partyType}&code=${encodeURIComponent(partyCode.trim())}&startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`;
      const res: any = await (ApiService as any).request?.(`/admin/transaction-report?${qs}`).catch(() => null);
      const d = res?.data || res || {};
      if (d.party) setPartyInfo(d.party);
      if (d.summary) setSummary(d.summary);
      setRows(Array.isArray(d.transactions) ? d.transactions : []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [partyType, partyCode, startDate, endDate]);

  const handleReset = () => {
    setCountry('All Countries');
    setStateFilter('All States');
    setCity('All Cities');
    setPartyCode('');
    setStartDate('01-03-2026');
    setEndDate('31-12-2026');
    setTableSearch('');
    setPartyInfo(null);
    setSummary({ totalIn: 0, totalOut: 0, balance: 0 });
    setRows([]);
  };

  const filteredRows = rows.filter((r) => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      r.id.toLowerCase().includes(q) ||
      r.remarks.toLowerCase().includes(q) ||
      r.purchaseId.toLowerCase().includes(q)
    );
  });

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.pageTitle}>Transaction Report</Text>

      {/* Filter Card */}
      <View style={styles.card}>
        <View style={styles.filterRow}>
          <View style={styles.filterField}>
            <Text style={styles.label}>Select Party Type *</Text>
            <View style={styles.toggleRow}>
              {(['Customer', 'Vendor'] as const).map((pt) => (
                <TouchableOpacity
                  key={pt}
                  style={[styles.toggleBtn, partyType === pt && styles.toggleBtnActive]}
                  onPress={() => setPartyType(pt)}
                >
                  <Text style={[styles.toggleText, partyType === pt && styles.toggleTextActive]}>{pt}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={styles.filterField}>
            <Text style={styles.label}>Country</Text>
            <TextInput style={styles.input} value={country} onChangeText={setCountry} />
          </View>
          <View style={styles.filterField}>
            <Text style={styles.label}>State</Text>
            <TextInput style={styles.input} value={stateFilter} onChangeText={setStateFilter} />
          </View>
          <View style={styles.filterField}>
            <Text style={styles.label}>City</Text>
            <TextInput style={styles.input} value={city} onChangeText={setCity} />
          </View>
        </View>

        <View style={[styles.filterRow, { marginTop: 10 }]}>
          <View style={[styles.filterField, { minWidth: 180 }]}>
            <Text style={styles.label}>{partyType} Code or Mobile *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. WMP000289"
              placeholderTextColor="#94A3B8"
              value={partyCode}
              onChangeText={setPartyCode}
            />
          </View>
          <View style={styles.filterField}>
            <Text style={styles.label}>Start Date</Text>
            <TextInput style={styles.input} value={startDate} onChangeText={setStartDate} />
          </View>
          <View style={styles.filterField}>
            <Text style={styles.label}>End Date</Text>
            <TextInput style={styles.input} value={endDate} onChangeText={setEndDate} />
          </View>
          <TouchableOpacity style={styles.searchBtn} onPress={fetchTransactions}>
            <Search size={14} color="#FFFFFF" />
            <Text style={styles.searchBtnText}>Search</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.resetBtn} onPress={handleReset}>
            <Text style={styles.resetBtnText}>Reset All</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Summary Cards: In, Out, Balance */}
      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <View style={[styles.kpiIcon, { backgroundColor: '#DBEAFE' }]}>
            <ArrowDownLeft size={18} color="#2563EB" />
          </View>
          <View>
            <Text style={styles.kpiLabel}>In</Text>
            <Text style={[styles.kpiValue, { color: '#2563EB' }]}>₹{summary.totalIn.toFixed(2)}</Text>
          </View>
        </View>
        <View style={styles.kpiCard}>
          <View style={[styles.kpiIcon, { backgroundColor: '#FEE2E2' }]}>
            <ArrowUpRight size={18} color="#DC2626" />
          </View>
          <View>
            <Text style={styles.kpiLabel}>Out</Text>
            <Text style={[styles.kpiValue, { color: '#DC2626' }]}>₹{summary.totalOut.toFixed(2)}</Text>
          </View>
        </View>
        <View style={styles.kpiCard}>
          <View style={[styles.kpiIcon, { backgroundColor: '#DCFCE7' }]}>
            <Wallet size={18} color="#16A34A" />
          </View>
          <View>
            <Text style={styles.kpiLabel}>Balance</Text>
            <Text style={[styles.kpiValue, { color: '#16A34A' }]}>₹{summary.balance.toFixed(2)}</Text>
          </View>
        </View>
      </View>

      {/* Transaction List */}
      <View style={styles.card}>
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>
            Transaction List
            {partyInfo ? ` - ${partyType}: ${partyInfo.name} [Code: ${partyInfo.code}] [Mobile: ${partyInfo.mobile}]` : ''}
          </Text>
          <View style={styles.tableSearchWrap}>
            <Search size={14} color="#64748B" />
            <TextInput
              style={styles.tableSearchInput}
              placeholder="Search..."
              placeholderTextColor="#94A3B8"
              value={tableSearch}
              onChangeText={setTableSearch}
            />
          </View>
        </View>

        {loading ? (
          <ActivityIndicator size="small" color={COLORS.purple} style={{ paddingVertical: 24 }} />
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator>
            <View style={{ minWidth: 920 }}>
              <View style={[styles.tableRow, styles.tableHeader]}>
                <Text style={[styles.cell, { width: 80 }, styles.headerText]}>ID</Text>
                <Text style={[styles.cell, { width: 100 }, styles.headerText]}>Date</Text>
                <Text style={[styles.cell, { width: 100 }, styles.headerText]}>Purchase ID</Text>
                <Text style={[styles.cell, { flex: 1, minWidth: 320 }, styles.headerText]}>Remarks</Text>
                <Text style={[styles.cell, { width: 60 }, styles.headerText]}>%</Text>
                <Text style={[styles.cell, { width: 120 }, styles.headerText]}>Credit Amount</Text>
                <Text style={[styles.cell, { width: 120 }, styles.headerText]}>Debit Amount</Text>
              </View>
              {filteredRows.length === 0 ? (
                <Text style={styles.emptyText}>
                  {partyCode.trim()
                    ? 'No transactions found for the selected criteria.'
                    : `Enter a ${partyType} Code or Mobile and tap Search to view transactions.`}
                </Text>
              ) : (
                filteredRows.map((row) => (
                  <View key={row.id} style={styles.tableRow}>
                    <Text style={[styles.cell, { width: 80 }, styles.cellText]}>{row.id}</Text>
                    <Text style={[styles.cell, { width: 100 }, styles.cellText]}>{row.date}</Text>
                    <Text style={[styles.cell, { width: 100 }, styles.cellText]}>{row.purchaseId || '-'}</Text>
                    <Text style={[styles.cell, { flex: 1, minWidth: 320 }, styles.cellText]}>{row.remarks}</Text>
                    <Text style={[styles.cell, { width: 60 }, styles.cellText]}>{row.percent || ''}</Text>
                    <View style={[styles.cell, { width: 120 }]}>
                      {row.creditAmount > 0 ? (
                        <Text style={styles.creditPill}>₹{row.creditAmount.toFixed(2)}</Text>
                      ) : null}
                    </View>
                    <View style={[styles.cell, { width: 120 }]}>
                      {row.debitAmount > 0 ? (
                        <Text style={styles.debitPill}>₹{row.debitAmount.toFixed(2)}</Text>
                      ) : null}
                    </View>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  pageTitle: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' },
  filterField: { flex: 1, minWidth: 140 },
  label: { fontSize: 11, fontWeight: '700', color: '#475569', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12, color: '#0F172A', backgroundColor: '#F8FAFC' },
  toggleRow: { flexDirection: 'row', borderWidth: 1, borderColor: '#2563EB', borderRadius: 8, overflow: 'hidden' },
  toggleBtn: { flex: 1, paddingVertical: 7, alignItems: 'center', backgroundColor: '#FFFFFF' },
  toggleBtnActive: { backgroundColor: '#2563EB' },
  toggleText: { fontSize: 12, fontWeight: '700', color: '#2563EB' },
  toggleTextActive: { color: '#FFFFFF' },
  searchBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#2563EB', paddingHorizontal: 16, paddingVertical: 9, borderRadius: 8 },
  searchBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  resetBtn: { backgroundColor: '#F3E8FF', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8 },
  resetBtnText: { color: '#7E22CE', fontSize: 12, fontWeight: '700' },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { flex: 1, minWidth: 160, backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#E2E8F0', flexDirection: 'row', alignItems: 'center', gap: 12 },
  kpiIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  kpiLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  kpiValue: { fontSize: 17, fontWeight: '800', marginTop: 2 },
  listHeader: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 },
  listTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A', flex: 1 },
  tableSearchWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, gap: 6, width: 180 },
  tableSearchInput: { flex: 1, fontSize: 12, color: '#0F172A' },
  tableRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F1F5F9', paddingVertical: 9 },
  tableHeader: { backgroundColor: '#F8FAFC', borderBottomColor: '#E2E8F0' },
  cell: { paddingHorizontal: 6 },
  headerText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  cellText: { fontSize: 12, color: '#334155' },
  creditPill: { backgroundColor: '#16A34A', color: '#FFFFFF', fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, alignSelf: 'flex-start' },
  debitPill: { backgroundColor: '#DC2626', color: '#FFFFFF', fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, alignSelf: 'flex-start' },
  emptyText: { textAlign: 'center', paddingVertical: 22, fontSize: 12, color: '#64748B' },
});
