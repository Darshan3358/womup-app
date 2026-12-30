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
  Image,
} from 'react-native';
import { LifeBuoy, RefreshCw, Search, MessageSquare, CheckCircle2, X } from 'lucide-react-native';
import { NEST_API_BASE_URL } from '../services/api';

interface RoleSupportTicketsScreenProps {
  mode: 'VENDOR_DARKSTORE' | 'RIDER';
}

const STATUS_FILTERS = ['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const;

export const RoleSupportTicketsScreen: React.FC<RoleSupportTicketsScreenProps> = ({ mode }) => {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  const [selectedTicket, setSelectedTicket] = useState<any | null>(null);
  const [replyText, setReplyText] = useState('');
  const [nextStatus, setNextStatus] = useState<'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'>('IN_PROGRESS');
  const [saving, setSaving] = useState(false);

  const isVendorMode = mode === 'VENDOR_DARKSTORE';
  const endpointBase = isVendorMode
    ? `${NEST_API_BASE_URL}/admin/support/vendor-darkstore`
    : `${NEST_API_BASE_URL}/admin/support/riders`;

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'ALL') qs.append('status', statusFilter);
      if (isVendorMode && roleFilter !== 'ALL') qs.append('role', roleFilter);
      if (search.trim()) qs.append('search', search.trim());
      const res = await fetch(`${endpointBase}?${qs.toString()}`);
      const data = await res.json();
      setTickets(Array.isArray(data?.tickets) ? data.tickets : []);
    } catch (e) {
      console.warn('Failed loading support tickets:', e);
    } finally {
      setLoading(false);
    }
  }, [endpointBase, isVendorMode, roleFilter, search, statusFilter]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const handleOpenReply = (t: any) => {
    setSelectedTicket(t);
    setReplyText(t.adminResponse || '');
    setNextStatus((t.status || 'IN_PROGRESS').toUpperCase());
  };

  const handleSaveReply = async () => {
    if (!selectedTicket) return;
    setSaving(true);
    try {
      const id = selectedTicket.id || selectedTicket._id;
      const res = await fetch(`${endpointBase}/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          adminResponse: replyText.trim(),
          resolvedBy: 'Admin',
          sourceCollection: selectedTicket.sourceCollection,
        }),
      });
      const data = await res.json();
      if (data?.success) {
        setSelectedTicket(null);
        fetchTickets();
      }
    } catch (e) {
      console.warn('Failed updating ticket:', e);
    } finally {
      setSaving(false);
    }
  };

  const getStatusStyle = (status: string) => {
    switch ((status || '').toUpperCase()) {
      case 'RESOLVED':
      case 'CLOSED':
        return { bg: '#ECFDF5', text: '#059669' };
      case 'IN_PROGRESS':
        return { bg: '#EFF6FF', text: '#2563EB' };
      default:
        return { bg: '#FFF1F7', text: '#FF3B98' };
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={styles.iconBox}>
            <LifeBuoy size={20} color="#FF3B98" />
          </View>
          <View>
            <Text style={styles.title}>
              {isVendorMode ? 'Vendor & Dark Store Support' : 'Rider Support'}
            </Text>
            <Text style={styles.subtitle}>
              {isVendorMode
                ? 'Manage tickets from Vendor stores & Dark Store hubs'
                : 'Manage delivery partner queries, payouts & order issues'}
            </Text>
          </View>
        </View>
        <TouchableOpacity onPress={fetchTickets} style={styles.refreshBtn}>
          <RefreshCw size={16} color="#071B52" />
          <Text style={styles.refreshText}>Refresh</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.controls}>
        <View style={styles.searchBox}>
          <Search size={16} color="#64748B" />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search ticket #, store/rider name, mobile..."
            placeholderTextColor="#94A3B8"
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {isVendorMode &&
            (['ALL', 'VENDOR', 'DARK_STORE'] as const).map((r) => (
              <TouchableOpacity
                key={r}
                onPress={() => setRoleFilter(r)}
                style={[styles.chip, roleFilter === r && styles.chipActive]}
              >
                <Text style={[styles.chipText, roleFilter === r && styles.chipTextActive]}>
                  {r === 'ALL' ? 'All Roles' : r === 'VENDOR' ? 'Vendor' : 'Dark Store'}
                </Text>
              </TouchableOpacity>
            ))}

          {STATUS_FILTERS.map((st) => (
            <TouchableOpacity
              key={st}
              onPress={() => setStatusFilter(st)}
              style={[styles.chip, statusFilter === st && styles.chipActive]}
            >
              <Text style={[styles.chipText, statusFilter === st && styles.chipTextActive]}>
                {st.replace('_', ' ')}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#FF3B98" />
        </View>
      ) : tickets.length === 0 ? (
        <View style={styles.center}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: '#64748B' }}>
            No support tickets found.
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {tickets.map((t) => {
            const badge = getStatusStyle(t.status);
            return (
              <View key={t.id || t._id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Text style={styles.ticketNo}>{t.ticketNumber || 'TICKET'}</Text>
                    <View style={styles.rolePill}>
                      <Text style={styles.rolePillText}>{t.role || (isVendorMode ? 'VENDOR' : 'RIDER')}</Text>
                    </View>
                    <Text style={styles.categoryText}>{t.category}</Text>
                  </View>
                  <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.statusPillText, { color: badge.text }]}>{t.status}</Text>
                  </View>
                </View>

                <Text style={styles.subject}>{t.subject || t.category}</Text>
                <Text style={styles.message}>{t.message}</Text>

                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>
                    {isVendorMode
                      ? `${t.storeName || t.customerName || 'Vendor'} ${t.entityCode ? `(${t.entityCode})` : ''} • ${t.customerPhone || ''}`
                      : `${t.riderName || 'Rider'} ${t.riderCode ? `(${t.riderCode})` : ''} • ${t.riderPhone || ''}`}
                  </Text>
                  <Text style={styles.metaText}>
                    {t.createdAt ? new Date(t.createdAt).toLocaleString() : ''}
                  </Text>
                </View>

                {t.proofUrl ? (
                  <Image source={{ uri: t.proofUrl }} style={{ width: 90, height: 60, borderRadius: 8, marginTop: 8 }} />
                ) : null}

                {t.adminResponse ? (
                  <View style={styles.replyBox}>
                    <Text style={styles.replyLabel}>Admin Reply:</Text>
                    <Text style={styles.replyValue}>{t.adminResponse}</Text>
                  </View>
                ) : null}

                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10 }}>
                  <TouchableOpacity onPress={() => handleOpenReply(t)} style={styles.actionBtn}>
                    <MessageSquare size={14} color="#FFFFFF" />
                    <Text style={styles.actionBtnText}>Reply / Update Status</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}

      <Modal visible={!!selectedTicket} transparent animationType="fade" onRequestClose={() => setSelectedTicket(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#071B52' }}>
                Update Ticket {selectedTicket?.ticketNumber}
              </Text>
              <TouchableOpacity onPress={() => setSelectedTicket(null)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>Status</Text>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
              {(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const).map((st) => (
                <TouchableOpacity
                  key={st}
                  onPress={() => setNextStatus(st)}
                  style={[styles.chip, nextStatus === st && styles.chipActive]}
                >
                  <Text style={[styles.chipText, nextStatus === st && styles.chipTextActive]}>
                    {st.replace('_', ' ')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.modalLabel}>Admin Reply / Resolution Note</Text>
            <TextInput
              style={styles.replyInput}
              value={replyText}
              onChangeText={setReplyText}
              multiline
              numberOfLines={4}
              placeholder="Write response to vendor / dark store / rider..."
              placeholderTextColor="#94A3B8"
            />

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
              <TouchableOpacity onPress={() => setSelectedTicket(null)} style={styles.cancelBtn}>
                <Text style={{ fontWeight: '700', color: '#475569' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSaveReply} disabled={saving} style={styles.saveBtn}>
                {saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : <CheckCircle2 size={15} color="#FFFFFF" />}
                <Text style={{ fontWeight: '700', color: '#FFFFFF' }}>{saving ? 'Saving...' : 'Save Update'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC', padding: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  iconBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#FFF1F7', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: '#071B52' },
  subtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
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
  ticketNo: { fontSize: 13, fontWeight: '800', color: '#071B52' },
  rolePill: { backgroundColor: '#EEF2FF', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  rolePillText: { fontSize: 10, fontWeight: '800', color: '#4338CA' },
  categoryText: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  statusPill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 },
  statusPillText: { fontSize: 11, fontWeight: '800' },
  subject: { fontSize: 14, fontWeight: '700', color: '#0F172A', marginBottom: 4 },
  message: { fontSize: 13, color: '#475569', lineHeight: 18 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, flexWrap: 'wrap', gap: 6 },
  metaText: { fontSize: 11, color: '#64748B' },
  replyBox: { marginTop: 8, padding: 10, borderRadius: 8, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' },
  replyLabel: { fontSize: 11, fontWeight: '800', color: '#071B52' },
  replyValue: { fontSize: 12, color: '#334155', marginTop: 2 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FF3B98', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  actionBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 16, width: '100%', maxWidth: 480, padding: 18 },
  modalLabel: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 6 },
  replyInput: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, fontSize: 13, color: '#0F172A', minHeight: 90, textAlignVertical: 'top' },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8, backgroundColor: '#F1F5F9' },
  saveBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 8, backgroundColor: '#FF3B98' },
});
