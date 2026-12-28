import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Image,
  Alert,
  Platform,
  Switch,
} from 'react-native';
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Search,
  Store,
  Image as ImageIcon,
  ArrowUpDown,
} from 'lucide-react-native';
import { ApiService } from '../services/api';
import { CategoryImagePicker } from '../components/common/CategoryImagePicker';

const BRAND = {
  pink: '#FF3B98',
  softPink: '#FFF1F7',
  indigoTint: '#EEF2FF',
  navy: '#071B52',
  slate: '#64748B',
  border: '#E2E8F0',
  inputBorder: '#CBD5E1',
  bg: '#F8FAFC',
  white: '#FFFFFF',
  green: '#10B981',
  violet: '#7C3AED',
  red: '#EF4444',
};

interface BusinessCategoryItem {
  id: string;
  seqId: number;
  name: string;
  imageUrl: string;
  icon?: string;
  bgColor?: string;
  isSpecial: boolean;
  isActive: boolean;
  createdAt: string;
}

const PASTEL_BG_PRESETS = ['#DCFCE7', '#FCE7F3', '#E0F2FE', '#FFEDD5', '#F3E8FF', '#FFF1F7'];

const formatDateTime = (raw: string) => {
  if (!raw) return '-';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return '-';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${dd}-${mm}-${yyyy} ${hh}:${mi}:${ss}`;
};

export const BusinessCategoryScreen: React.FC = () => {
  const [items, setItems] = useState<BusinessCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNote, setShowNote] = useState(true);
  const [search, setSearch] = useState('');
  const [entriesPerPage, setEntriesPerPage] = useState(25);
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<'seqId' | 'name' | 'isSpecial' | 'createdAt'>('seqId');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  // Add/Edit Modal
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<BusinessCategoryItem | null>(null);
  const [catName, setCatName] = useState('');
  const [catImageUrl, setCatImageUrl] = useState('');
  const [catIcon, setCatIcon] = useState('🏪');
  const [catBgColor, setCatBgColor] = useState('#FFF1F7');
  const [catSpecial, setCatSpecial] = useState(false);
  const [catActive, setCatActive] = useState(true);
  const [saving, setSaving] = useState(false);

  // Image preview modal
  const [previewItem, setPreviewItem] = useState<BusinessCategoryItem | null>(null);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    const res = await ApiService.getBusinessCategories();
    setLoading(false);
    if (res?.success && Array.isArray(res?.data)) {
      setItems(res.data);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? items.filter(
          (it) =>
            it.name.toLowerCase().includes(q) ||
            String(it.seqId).includes(q) ||
            (it.isSpecial ? 'yes' : 'no').includes(q) ||
            formatDateTime(it.createdAt).toLowerCase().includes(q),
        )
      : [...items];

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'seqId') cmp = a.seqId - b.seqId;
      else if (sortBy === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortBy === 'isSpecial') cmp = Number(a.isSpecial) - Number(b.isSpecial);
      else cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [items, search, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / entriesPerPage));
  const paged = filtered.slice((page - 1) * entriesPerPage, page * entriesPerPage);

  const openAddModal = () => {
    setEditingItem(null);
    setCatName('');
    setCatImageUrl('');
    setCatIcon('🏪');
    setCatBgColor('#FFF1F7');
    setCatSpecial(false);
    setCatActive(true);
    setModalVisible(true);
  };

  const openEditModal = (it: BusinessCategoryItem) => {
    setEditingItem(it);
    setCatName(it.name);
    setCatImageUrl(it.imageUrl || '');
    setCatIcon(it.icon || '🏪');
    setCatBgColor(it.bgColor || '#FFF1F7');
    setCatSpecial(it.isSpecial);
    setCatActive(it.isActive !== false);
    setModalVisible(true);
  };

  const handleSave = async () => {
    const trimmed = catName.trim();
    if (!trimmed) {
      if (Platform.OS === 'web') window.alert('Category Name is required.');
      else Alert.alert('Required', 'Category Name is required.');
      return;
    }

    setSaving(true);
    const payload = {
      name: trimmed,
      imageUrl: catImageUrl.trim(),
      icon: catIcon.trim() || '🏪',
      bgColor: catBgColor,
      isSpecial: catSpecial,
      isActive: catActive,
    };

    const res = editingItem
      ? await ApiService.updateBusinessCategory(editingItem.id, payload)
      : await ApiService.createBusinessCategory(payload);
    setSaving(false);

    if (res?.success) {
      setModalVisible(false);
      loadCategories();
    } else {
      const msg = res?.error || res?.message || 'Failed to save business category.';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Error', msg);
    }
  };

  const handleDelete = (it: BusinessCategoryItem) => {
    const doDelete = async () => {
      const res = await ApiService.deleteBusinessCategory(it.id);
      if (res?.success) {
        loadCategories();
      } else {
        const msg = res?.error || res?.message || 'Failed to delete category.';
        if (Platform.OS === 'web') window.alert(msg);
        else Alert.alert('Error', msg);
      }
    };

    const confirmText = `Delete "${it.name}"? Vendors using this category may be affected.`;
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(confirmText)) {
        doDelete();
      }
    } else {
      Alert.alert('Confirm Delete', confirmText, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: doDelete },
      ]);
    }
  };

  const handleExport = (kind: 'CSV' | 'Excel' | 'PDF' | 'Copy' | 'Print') => {
    const headers = ['Id', 'Name', 'Special', 'Active', 'Created Date'];
    const rows = filtered.map((r) => [
      r.seqId,
      `"${r.name.replace(/"/g, '""')}"`,
      r.isSpecial ? 'Yes' : 'No',
      r.isActive !== false ? 'Active' : 'Inactive',
      formatDateTime(r.createdAt),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (kind === 'Copy' && navigator.clipboard) {
        navigator.clipboard.writeText(csv);
        window.alert('Copied Business Categories to clipboard.');
        return;
      }
      if (kind === 'Print' || kind === 'PDF') {
        window.print();
        return;
      }
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `business-categories.${kind === 'Excel' ? 'xls' : 'csv'}`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      Alert.alert(kind, `${filtered.length} business categories ready.`);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Note Banner */}
      {showNote && (
        <View style={styles.noteBanner}>
          <Text style={styles.noteText}>
            Note: This table is showing Vendor Business Category data (separate from Dark Store
            catalog). Use search to find specific categories.
          </Text>
          <TouchableOpacity onPress={() => setShowNote(false)} hitSlop={8}>
            <X size={16} color={BRAND.violet} />
          </TouchableOpacity>
        </View>
      )}

      {/* Main Card */}
      <View style={styles.card}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={styles.titleIcon}>
              <Store size={18} color={BRAND.pink} />
            </View>
            <Text style={styles.pageTitle}>Business Category List</Text>
          </View>

          <TouchableOpacity style={styles.addBtn} onPress={openAddModal} activeOpacity={0.85}>
            <Plus size={15} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add Business Category</Text>
          </TouchableOpacity>
        </View>

        {/* Controls Row */}
        <View style={styles.controlsRow}>
          <View style={styles.entriesWrap}>
            <Text style={styles.controlLabel}>Show</Text>
            {[10, 25, 50, 100].map((n) => (
              <TouchableOpacity
                key={n}
                style={[styles.entryPill, entriesPerPage === n && styles.entryPillActive]}
                onPress={() => {
                  setEntriesPerPage(n);
                  setPage(1);
                }}
              >
                <Text
                  style={[styles.entryPillText, entriesPerPage === n && styles.entryPillTextActive]}
                >
                  {n}
                </Text>
              </TouchableOpacity>
            ))}
            <Text style={styles.controlLabel}>entries</Text>
          </View>

          <View style={styles.rightControls}>
            <View style={styles.exportGroup}>
              {(['CSV', 'Excel', 'PDF', 'Copy', 'Print'] as const).map((k) => (
                <TouchableOpacity
                  key={k}
                  style={styles.exportBtn}
                  onPress={() => handleExport(k)}
                >
                  <Text style={styles.exportBtnText}>{k}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.searchBox}>
              <Search size={14} color={BRAND.slate} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search..."
                placeholderTextColor="#94A3B8"
                value={search}
                onChangeText={(t) => {
                  setSearch(t);
                  setPage(1);
                }}
              />
            </View>
          </View>
        </View>

        {/* Table */}
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={BRAND.pink} />
            <Text style={styles.loadingText}>Loading vendor business categories...</Text>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
            <View style={{ width: '100%', minWidth: 760 }}>
              {/* Table Header */}
              <View style={styles.tableHeader}>
                <TouchableOpacity
                  style={[styles.thCell, { width: 80 }]}
                  onPress={() => toggleSort('seqId')}
                >
                  <Text style={styles.thText}>Id</Text>
                  <ArrowUpDown size={11} color={BRAND.slate} />
                </TouchableOpacity>
                <View style={[styles.thCell, { width: 110 }]}>
                  <Text style={styles.thText}>Action</Text>
                </View>
                <TouchableOpacity
                  style={[styles.thCell, { flex: 1, minWidth: 220 }]}
                  onPress={() => toggleSort('name')}
                >
                  <Text style={styles.thText}>Name</Text>
                  <ArrowUpDown size={11} color={BRAND.slate} />
                </TouchableOpacity>
                <View style={[styles.thCell, { width: 100 }]}>
                  <Text style={styles.thText}>Image</Text>
                </View>
                <TouchableOpacity
                  style={[styles.thCell, { width: 100 }]}
                  onPress={() => toggleSort('isSpecial')}
                >
                  <Text style={styles.thText}>Special</Text>
                  <ArrowUpDown size={11} color={BRAND.slate} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.thCell, { width: 180 }]}
                  onPress={() => toggleSort('createdAt')}
                >
                  <Text style={styles.thText}>Created Date</Text>
                  <ArrowUpDown size={11} color={BRAND.slate} />
                </TouchableOpacity>
              </View>

              {paged.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>No business categories found.</Text>
                </View>
              ) : (
                paged.map((it) => (
                  <View key={it.id} style={styles.tableRow}>
                    <View style={[styles.tdCell, { width: 80 }]}>
                      <Text style={styles.tdId}>{it.seqId}</Text>
                    </View>
                    <View style={[styles.tdCell, { width: 110, flexDirection: 'row', gap: 8 }]}>
                      <TouchableOpacity
                        style={styles.editIconBtn}
                        onPress={() => openEditModal(it)}
                      >
                        <Pencil size={13} color="#4F46E5" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.delIconBtn}
                        onPress={() => handleDelete(it)}
                      >
                        <Trash2 size={13} color={BRAND.red} />
                      </TouchableOpacity>
                    </View>
                    <View style={[styles.tdCell, { flex: 1, minWidth: 220 }]}>
                      <Text style={styles.tdName}>{it.name}</Text>
                    </View>
                    <View style={[styles.tdCell, { width: 100 }]}>
                      {it.imageUrl ? (
                        <TouchableOpacity
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
                          onPress={() => setPreviewItem(it)}
                        >
                          <Image
                            source={{ uri: it.imageUrl }}
                            style={styles.rowThumb}
                            resizeMode="cover"
                          />
                          <Text style={styles.viewLink}>View</Text>
                        </TouchableOpacity>
                      ) : (
                        <View
                          style={[
                            styles.rowIconBadge,
                            { backgroundColor: it.bgColor || '#FFF1F7' },
                          ]}
                        >
                          <Text style={{ fontSize: 15 }}>{it.icon || '🏪'}</Text>
                        </View>
                      )}
                    </View>
                    <View style={[styles.tdCell, { width: 100 }]}>
                      <View
                        style={[
                          styles.specialPill,
                          it.isSpecial ? styles.specialYes : styles.specialNo,
                        ]}
                      >
                        <Text style={styles.specialText}>{it.isSpecial ? 'Yes' : 'No'}</Text>
                      </View>
                    </View>
                    <View style={[styles.tdCell, { width: 180 }]}>
                      <Text style={styles.mutedText}>{formatDateTime(it.createdAt)}</Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        )}

        {/* Pagination */}
        <View style={styles.paginationRow}>
          <Text style={styles.mutedText}>
            Showing {filtered.length === 0 ? 0 : (page - 1) * entriesPerPage + 1} to{' '}
            {Math.min(page * entriesPerPage, filtered.length)} of {filtered.length} entries
          </Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <TouchableOpacity
              style={[styles.pageBtn, page <= 1 && { opacity: 0.45 }]}
              disabled={page <= 1}
              onPress={() => setPage((p) => Math.max(1, p - 1))}
            >
              <Text style={styles.pageBtnText}>Previous</Text>
            </TouchableOpacity>
            <View style={[styles.pageBtn, styles.pageBtnActive]}>
              <Text style={[styles.pageBtnText, { color: '#FFFFFF' }]}>{page}</Text>
            </View>
            <TouchableOpacity
              style={[styles.pageBtn, page >= totalPages && { opacity: 0.45 }]}
              disabled={page >= totalPages}
              onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <Text style={styles.pageBtnText}>Next</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Add / Edit Modal */}
      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingItem ? 'Edit Business Category' : 'Add Business Category'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <X size={20} color={BRAND.slate} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 14 }}>
              <View style={{ gap: 6 }}>
                <Text style={styles.fieldLabel}>
                  Category Name <Text style={{ color: BRAND.red }}>*</Text>
                </Text>
                <TextInput
                  style={styles.input}
                  value={catName}
                  onChangeText={setCatName}
                  placeholder="e.g. EV Vehicles, Company Grocery Shop"
                  placeholderTextColor="#94A3B8"
                />
              </View>

              <View style={{ gap: 6 }}>
                <Text style={styles.fieldLabel}>Category Image (Upload or Link)</Text>
                <CategoryImagePicker
                  value={catImageUrl}
                  onChange={setCatImageUrl}
                  bgColor={catBgColor}
                />
              </View>

              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <View style={{ width: 90, gap: 6 }}>
                  <Text style={styles.fieldLabel}>Icon / Emoji</Text>
                  <TextInput
                    style={[styles.input, { textAlign: 'center', fontSize: 18 }]}
                    value={catIcon}
                    onChangeText={setCatIcon}
                    maxLength={4}
                  />
                </View>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={styles.fieldLabel}>Tile Background</Text>
                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    {PASTEL_BG_PRESETS.map((c) => (
                      <TouchableOpacity
                        key={c}
                        onPress={() => setCatBgColor(c)}
                        style={[
                          styles.colorSwatch,
                          { backgroundColor: c },
                          catBgColor === c && styles.colorSwatchActive,
                        ]}
                      />
                    ))}
                  </View>
                </View>
              </View>

              <View style={styles.switchRow}>
                <View>
                  <Text style={styles.fieldLabel}>Special Category</Text>
                  <Text style={styles.mutedText}>Highlight in vendor listing &amp; registration</Text>
                </View>
                <Switch
                  value={catSpecial}
                  onValueChange={setCatSpecial}
                  trackColor={{ false: '#CBD5E1', true: BRAND.green }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.switchRow}>
                <View>
                  <Text style={styles.fieldLabel}>Active Status</Text>
                  <Text style={styles.mutedText}>Visible in Vendor Registration form</Text>
                </View>
                <Switch
                  value={catActive}
                  onValueChange={setCatActive}
                  trackColor={{ false: '#CBD5E1', true: BRAND.pink }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
                disabled={saving}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, saving && { opacity: 0.7 }]}
                onPress={handleSave}
                disabled={saving}
              >
                <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save Category'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Image Preview Modal */}
      <Modal visible={previewItem !== null} transparent animationType="fade" onRequestClose={() => setPreviewItem(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 420, alignItems: 'center' }]}>
            <View style={[styles.modalHeader, { width: '100%' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ImageIcon size={16} color={BRAND.pink} />
                <Text style={styles.modalTitle}>{previewItem?.name}</Text>
              </View>
              <TouchableOpacity onPress={() => setPreviewItem(null)}>
                <X size={20} color={BRAND.slate} />
              </TouchableOpacity>
            </View>
            {previewItem?.imageUrl ? (
              <Image
                source={{ uri: previewItem.imageUrl }}
                style={{ width: 260, height: 260, borderRadius: 12, backgroundColor: '#F1F5F9' }}
                resizeMode="contain"
              />
            ) : null}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BRAND.bg },
  content: { padding: 20, paddingBottom: 120, gap: 14 },
  noteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: BRAND.indigoTint,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  noteText: { fontSize: 12, fontWeight: '600', color: BRAND.violet, flex: 1 },
  card: {
    backgroundColor: BRAND.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BRAND.border,
    padding: 18,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  titleIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: BRAND.softPink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: { fontSize: 19, fontWeight: '800', color: BRAND.navy },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BRAND.pink,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  addBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  entriesWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  controlLabel: { fontSize: 12, color: BRAND.slate, fontWeight: '600' },
  entryPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: BRAND.border,
    backgroundColor: BRAND.white,
  },
  entryPillActive: { backgroundColor: BRAND.pink, borderColor: BRAND.pink },
  entryPillText: { fontSize: 12, fontWeight: '700', color: BRAND.navy },
  entryPillTextActive: { color: '#FFFFFF' },
  rightControls: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  exportGroup: { flexDirection: 'row', gap: 6 },
  exportBtn: {
    backgroundColor: BRAND.navy,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 7,
  },
  exportBtnText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: BRAND.inputBorder,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minWidth: 190,
  },
  searchInput: { fontSize: 12, color: BRAND.navy, flex: 1, paddingVertical: 0 },
  loadingWrap: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: BRAND.slate },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BRAND.softPink,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    borderBottomWidth: 1,
    borderBottomColor: BRAND.border,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  thCell: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  thText: { fontSize: 12, fontWeight: '800', color: BRAND.navy },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  tdCell: { justifyContent: 'center' },
  tdId: { fontSize: 12, fontWeight: '700', color: BRAND.navy },
  tdName: { fontSize: 13, fontWeight: '600', color: BRAND.navy },
  mutedText: { fontSize: 12, color: BRAND.slate },
  viewLink: {
    fontSize: 12,
    fontWeight: '700',
    color: BRAND.pink,
    textDecorationLine: 'underline',
  },
  rowThumb: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: BRAND.border,
  },
  rowIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: BRAND.border,
  },
  colorSwatch: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  colorSwatchActive: {
    borderWidth: 2.5,
    borderColor: BRAND.pink,
  },
  editIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: BRAND.indigoTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  specialPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
  },
  specialYes: { backgroundColor: BRAND.green },
  specialNo: { backgroundColor: '#A855F7' },
  specialText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
  emptyBox: { paddingVertical: 30, alignItems: 'center' },
  emptyText: { fontSize: 13, color: BRAND.slate },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    paddingTop: 6,
  },
  pageBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: BRAND.border,
    backgroundColor: BRAND.white,
  },
  pageBtnActive: { backgroundColor: BRAND.pink, borderColor: BRAND.pink },
  pageBtnText: { fontSize: 12, fontWeight: '700', color: BRAND.navy },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 27, 82, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: BRAND.white,
    borderRadius: 16,
    padding: 20,
    gap: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: BRAND.navy },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: BRAND.navy },
  input: {
    borderWidth: 1,
    borderColor: BRAND.inputBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: BRAND.navy,
  },
  previewThumb: {
    width: 72,
    height: 72,
    borderRadius: 8,
    marginTop: 6,
    backgroundColor: '#F1F5F9',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  cancelBtnText: { fontSize: 13, fontWeight: '700', color: BRAND.slate },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: BRAND.pink,
  },
  saveBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
});
