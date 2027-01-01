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
  Switch,
} from 'react-native';
import { MapPin, Plus, Search, RefreshCw, Pencil, Trash2, X, CheckCircle2 } from 'lucide-react-native';
import { NEST_API_BASE_URL } from '../services/api';

export const MasterCitiesScreen: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [countries, setCountries] = useState<string[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [countryFilter, setCountryFilter] = useState('ALL');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Add / Edit Modal
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [formCountry, setFormCountry] = useState('India');
  const [formState, setFormState] = useState('Gujarat');
  const [formCity, setFormCity] = useState('');
  const [formActive, setFormActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const fetchCities = useCallback(async (targetPage = page) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (countryFilter !== 'ALL') qs.append('country', countryFilter);
      if (stateFilter !== 'ALL') qs.append('state', stateFilter);
      if (search.trim()) qs.append('search', search.trim());
      qs.append('page', String(targetPage));
      qs.append('limit', '50');

      const res = await fetch(`${NEST_API_BASE_URL}/admin/master-cities?${qs.toString()}`);
      const data = await res.json();
      setItems(Array.isArray(data?.items) ? data.items : []);
      setTotal(Number(data?.total || 0));
      if (Array.isArray(data?.countries)) setCountries(data.countries);
      if (Array.isArray(data?.states)) setStates(data.states);
    } catch (e) {
      console.warn('Failed loading master cities:', e);
    } finally {
      setLoading(false);
    }
  }, [countryFilter, stateFilter, search, page]);

  useEffect(() => {
    fetchCities(page);
  }, [fetchCities, page]);

  const openAdd = () => {
    setEditingItem(null);
    setFormCountry(countryFilter !== 'ALL' ? countryFilter : 'India');
    setFormState(stateFilter !== 'ALL' ? stateFilter : 'Gujarat');
    setFormCity('');
    setFormActive(true);
    setErrMsg(null);
    setModalVisible(true);
  };

  const openEdit = (item: any) => {
    setEditingItem(item);
    setFormCountry(item.country || 'India');
    setFormState(item.state || '');
    setFormCity(item.cityName || '');
    setFormActive(item.isActive !== false);
    setErrMsg(null);
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!formCountry.trim() || !formState.trim() || !formCity.trim()) {
      setErrMsg('Country, State, and City Name are all required.');
      return;
    }
    setSaving(true);
    setErrMsg(null);
    try {
      const url = editingItem
        ? `${NEST_API_BASE_URL}/admin/master-cities/${editingItem.id}`
        : `${NEST_API_BASE_URL}/admin/master-cities`;
      const res = await fetch(url, {
        method: editingItem ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          country: formCountry.trim(),
          state: formState.trim(),
          cityName: formCity.trim(),
          isActive: formActive,
        }),
      });
      const data = await res.json();
      if (!data?.success) {
        setErrMsg(data?.message || 'Failed saving city.');
        return;
      }
      setModalVisible(false);
      fetchCities(page);
    } catch (e: any) {
      setErrMsg(e?.message || 'Network error.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: any) => {
    const doDel = async () => {
      await fetch(`${NEST_API_BASE_URL}/admin/master-cities/${item.id}`, { method: 'DELETE' });
      fetchCities(page);
    };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(`Delete ${item.cityName} (${item.state})?`)) {
        await doDel();
      }
      return;
    }
    Alert.alert('Delete City?', `Remove ${item.cityName}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: doDel },
    ]);
  };

  const totalPages = Math.max(1, Math.ceil(total / 50));

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={styles.iconBox}>
            <MapPin size={20} color="#FF3B98" />
          </View>
          <View>
            <Text style={styles.title}>Cities, States &amp; Countries</Text>
            <Text style={styles.subtitle}>
              100% database-driven master list for both Dark Store &amp; Local Store Vendor dropdowns ({total.toLocaleString('en-IN')} cities)
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity onPress={() => fetchCities(page)} style={styles.refreshBtn}>
            <RefreshCw size={15} color="#071B52" />
            <Text style={styles.refreshText}>Refresh</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={openAdd} style={styles.pinkBtn}>
            <Plus size={15} color="#FFFFFF" />
            <Text style={styles.pinkBtnText}>Add City / State</Text>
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
            onChangeText={(txt) => {
              setSearch(txt);
              setPage(1);
            }}
            placeholder="Search city, state, or country..."
            placeholderTextColor="#94A3B8"
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {['ALL', ...countries].map((c) => {
            const active = countryFilter === c;
            return (
              <TouchableOpacity
                key={c}
                onPress={() => {
                  setCountryFilter(c);
                  setStateFilter('ALL');
                  setPage(1);
                }}
                style={[styles.chip, active && styles.chipNavy]}
              >
                <Text style={[styles.chipText, active && { color: '#FFFFFF' }]}>
                  {c === 'ALL' ? 'All Countries' : c}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {['ALL', ...states].map((st) => {
            const active = stateFilter === st;
            return (
              <TouchableOpacity
                key={st}
                onPress={() => {
                  setStateFilter(st);
                  setPage(1);
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {st === 'ALL' ? `All States (${states.length})` : st}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Table */}
      <View style={styles.tableCard}>
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#FF3B98" />
          </View>
        ) : items.length === 0 ? (
          <View style={styles.center}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: '#64748B' }}>No cities found.</Text>
          </View>
        ) : (
          <ScrollView style={{ flex: 1 }}>
            <View style={styles.tHead}>
              <Text style={[styles.th, { width: 70 }]}>ID</Text>
              <Text style={[styles.th, { flex: 1 }]}>Country</Text>
              <Text style={[styles.th, { flex: 1.4 }]}>State</Text>
              <Text style={[styles.th, { flex: 1.5 }]}>City Name</Text>
              <Text style={[styles.th, { width: 90, textAlign: 'center' }]}>Status</Text>
              <Text style={[styles.th, { width: 100, textAlign: 'right' }]}>Actions</Text>
            </View>
            {items.map((it, idx) => (
              <View key={it.id} style={[styles.tRow, idx % 2 === 1 && { backgroundColor: '#FAFAFC' }]}>
                <Text style={[styles.td, { width: 70, fontWeight: '700', color: '#64748B' }]}>{it.seqId || idx + 1}</Text>
                <Text style={[styles.td, { flex: 1 }]}>{it.country}</Text>
                <Text style={[styles.td, { flex: 1.4, fontWeight: '600' }]}>{it.state}</Text>
                <Text style={[styles.td, { flex: 1.5, fontWeight: '800', color: '#071B52' }]}>{it.cityName}</Text>
                <View style={{ width: 90, alignItems: 'center' }}>
                  <View style={[styles.statusPill, { backgroundColor: it.isActive ? '#ECFDF5' : '#FEF2F2' }]}>
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: it.isActive ? '#059669' : '#DC2626' }}>
                      {it.isActive ? 'ACTIVE' : 'OFF'}
                    </Text>
                  </View>
                </View>
                <View style={{ width: 100, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }}>
                  <TouchableOpacity onPress={() => openEdit(it)} style={styles.editIconBtn}>
                    <Pencil size={13} color="#4F46E5" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDelete(it)} style={styles.delIconBtn}>
                    <Trash2 size={13} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </ScrollView>
        )}

        <View style={styles.pgRow}>
          <Text style={{ fontSize: 12, color: '#64748B' }}>
            Page {page} of {totalPages} ({total.toLocaleString('en-IN')} total cities)
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity disabled={page <= 1} onPress={() => setPage((p) => Math.max(1, p - 1))} style={styles.pgBtn}>
              <Text style={styles.pgBtnText}>Previous</Text>
            </TouchableOpacity>
            <TouchableOpacity disabled={page >= totalPages} onPress={() => setPage((p) => Math.min(totalPages, p + 1))} style={styles.pgBtn}>
              <Text style={styles.pgBtnText}>Next</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Add / Edit Modal */}
      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#071B52' }}>
                {editingItem ? 'Edit City / State' : 'Add City / State / Country'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Country *</Text>
            <TextInput style={styles.input} value={formCountry} onChangeText={setFormCountry} placeholder="India" />

            <Text style={styles.label}>State *</Text>
            <TextInput style={styles.input} value={formState} onChangeText={setFormState} placeholder="Gujarat" />

            <Text style={styles.label}>City Name *</Text>
            <TextInput style={styles.input} value={formCity} onChangeText={setFormCity} placeholder="AHMEDABAD" />

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
              <Text style={styles.label}>Active in Dropdowns</Text>
              <Switch value={formActive} onValueChange={setFormActive} />
            </View>

            {errMsg ? <Text style={{ color: '#DC2626', fontSize: 12, fontWeight: '700', marginTop: 8 }}>{errMsg}</Text> : null}

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.refreshBtn}>
                <Text style={styles.refreshText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSave} disabled={saving} style={styles.pinkBtn}>
                {saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : <CheckCircle2 size={15} color="#FFFFFF" />}
                <Text style={styles.pinkBtnText}>{saving ? 'Saving...' : 'Save'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC', padding: 18, paddingBottom: 76 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 },
  iconBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#FFF1F7', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: '#071B52' },
  subtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  refreshBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  refreshText: { fontSize: 12, fontWeight: '700', color: '#071B52' },
  pinkBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FF3B98', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  pinkBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  controls: { gap: 8, marginBottom: 12 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  chipNavy: { backgroundColor: '#071B52', borderColor: '#071B52' },
  chipActive: { backgroundColor: '#FFF1F7', borderColor: '#FF3B98' },
  chipText: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  chipTextActive: { color: '#FF3B98' },
  tableCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  tHead: { flexDirection: 'row', backgroundColor: '#F8FAFC', borderBottomWidth: 1.5, borderBottomColor: '#CBD5E1', paddingVertical: 10, paddingHorizontal: 8 },
  th: { fontSize: 11.5, fontWeight: '800', color: '#071B52' },
  tRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#E2E8F0', paddingVertical: 9, paddingHorizontal: 8 },
  td: { fontSize: 12.5, color: '#334155' },
  statusPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  editIconBtn: { padding: 6, borderRadius: 6, backgroundColor: '#EEF2FF' },
  delIconBtn: { padding: 6, borderRadius: 6, backgroundColor: '#FEF2F2' },
  pgRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  pgBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF' },
  pgBtnText: { fontSize: 12, fontWeight: '700', color: '#071B52' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 16, width: '100%', maxWidth: 440, padding: 18 },
  label: { fontSize: 12, fontWeight: '700', color: '#334155', marginTop: 10, marginBottom: 4 },
  input: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, color: '#0F172A' },
});
