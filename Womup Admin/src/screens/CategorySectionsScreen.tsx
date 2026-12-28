import React, { useCallback, useEffect, useState } from 'react';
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
import { Plus, Pencil, Trash2, X, Layers, Image as ImageIcon } from 'lucide-react-native';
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
  red: '#EF4444',
};

const BG_PRESETS = ['#ECF6F8', '#FBF6F0', '#F4F4FC', '#FEF7ED', '#F7F1FB', '#FBF0F4', '#E8F2FB', '#EFF9F6'];

interface SectionItem {
  id: string;
  title: string;
  imageUrl?: string;
  bgColor?: string;
  sortOrder: number;
  isActive: boolean;
}

interface CategorySection {
  id: string;
  title: string;
  subtitle: string;
  sortOrder: number;
  isActive: boolean;
  items: SectionItem[];
}

export const CategorySectionsScreen: React.FC = () => {
  const [sections, setSections] = useState<CategorySection[]>([]);
  const [loading, setLoading] = useState(true);

  // Section Modal
  const [secModalVisible, setSecModalVisible] = useState(false);
  const [editingSection, setEditingSection] = useState<CategorySection | null>(null);
  const [secTitle, setSecTitle] = useState('');
  const [secSubtitle, setSecSubtitle] = useState('');
  const [secSortOrder, setSecSortOrder] = useState('1');
  const [secActive, setSecActive] = useState(true);
  const [savingSec, setSavingSec] = useState(false);

  // Category Tile Modal
  const [itemModalVisible, setItemModalVisible] = useState(false);
  const [targetSectionId, setTargetSectionId] = useState<string>('');
  const [editingItem, setEditingItem] = useState<SectionItem | null>(null);
  const [itemTitle, setItemTitle] = useState('');
  const [itemImageUrl, setItemImageUrl] = useState('');
  const [itemBgColor, setItemBgColor] = useState('#ECF6F8');
  const [itemSortOrder, setItemSortOrder] = useState('1');
  const [itemActive, setItemActive] = useState(true);
  const [savingItem, setSavingItem] = useState(false);

  const loadSections = useCallback(async () => {
    setLoading(true);
    const res = await ApiService.getCategorySections();
    setLoading(false);
    if (res?.success && Array.isArray(res?.data)) {
      setSections(res.data);
    }
  }, []);

  useEffect(() => {
    loadSections();
  }, [loadSections]);

  const openAddSection = () => {
    setEditingSection(null);
    setSecTitle('');
    setSecSubtitle('');
    setSecSortOrder(String(sections.length + 1));
    setSecActive(true);
    setSecModalVisible(true);
  };

  const openEditSection = (sec: CategorySection) => {
    setEditingSection(sec);
    setSecTitle(sec.title);
    setSecSubtitle(sec.subtitle || '');
    setSecSortOrder(String(sec.sortOrder ?? 1));
    setSecActive(sec.isActive !== false);
    setSecModalVisible(true);
  };

  const handleSaveSection = async () => {
    if (!secTitle.trim()) return;
    setSavingSec(true);
    const payload = {
      title: secTitle.trim(),
      subtitle: secSubtitle.trim(),
      sortOrder: Number(secSortOrder) || 1,
      isActive: secActive,
    };
    const res = editingSection
      ? await ApiService.updateCategorySection(editingSection.id, payload)
      : await ApiService.createCategorySection(payload);
    setSavingSec(false);
    if (res?.success) {
      setSecModalVisible(false);
      loadSections();
    }
  };

  const handleDeleteSection = (sec: CategorySection) => {
    const doDelete = async () => {
      await ApiService.deleteCategorySection(sec.id);
      loadSections();
    };
    const msg = `Delete section "${sec.title}" and all its category tiles?`;
    if (Platform.OS === 'web') {
      if (window.confirm(msg)) doDelete();
    } else {
      Alert.alert('Delete Section', msg, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: doDelete },
      ]);
    }
  };

  const openAddItem = (sec: CategorySection) => {
    setTargetSectionId(sec.id);
    setEditingItem(null);
    setItemTitle('');
    setItemImageUrl('');
    setItemBgColor('#ECF6F8');
    setItemSortOrder(String((sec.items?.length || 0) + 1));
    setItemActive(true);
    setItemModalVisible(true);
  };

  const openEditItem = (secId: string, item: SectionItem) => {
    setTargetSectionId(secId);
    setEditingItem(item);
    setItemTitle(item.title);
    setItemImageUrl(item.imageUrl || '');
    setItemBgColor(item.bgColor || '#ECF6F8');
    setItemSortOrder(String(item.sortOrder ?? 1));
    setItemActive(item.isActive !== false);
    setItemModalVisible(true);
  };

  const handleSaveItem = async () => {
    if (!itemTitle.trim() || !targetSectionId) return;
    setSavingItem(true);
    const payload = {
      title: itemTitle.trim(),
      imageUrl: itemImageUrl.trim(),
      bgColor: itemBgColor,
      sortOrder: Number(itemSortOrder) || 1,
      isActive: itemActive,
    };
    const res = editingItem
      ? await ApiService.updateSectionCategoryItem(targetSectionId, editingItem.id, payload)
      : await ApiService.addSectionCategoryItem(targetSectionId, payload);
    setSavingItem(false);
    if (res?.success) {
      setItemModalVisible(false);
      loadSections();
    }
  };

  const handleDeleteItem = (secId: string, item: SectionItem) => {
    const doDelete = async () => {
      await ApiService.deleteSectionCategoryItem(secId, item.id);
      loadSections();
    };
    const msg = `Remove "${item.title}" from this section?`;
    if (Platform.OS === 'web') {
      if (window.confirm(msg)) doDelete();
    } else {
      Alert.alert('Remove Category', msg, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: doDelete },
      ]);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={styles.headerIcon}>
            <Layers size={18} color={BRAND.pink} />
          </View>
          <View>
            <Text style={styles.pageTitle}>Category Page Sections</Text>
            <Text style={styles.pageSub}>
              Manage sections &amp; category tiles for Customer App Categories tab
            </Text>
          </View>
        </View>

        <TouchableOpacity style={styles.addBtn} onPress={openAddSection} activeOpacity={0.85}>
          <Plus size={15} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Add Section</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={BRAND.pink} />
          <Text style={styles.mutedText}>Loading sections...</Text>
        </View>
      ) : (
        sections.map((sec) => (
          <View key={sec.id} style={styles.sectionCard}>
            <View style={styles.secHeader}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={styles.secTitle}>{sec.title}</Text>
                  <View style={styles.orderBadge}>
                    <Text style={styles.orderBadgeText}>#{sec.sortOrder}</Text>
                  </View>
                  {!sec.isActive && (
                    <View style={[styles.orderBadge, { backgroundColor: '#FEE2E2' }]}>
                      <Text style={[styles.orderBadgeText, { color: BRAND.red }]}>HIDDEN</Text>
                    </View>
                  )}
                </View>
                {sec.subtitle ? <Text style={styles.secSub}>{sec.subtitle}</Text> : null}
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TouchableOpacity style={styles.addCatBtn} onPress={() => openAddItem(sec)}>
                  <Plus size={13} color={BRAND.pink} />
                  <Text style={styles.addCatBtnText}>Add Category</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.iconBtn} onPress={() => openEditSection(sec)}>
                  <Pencil size={13} color="#4F46E5" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.iconBtn, { backgroundColor: '#FEF2F2' }]}
                  onPress={() => handleDeleteSection(sec)}
                >
                  <Trash2 size={13} color={BRAND.red} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Tiles Grid */}
            <View style={styles.tilesGrid}>
              {sec.items.length === 0 ? (
                <Text style={styles.mutedText}>No categories in this section yet.</Text>
              ) : (
                sec.items.map((item) => (
                  <View key={item.id} style={styles.tileCard}>
                    <View style={[styles.tileThumbBox, { backgroundColor: item.bgColor || '#F4F4FC' }]}>
                      {item.imageUrl ? (
                        <Image source={{ uri: item.imageUrl }} style={styles.tileThumb} resizeMode="contain" />
                      ) : (
                        <ImageIcon size={20} color="#94A3B8" />
                      )}
                    </View>
                    <Text style={styles.tileName} numberOfLines={2}>
                      {item.title}
                    </Text>
                    <View style={styles.tileActions}>
                      <TouchableOpacity onPress={() => openEditItem(sec.id, item)} style={styles.tileEditBtn}>
                        <Pencil size={11} color="#4F46E5" />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDeleteItem(sec.id, item)} style={styles.tileDelBtn}>
                        <Trash2 size={11} color={BRAND.red} />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </View>
          </View>
        ))
      )}

      {/* Section Modal */}
      <Modal visible={secModalVisible} transparent animationType="fade" onRequestClose={() => setSecModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingSection ? 'Edit Section' : 'Add New Section'}</Text>
              <TouchableOpacity onPress={() => setSecModalVisible(false)}>
                <X size={20} color={BRAND.slate} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 12 }}>
              <View style={{ gap: 6 }}>
                <Text style={styles.fieldLabel}>Section Title *</Text>
                <TextInput
                  style={styles.input}
                  value={secTitle}
                  onChangeText={setSecTitle}
                  placeholder="e.g. Grocery & Kitchen"
                  placeholderTextColor="#94A3B8"
                />
              </View>
              <View style={{ gap: 6 }}>
                <Text style={styles.fieldLabel}>Subtitle</Text>
                <TextInput
                  style={styles.input}
                  value={secSubtitle}
                  onChangeText={setSecSubtitle}
                  placeholder="e.g. Fresh essentials delivered to your doorstep"
                  placeholderTextColor="#94A3B8"
                />
              </View>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <View style={{ width: 100, gap: 6 }}>
                  <Text style={styles.fieldLabel}>Sort Order</Text>
                  <TextInput
                    style={styles.input}
                    value={secSortOrder}
                    onChangeText={setSecSortOrder}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}>
                  <Text style={styles.fieldLabel}>Active</Text>
                  <Switch value={secActive} onValueChange={setSecActive} trackColor={{ false: '#CBD5E1', true: BRAND.pink }} thumbColor="#FFF" />
                </View>
              </View>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setSecModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveSection} disabled={savingSec}>
                <Text style={styles.saveBtnText}>{savingSec ? 'Saving...' : 'Save Section'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Category Tile Modal */}
      <Modal visible={itemModalVisible} transparent animationType="fade" onRequestClose={() => setItemModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingItem ? 'Edit Category Tile' : 'Add Category Tile'}</Text>
              <TouchableOpacity onPress={() => setItemModalVisible(false)}>
                <X size={20} color={BRAND.slate} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 12 }}>
              <View style={{ gap: 6 }}>
                <Text style={styles.fieldLabel}>Category Name *</Text>
                <TextInput
                  style={styles.input}
                  value={itemTitle}
                  onChangeText={setItemTitle}
                  placeholder="e.g. Vegetables & Fruits"
                  placeholderTextColor="#94A3B8"
                />
              </View>

              <View style={{ gap: 6 }}>
                <Text style={styles.fieldLabel}>Image (Upload to Cloudinary or Paste Link)</Text>
                <CategoryImagePicker value={itemImageUrl} onChange={setItemImageUrl} bgColor={itemBgColor} />
              </View>

              <View style={{ gap: 6 }}>
                <Text style={styles.fieldLabel}>Tile Background Color</Text>
                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  {BG_PRESETS.map((c) => (
                    <TouchableOpacity
                      key={c}
                      onPress={() => setItemBgColor(c)}
                      style={[styles.swatch, { backgroundColor: c }, itemBgColor === c && styles.swatchActive]}
                    />
                  ))}
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <View style={{ width: 100, gap: 6 }}>
                  <Text style={styles.fieldLabel}>Sort Order</Text>
                  <TextInput style={styles.input} value={itemSortOrder} onChangeText={setItemSortOrder} keyboardType="number-pad" />
                </View>
                <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}>
                  <Text style={styles.fieldLabel}>Active</Text>
                  <Switch value={itemActive} onValueChange={setItemActive} trackColor={{ false: '#CBD5E1', true: BRAND.pink }} thumbColor="#FFF" />
                </View>
              </View>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setItemModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveItem} disabled={savingItem}>
                <Text style={styles.saveBtnText}>{savingItem ? 'Saving...' : 'Save Category'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BRAND.bg },
  content: { padding: 20, paddingBottom: 120, gap: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 },
  headerIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: BRAND.softPink, alignItems: 'center', justifyContent: 'center' },
  pageTitle: { fontSize: 20, fontWeight: '800', color: BRAND.navy },
  pageSub: { fontSize: 12, color: BRAND.slate, marginTop: 2 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: BRAND.pink, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10 },
  addBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  loadingWrap: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  mutedText: { fontSize: 12, color: BRAND.slate },
  sectionCard: { backgroundColor: BRAND.white, borderRadius: 16, borderWidth: 1, borderColor: BRAND.border, padding: 16, gap: 14 },
  secHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', paddingBottom: 12 },
  secTitle: { fontSize: 16, fontWeight: '800', color: BRAND.navy },
  secSub: { fontSize: 12, color: BRAND.slate, marginTop: 2 },
  orderBadge: { backgroundColor: BRAND.indigoTint, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  orderBadgeText: { fontSize: 11, fontWeight: '700', color: '#4F46E5' },
  addCatBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: BRAND.softPink, borderWidth: 1, borderColor: '#FBCFE8', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  addCatBtnText: { fontSize: 12, fontWeight: '700', color: BRAND.pink },
  iconBtn: { width: 30, height: 30, borderRadius: 15, backgroundColor: BRAND.indigoTint, alignItems: 'center', justifyContent: 'center' },
  tilesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tileCard: { width: 120, backgroundColor: '#F8FAFC', borderRadius: 12, borderWidth: 1, borderColor: BRAND.border, padding: 10, alignItems: 'center', gap: 6 },
  tileThumbBox: { width: 64, height: 64, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  tileThumb: { width: 52, height: 52 },
  tileName: { fontSize: 12, fontWeight: '700', color: BRAND.navy, textAlign: 'center', minHeight: 32 },
  tileActions: { flexDirection: 'row', gap: 8, marginTop: 2 },
  tileEditBtn: { width: 24, height: 24, borderRadius: 12, backgroundColor: BRAND.indigoTint, alignItems: 'center', justifyContent: 'center' },
  tileDelBtn: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(7, 27, 82, 0.45)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modalCard: { width: '100%', maxWidth: 480, backgroundColor: BRAND.white, borderRadius: 16, padding: 20, gap: 16 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 17, fontWeight: '800', color: BRAND.navy },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: BRAND.navy },
  input: { borderWidth: 1, borderColor: BRAND.inputBorder, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, color: BRAND.navy },
  swatch: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: '#CBD5E1' },
  swatchActive: { borderWidth: 2.5, borderColor: BRAND.pink },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 6 },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, backgroundColor: '#F1F5F9' },
  cancelBtnText: { fontSize: 13, fontWeight: '700', color: BRAND.slate },
  saveBtn: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 10, backgroundColor: BRAND.pink },
  saveBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
});
