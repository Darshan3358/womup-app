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
  Alert,
  Platform,
} from 'react-native';
import { Store, RefreshCw, Search, Trash2, UserPlus, MessageSquare, X, CheckCircle2, Download } from 'lucide-react-native';
import { NEST_API_BASE_URL } from '../services/api';
import { CreateDarkStoreModal } from './modals/CreateDarkStoreModal';

const STATUS_TABS = ['ALL', 'PENDING', 'CONTACTED', 'APPROVED', 'REJECTED'] as const;

export const DarkStoreRequestsScreen: React.FC = () => {
  const [requests, setRequests] = useState<any[]>([]);
  const [counts, setCounts] = useState({ total: 0, pending: 0, contacted: 0, approved: 0, rejected: 0 });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  // Detail / Status Modal
  const [activeReq, setActiveReq] = useState<any | null>(null);
  const [nextStatus, setNextStatus] = useState<string>('CONTACTED');
  const [adminNotes, setAdminNotes] = useState<string>('');
  const [savingStatus, setSavingStatus] = useState(false);

  // Convert to Dark Store Modal
  const [convertingReq, setConvertingReq] = useState<any | null>(null);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'ALL') qs.append('status', statusFilter);
      if (search.trim()) qs.append('search', search.trim());
      const res = await fetch(`${NEST_API_BASE_URL}/admin/store-requests?${qs.toString()}`);
      const data = await res.json();
      setRequests(Array.isArray(data?.requests) ? data.requests : []);
      if (data?.counts) setCounts(data.counts);
    } catch (e) {
      console.warn('Failed loading dark store requests:', e);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleOpenEdit = (r: any) => {
    setActiveReq(r);
    setNextStatus((r.status || 'PENDING').toUpperCase());
    setAdminNotes(r.adminNotes || '');
  };

  const handleSaveStatus = async () => {
    if (!activeReq) return;
    setSavingStatus(true);
    try {
      const id = activeReq.id || activeReq._id;
      const res = await fetch(`${NEST_API_BASE_URL}/admin/store-requests/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          adminNotes: adminNotes.trim(),
          reviewedBy: 'Admin',
        }),
      });
      const data = await res.json();
      if (data?.success) {
        setActiveReq(null);
        fetchRequests();
      }
    } finally {
      setSavingStatus(false);
    }
  };

  const handleDelete = async (r: any) => {
    const id = r.id || r._id;
    const doDelete = async () => {
      await fetch(`${NEST_API_BASE_URL}/admin/store-requests/${id}`, { method: 'DELETE' });
      fetchRequests();
    };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(`Delete dark store request ${r.requestId}?`)) {
        await doDelete();
      }
      return;
    }
    Alert.alert('Delete Request?', `Remove ${r.requestId}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: doDelete },
    ]);
  };

  const handleExportCsv = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const headers = ['Request ID', 'Name', 'Mobile', 'Email', 'City', 'Pincode', 'Category', 'Status', 'Date'];
    const rows = requests.map((r) => [
      r.requestId || '',
      r.name || '',
      r.mobile || '',
      r.email || '',
      r.city || '',
      r.pincode || '',
      r.categoryName || '',
      r.status || '',
      r.createdAt ? new Date(r.createdAt).toLocaleString() : '',
    ]);
    const csv = [headers, ...rows].map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dark_store_requests_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusStyle = (st: string) => {
    switch ((st || '').toUpperCase()) {
      case 'APPROVED':
        return { bg: '#ECFDF5', text: '#059669' };
      case 'CONTACTED':
        return { bg: '#EFF6FF', text: '#2563EB' };
      case 'REJECTED':
        return { bg: '#FEF2F2', text: '#DC2626' };
      default:
        return { bg: '#FFFBEB', text: '#D97706' };
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={styles.iconBox}>
            <Store size={20} color="#FF3B98" />
          </View>
          <View>
            <Text style={styles.title}>Dark Store Requests</Text>
            <Text style={styles.subtitle}>Manage inbound "Be a Dark Store" enquiries & convert to dark store accounts</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {Platform.OS === 'web' && (
            <TouchableOpacity onPress={handleExportCsv} style={styles.navyBtn}>
              <Download size={14} color="#FFFFFF" />
              <Text style={styles.navyBtnText}>CSV</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={fetchRequests} style={styles.refreshBtn}>
            <RefreshCw size={15} color="#071B52" />
            <Text style={styles.refreshText}>Refresh</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Filters */}
      <View style={styles.controls}>
        <View style={styles.searchBox}>
          <Search size={16} color="#64748B" />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search request ID, name, mobile, email, city, pincode..."
            placeholderTextColor="#94A3B8"
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {STATUS_TABS.map((st) => {
            const cnt =
              st === 'ALL'
                ? counts.total
                : st === 'PENDING'
                ? counts.pending
                : st === 'CONTACTED'
                ? counts.contacted
                : st === 'APPROVED'
                ? counts.approved
                : counts.rejected;
            const active = statusFilter === st;
            return (
              <TouchableOpacity
                key={st}
                onPress={() => setStatusFilter(st)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {st} ({cnt})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#FF3B98" />
        </View>
      ) : requests.length === 0 ? (
        <View style={styles.center}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: '#64748B' }}>No dark store requests found.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {requests.map((r) => {
            const badge = statusStyle(r.status);
            return (
              <View key={r.id || r._id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Text style={styles.reqId}>{r.requestId}</Text>
                    <View style={styles.catPill}>
                      <Text style={styles.catPillText}>{r.categoryName}</Text>
                    </View>
                  </View>
                  <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.statusPillText, { color: badge.text }]}>{r.status}</Text>
                  </View>
                </View>

                <Text style={styles.name}>{r.name}</Text>
                <Text style={styles.meta}>
                  {r.mobile} • {r.email}
                </Text>
                <Text style={styles.meta}>
                  {r.city} — Pincode: {r.pincode} • {r.createdAt ? new Date(r.createdAt).toLocaleString() : ''}
                </Text>

                {r.adminNotes ? (
                  <View style={styles.noteBox}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#071B52' }}>Admin Remark:</Text>
                    <Text style={{ fontSize: 12, color: '#334155', marginTop: 2 }}>{r.adminNotes}</Text>
                  </View>
                ) : null}

                <View style={styles.actionsRow}>
                  <TouchableOpacity onPress={() => handleOpenEdit(r)} style={styles.softBtn}>
                    <MessageSquare size={14} color="#071B52" />
                    <Text style={styles.softBtnText}>Status / Remark</Text>
                  </TouchableOpacity>

                  {r.status !== 'APPROVED' && (
                    <TouchableOpacity onPress={() => setConvertingReq(r)} style={styles.pinkBtn}>
                      <UserPlus size={14} color="#FFFFFF" />
                      <Text style={styles.pinkBtnText}>Create Dark Store</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity onPress={() => handleDelete(r)} style={styles.delBtn}>
                    <Trash2 size={14} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* Status & Remark Modal */}
      <Modal visible={!!activeReq} transparent animationType="fade" onRequestClose={() => setActiveReq(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#071B52' }}>
                Update {activeReq?.requestId}
              </Text>
              <TouchableOpacity onPress={() => setActiveReq(null)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>Status</Text>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
              {(['PENDING', 'CONTACTED', 'APPROVED', 'REJECTED'] as const).map((st) => (
                <TouchableOpacity
                  key={st}
                  onPress={() => setNextStatus(st)}
                  style={[styles.chip, nextStatus === st && styles.chipActive]}
                >
                  <Text style={[styles.chipText, nextStatus === st && styles.chipTextActive]}>{st}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.modalLabel}>Admin Remark</Text>
            <TextInput
              style={styles.remarkInput}
              value={adminNotes}
              onChangeText={setAdminNotes}
              multiline
              numberOfLines={3}
              placeholder="Add follow-up notes or rejection reason..."
              placeholderTextColor="#94A3B8"
            />

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
              <TouchableOpacity onPress={() => setActiveReq(null)} style={styles.softBtn}>
                <Text style={styles.softBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSaveStatus} disabled={savingStatus} style={styles.pinkBtn}>
                {savingStatus ? <ActivityIndicator size="small" color="#FFFFFF" /> : <CheckCircle2 size={15} color="#FFFFFF" />}
                <Text style={styles.pinkBtnText}>{savingStatus ? 'Saving...' : 'Save'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Convert to Dark Store (Pre-filled 5-step modal) */}
      <CreateDarkStoreModal
        visible={!!convertingReq}
        prefillRequest={convertingReq}
        onClose={() => setConvertingReq(null)}
        onSaved={async (createdStore) => {
          if (convertingReq) {
            const reqId = convertingReq.id || convertingReq._id;
            const createdId = createdStore?.id || createdStore?._id || '';
            await fetch(`${NEST_API_BASE_URL}/admin/store-requests/${reqId}/status`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                status: 'APPROVED',
                reviewedBy: 'Admin',
                convertedStoreId: createdId,
                adminNotes: createdStore?.code
                  ? `Converted to Dark Store (${createdStore.code})`
                  : 'Converted to Dark Store Account',
              }),
            }).catch(() => {});
          }
          setConvertingReq(null);
          fetchRequests();
        }}
      />
    </View>
  );
};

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
  controls: { gap: 10, marginBottom: 14 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  chipActive: { backgroundColor: '#FFF1F7', borderColor: '#FF3B98' },
  chipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  chipTextActive: { color: '#FF3B98' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  list: { gap: 12, paddingBottom: 80 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  reqId: { fontSize: 13, fontWeight: '800', color: '#071B52' },
  catPill: { backgroundColor: '#EEF2FF', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  catPillText: { fontSize: 11, fontWeight: '700', color: '#4338CA' },
  statusPill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 },
  statusPillText: { fontSize: 11, fontWeight: '800' },
  name: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 2 },
  meta: { fontSize: 12.5, color: '#475569', marginTop: 2 },
  noteBox: { marginTop: 8, padding: 10, borderRadius: 8, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' },
  actionsRow: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8, marginTop: 12, flexWrap: 'wrap' },
  softBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#F1F5F9', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  softBtnText: { fontSize: 12, fontWeight: '700', color: '#071B52' },
  pinkBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FF3B98', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  pinkBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  delBtn: { padding: 8, borderRadius: 8, backgroundColor: '#FEF2F2' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 16, width: '100%', maxWidth: 460, padding: 18 },
  modalLabel: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 6 },
  remarkInput: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, fontSize: 13, color: '#0F172A', minHeight: 80, textAlignVertical: 'top' },
});
