import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Store,
  Plus,
  KeyRound,
  Trash2,
  Copy,
  RefreshCw,
  Search,
  MapPin,
  Clock,
  Bike,
  Package,
  CheckCircle2,
  X,
  Eye,
  EyeOff,
  Radio,
  ChevronDown,
  Check,
  Lock,
  Building2,
  Navigation,
  Sliders,
  Users,
  AlertTriangle,
  Maximize2,
  Minimize2,
  ChevronLeft,
  Edit3,
} from 'lucide-react-native';
import { COLORS, GRADIENTS, RADIUS, SPACING } from '../theme';
import { ApiService } from '../services/api';
import { CreateDarkStoreModal } from './modals/CreateDarkStoreModal';
import { DarkStoreItem, CityItem, Zone } from '../types/admin';
import { useAdminState } from '../context/AdminStateContext';

export const StoresManagementScreen: React.FC = () => {
  const { refreshFromDb, cities, zones, darkStores } = useAdminState();

  const [stores, setStores] = useState<DarkStoreItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'All' | 'Active' | 'Pending' | 'On Shift' | 'Logged In'>('All');
  const [isFullView, setIsFullView] = useState(false);

  // Sync stores from real-time admin context (WebSocket & DB)
  useEffect(() => {
    if (darkStores && darkStores.length > 0) {
      setStores(darkStores);
    }
  }, [darkStores]);

  // Cascading City & Area Filters
  const [selectedCityFilter, setSelectedCityFilter] = useState<string>('ALL');
  const [selectedAreaFilter, setSelectedAreaFilter] = useState<string>('ALL');
  const [showCityFilterModal, setShowCityFilterModal] = useState(false);
  const [showAreaFilterModal, setShowAreaFilterModal] = useState(false);

  // Create Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showFiveStepModal, setShowFiveStepModal] = useState(false);
  const [fiveStepEditingStore, setFiveStepEditingStore] = useState<any | null>(null);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreCode, setNewStoreCode] = useState('');
  const [newLoginId, setNewLoginId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newCityId, setNewCityId] = useState('');
  const [newCityName, setNewCityName] = useState('Ahmedabad');
  const [newAreaId, setNewAreaId] = useState('');
  const [newAreaName, setNewAreaName] = useState('');
  const [newPincode, setNewPincode] = useState('380015');
  const [newLatitude, setNewLatitude] = useState('23.0300');
  const [newLongitude, setNewLongitude] = useState('72.5300');
  const [newRadius, setNewRadius] = useState('4.5');
  const [newDeliveryMins, setNewDeliveryMins] = useState('9');
  const [showCreateCityPicker, setShowCreateCityPicker] = useState(false);
  const [showCreateAreaPicker, setShowCreateAreaPicker] = useState(false);

  // Created Success Banner State
  const [createdCredentials, setCreatedCredentials] = useState<{
    name: string;
    loginId: string;
    password: string;
  } | null>(null);

  // Edit Store Modal State
  const [editModalStore, setEditModalStore] = useState<DarkStoreItem | null>(null);
  const [editStoreName, setEditStoreName] = useState('');
  const [editStoreCode, setEditStoreCode] = useState('');
  const [editLoginId, setEditLoginId] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editCityId, setEditCityId] = useState('');
  const [editCityName, setEditCityName] = useState('Ahmedabad');
  const [editAreaId, setEditAreaId] = useState('');
  const [editAreaName, setEditAreaName] = useState('');
  const [editPincode, setEditPincode] = useState('382210');
  const [editLatitude, setEditLatitude] = useState('22.986131');
  const [editLongitude, setEditLongitude] = useState('72.495389');
  const [editRadius, setEditRadius] = useState('6.0');
  const [editDeliveryMins, setEditDeliveryMins] = useState('9');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editIsOnShift, setEditIsOnShift] = useState(true);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [showEditCityPicker, setShowEditCityPicker] = useState(false);
  const [showEditAreaPicker, setShowEditAreaPicker] = useState(false);
  const [editSuccessMsg, setEditSuccessMsg] = useState<string | null>(null);

  // Reset Password Modal State
  const [resetModalStore, setResetModalStore] = useState<DarkStoreItem | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(null);

  // Delete Confirm Modal State
  const [deleteConfirmStore, setDeleteConfirmStore] = useState<DarkStoreItem | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  // Active Cities from Admin Context
  const activeCities = cities.filter((c) => c.status === 'Active' || !c.status);

  // Filterable Areas for the currently selected city filter (Only Active Areas)
  const filterableAreas = zones.filter((z) => {
    if (z.isActive === false) return false;
    if (selectedCityFilter === 'ALL') return true;
    const matchedCity = activeCities.find(
      (c) => c.id === selectedCityFilter || c._id === selectedCityFilter || c.name.toLowerCase() === selectedCityFilter.toLowerCase()
    );
    if (!matchedCity) return true;
    const cityIdStr = matchedCity.id || matchedCity._id;
    if (z.cityId && cityIdStr && String(z.cityId) === String(cityIdStr)) return true;
    if (z.cityName && matchedCity.name && z.cityName.toLowerCase() === matchedCity.name.toLowerCase()) return true;
    if (z.city && matchedCity.name && z.city.toLowerCase() === matchedCity.name.toLowerCase()) return true;
    return false;
  });

  // Load stores from API
  const loadStores = useCallback(async () => {
    try {
      setLoading(true);
      const data = await ApiService.fetchStores();
      setStores(data);
    } catch (err) {
      console.error('[Stores] Failed to fetch:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadStores();
  }, [loadStores]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadStores();
    await refreshFromDb();
  };

  const handleApproveStore = async (storeId: string) => {
    try {
      const res = await ApiService.approveDarkStore(storeId);
      if (res?.success) {
        Alert.alert('Store Approved', 'Dark store has been approved and activated successfully.');
        await loadStores();
        await refreshFromDb();
      } else {
        Alert.alert('Approval Failed', res?.error || res?.message || 'Failed to approve store');
      }
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  const handleRejectStore = async (storeId: string) => {
    try {
      const res = await ApiService.rejectDarkStore(storeId, 'Incomplete documentation');
      if (res?.success) {
        Alert.alert('Store Rejected', 'Dark store registration rejected.');
        await loadStores();
        await refreshFromDb();
      } else {
        Alert.alert('Rejection Failed', res?.error || res?.message || 'Failed to reject store');
      }
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  const copyToClipboard = async (text: string, label: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
      alert(`${label} copied to clipboard:\n${text}`);
    } catch {
      alert(`${label}:\n${text}`);
    }
  };

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let pwd = 'Womup@';
    for (let i = 0; i < 6; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pwd;
  };

  const openCreateModal = () => {
    const defaultPwd = generateRandomPassword();
    const defaultCity = activeCities.find((c) => c.code === 'AHM' || c.name.toLowerCase() === 'ahmedabad') || activeCities[0];
    const defaultCityId = defaultCity ? (defaultCity.id || defaultCity._id || '') : '';
    const defaultCityName = defaultCity ? defaultCity.name : 'Ahmedabad';

    setNewStoreName('');
    setNewStoreCode('');
    setNewLoginId('');
    setNewPassword(defaultPwd);
    setNewAddress('');
    setNewCityId(defaultCityId);
    setNewCityName(defaultCityName);
    setNewAreaId('');
    setNewAreaName('');
    setNewPincode('380015');
    setNewLatitude('23.0300');
    setNewLongitude('72.5300');
    setNewRadius('4.5');
    setNewDeliveryMins('9');
    setCreatedCredentials(null);
    setShowCreateModal(true);
  };

  const handleSelectCreateCity = (city: CityItem) => {
    const cityIdStr = city.id || city._id || '';
    setNewCityId(cityIdStr);
    setNewCityName(city.name);
    setNewAreaId('');
    setNewAreaName('');
    setShowCreateCityPicker(false);
  };

  const handleSelectCreateArea = (area: Zone) => {
    const areaIdStr = area.id || area._id || '';
    setNewAreaId(areaIdStr);
    setNewAreaName(area.name);
    setShowCreateAreaPicker(false);

    // Auto-populate store details according to selected area
    const areaCleanName = area.name.replace(/[^a-zA-Z0-9 ]/g, '').trim();
    if (!newStoreName || newStoreName.includes('Dark Store')) {
      setNewStoreName(`Wom Up ${areaCleanName} Dark Store`);
    }
    const derivedCode = `STORE-${(area.code || areaCleanName).toUpperCase().replace(/\s+/g, '_')}`;
    setNewStoreCode(derivedCode);

    if (!newLoginId || newLoginId.startsWith('womup')) {
      setNewLoginId(`womup${areaCleanName.replace(/\s+/g, '')}`);
    }

    if (!newAddress || newAddress.includes('Dark Store Hub')) {
      setNewAddress(`Dark Store Hub, ${area.name}, ${newCityName}`);
    }

    if (area.pincodes && area.pincodes.length > 0) {
      setNewPincode(area.pincodes[0]);
    }
    if (area.centerLat) {
      setNewLatitude(String(area.centerLat));
    }
    if (area.centerLng) {
      setNewLongitude(String(area.centerLng));
    }
    if (area.radiusKm) {
      setNewRadius(String(area.radiusKm));
    }
    if (area.defaultDeliveryMinutes) {
      setNewDeliveryMins(String(area.defaultDeliveryMinutes));
    }
  };

  const handleNameOrCodeChange = (name: string, code: string) => {
    setNewStoreName(name);
    setNewStoreCode(code);
    if (!newLoginId || newLoginId.startsWith('womup')) {
      const derived = code
        ? `womup${code.replace(/[^a-zA-Z0-9]/g, '')}`
        : name
        ? `womup${name.replace(/Wom\s*Up|Dark\s*Store|[^a-zA-Z0-9]/gi, '')}`
        : '';
      setNewLoginId(derived);
    }
  };

  const handleCreateStore = async () => {
    if (!newStoreName.trim() || !newStoreCode.trim() || !newAddress.trim() || !newCityName.trim()) {
      alert('Please fill in Store Name, Code, Address, and City.');
      return;
    }

    setCreateSubmitting(true);
    try {
      const res = await ApiService.createStore({
        name: newStoreName.trim(),
        code: newStoreCode.trim(),
        loginId: newLoginId.trim() || undefined,
        password: newPassword.trim() || undefined,
        address: newAddress.trim(),
        city: newCityName.trim(),
        cityName: newCityName.trim(),
        cityId: newCityId || undefined,
        areaId: newAreaId || undefined,
        areaName: newAreaName || undefined,
        pincode: newPincode.trim(),
        latitude: parseFloat(newLatitude) || 23.03,
        longitude: parseFloat(newLongitude) || 72.53,
        serviceRadiusKm: parseFloat(newRadius) || 4.5,
        estimatedDeliveryMinutes: parseInt(newDeliveryMins, 10) || 9,
      });

      if (res.success && res.data) {
        setCreatedCredentials({
          name: res.data.name,
          loginId: res.data.loginId,
          password: res.data.plainPassword || newPassword,
        });
        await loadStores();
        await refreshFromDb();
      } else {
        alert(res.error || 'Failed to create dark store.');
      }
    } catch (err: any) {
      alert(err.message || 'Error occurred creating store.');
    } finally {
      setCreateSubmitting(false);
    }
  };

  const openEditStoreModal = (store: DarkStoreItem) => {
    setEditModalStore(store);
    setEditStoreName(store.name || '');
    setEditStoreCode(store.code || '');
    setEditLoginId(store.loginId || '');
    setEditAddress(store.address || '');
    setEditCityId(store.cityId || '');
    setEditCityName(store.cityName || store.city || 'Ahmedabad');
    setEditAreaId(store.areaId || '');
    setEditAreaName(store.areaName || '');
    setEditPincode(store.pincode || '382210');
    const latVal = store.latitude ?? (Array.isArray(store.coordinates) ? store.coordinates[0] : 22.986131);
    const lngVal = store.longitude ?? (Array.isArray(store.coordinates) ? store.coordinates[1] : 72.495389);
    setEditLatitude(latVal ? String(latVal) : '22.986131');
    setEditLongitude(lngVal ? String(lngVal) : '72.495389');
    setEditRadius(store.serviceRadiusKm ? String(store.serviceRadiusKm) : '6.0');
    setEditDeliveryMins(store.estimatedDeliveryMinutes ? String(store.estimatedDeliveryMinutes) : '9');
    setEditIsActive(store.isActive !== false);
    setEditIsOnShift(store.isOnShift !== false);
    setEditSuccessMsg(null);
  };

  const handleSelectEditCity = (city: CityItem) => {
    const cityIdStr = city.id || city._id || '';
    setEditCityId(cityIdStr);
    setEditCityName(city.name);
    setShowEditCityPicker(false);
  };

  const handleSelectEditArea = (area: Zone) => {
    const areaIdStr = area.id || area._id || '';
    setEditAreaId(areaIdStr);
    setEditAreaName(area.name);
    setShowEditAreaPicker(false);

    if (area.pincodes && area.pincodes.length > 0) {
      setEditPincode(area.pincodes[0]);
    }
    if (area.centerLat) {
      setEditLatitude(String(area.centerLat));
    }
    if (area.centerLng) {
      setEditLongitude(String(area.centerLng));
    }
    if (area.radiusKm) {
      setEditRadius(String(area.radiusKm));
    }
  };

  const handleSaveEditStore = async () => {
    if (!editModalStore) return;
    if (!editStoreName.trim() || !editStoreCode.trim() || !editAddress.trim()) {
      Alert.alert('Validation Error', 'Store Name, Code, and Address are required.');
      return;
    }

    setEditSubmitting(true);
    try {
      const payload: any = {
        name: editStoreName.trim(),
        code: editStoreCode.trim().toUpperCase(),
        loginId: editLoginId.trim() || undefined,
        address: editAddress.trim(),
        city: editCityName.trim(),
        cityName: editCityName.trim(),
        cityId: editCityId || undefined,
        areaId: editAreaId || undefined,
        areaName: editAreaName.trim() || undefined,
        pincode: editPincode.trim(),
        latitude: parseFloat(editLatitude) || 22.986131,
        longitude: parseFloat(editLongitude) || 72.495389,
        serviceRadiusKm: parseFloat(editRadius) || 6.0,
        estimatedDeliveryMinutes: parseInt(editDeliveryMins, 10) || 9,
        isActive: editIsActive,
        isOnShift: editIsOnShift,
      };

      const storeIdStr = String(editModalStore.id || (editModalStore as any)._id || '');
      const res = await ApiService.updateStore(storeIdStr, payload);
      if (res.success) {
        setStores((prev) =>
          prev.map((s) => (s.id === storeIdStr || (s as any)._id === storeIdStr ? { ...s, ...payload } : s))
        );
        setEditSuccessMsg('Dark Store updated successfully!');
        setEditModalStore(null);
        setEditSuccessMsg(null);
        loadStores().catch(() => {});
        if (refreshFromDb) {
          refreshFromDb().catch(() => {});
        }
      } else {
        Alert.alert('Update Failed', res.error || 'Failed to update store');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Error saving store');
    } finally {
      setEditSubmitting(false);
    }
  };

  const openResetPasswordModal = (store: DarkStoreItem) => {
    setResetModalStore(store);
    setResetPasswordValue(generateRandomPassword());
    setResetSuccessMessage(null);
    setShowPassword(true);
  };

  const handleResetPassword = async () => {
    if (!resetModalStore) return;
    if (!resetPasswordValue.trim()) {
      alert('Please enter or generate a new password.');
      return;
    }

    setResetSubmitting(true);
    try {
      const res = await ApiService.resetStorePassword(resetModalStore.id, resetPasswordValue.trim());
      if (res.success) {
        setResetSuccessMessage(`Password updated successfully!`);
        await loadStores();
      } else {
        alert(res.error || 'Failed to reset store password.');
      }
    } catch (err: any) {
      alert(err.message || 'Error occurred resetting password.');
    } finally {
      setResetSubmitting(false);
    }
  };

  const handleDeleteStore = async () => {
    if (!deleteConfirmStore) return;
    const storeIdStr = String(deleteConfirmStore.id || (deleteConfirmStore as any)._id || '');
    setDeleteSubmitting(true);
    // Optimistically remove from local stores list in 0ms
    setStores((prev) => prev.filter((s) => s.id !== storeIdStr && (s as any)._id !== storeIdStr));
    setDeleteConfirmStore(null);
    try {
      const res = await ApiService.deleteStore(storeIdStr);
      if (res.success) {
        loadStores().catch(() => {});
        if (refreshFromDb) {
          refreshFromDb().catch(() => {});
        }
      } else {
        alert(res.error || 'Cannot delete store.');
        loadStores().catch(() => {});
      }
    } catch (err: any) {
      alert(err.message || 'Error deleting store.');
      loadStores().catch(() => {});
    } finally {
      setDeleteSubmitting(false);
    }
  };

  // Filtered store list respecting City, Area, Status, and Search
  const filteredStores = stores.filter((s) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesQuery =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.code.toLowerCase().includes(q) ||
      (s.loginId && s.loginId.toLowerCase().includes(q)) ||
      (s.city && s.city.toLowerCase().includes(q)) ||
      (s.cityName && s.cityName.toLowerCase().includes(q)) ||
      (s.areaName && s.areaName.toLowerCase().includes(q));

    if (!matchesQuery) return false;

    if (filterStatus === 'Active' && s.isActive === false) return false;
    if (filterStatus === 'Pending' && s.status !== 'PENDING' && s.isActive !== false) return false;
    if (filterStatus === 'On Shift' && !(Number(s.staffOnShift || 0) > 0 || s.isOnShift)) return false;
    if (filterStatus === 'Logged In' && !s.lastLoginAt) return false;

    // Filter by City
    if (selectedCityFilter !== 'ALL') {
      const matchedCity = activeCities.find(
        (c) => c.id === selectedCityFilter || c._id === selectedCityFilter || c.name.toLowerCase() === selectedCityFilter.toLowerCase()
      );
      const targetCityName = matchedCity ? matchedCity.name.toLowerCase() : selectedCityFilter.toLowerCase();
      const targetCityId = matchedCity ? String(matchedCity.id || matchedCity._id) : '';
      const storeCity = (s.cityName || s.city || '').toLowerCase();
      const storeCityId = s.cityId ? String(s.cityId) : '';

      const matchesCity = (targetCityId && storeCityId === targetCityId) || (storeCity && storeCity === targetCityName);
      if (!matchesCity) return false;
    }

    // Filter by Area
    if (selectedAreaFilter !== 'ALL') {
      const matchedArea = zones.find(
        (z) => z.id === selectedAreaFilter || z._id === selectedAreaFilter || z.name.toLowerCase() === selectedAreaFilter.toLowerCase()
      );
      const targetAreaName = matchedArea ? matchedArea.name.toLowerCase() : selectedAreaFilter.toLowerCase();
      const targetAreaId = matchedArea ? String(matchedArea.id || matchedArea._id) : '';
      const storeAreaId = s.areaId ? String(s.areaId) : '';
      const storeAreaName = (s.areaName || '').toLowerCase();

      const matchesArea = (targetAreaId && storeAreaId === targetAreaId) || (storeAreaName && storeAreaName === targetAreaName);
      if (!matchesArea) return false;
    }

    return true;
  });

  // Group filtered stores by City
  const storesByCity = filteredStores.reduce((acc, store) => {
    const rawCity = (store.cityName || store.city || 'Other').trim();
    const normalizedCity = rawCity.charAt(0).toUpperCase() + rawCity.slice(1);
    if (!acc[normalizedCity]) {
      acc[normalizedCity] = [];
    }
    acc[normalizedCity].push(store);
    return acc;
  }, {} as Record<string, DarkStoreItem[]>);

  // Sort city names so Ahmedabad comes first, followed by others alphabetically
  const cityGroups = Object.keys(storesByCity).sort((a, b) => {
    if (a.toLowerCase() === 'ahmedabad') return -1;
    if (b.toLowerCase() === 'ahmedabad') return 1;
    return a.localeCompare(b);
  });

  // Overall metrics
  const totalStores = stores.length;
  const totalOrders = stores.reduce((sum, s) => sum + (s.orderCount || 0), 0);
  const totalPending = stores.reduce((sum, s) => sum + (s.pendingOrders || 0), 0);
  const totalRiders = stores.reduce((sum, s) => sum + (s.riderCount || 0), 0);

  // Selected filter labels
  const selectedCityObj = activeCities.find(
    (c) => c.id === selectedCityFilter || c._id === selectedCityFilter || c.name.toLowerCase() === selectedCityFilter.toLowerCase()
  );
  const selectedCityLabel = selectedCityFilter === 'ALL' ? 'All Cities' : selectedCityObj ? selectedCityObj.name : selectedCityFilter;

  const selectedAreaObj = zones.find(
    (z) => z.id === selectedAreaFilter || z._id === selectedAreaFilter || z.name.toLowerCase() === selectedAreaFilter.toLowerCase()
  );
  const selectedAreaLabel = selectedAreaFilter === 'ALL' ? 'All Areas' : selectedAreaObj ? selectedAreaObj.name : selectedAreaFilter;

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.mainScroll}
        contentContainerStyle={styles.mainScrollContent}
        showsVerticalScrollIndicator={true}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[COLORS.hotPink]}
            tintColor={COLORS.hotPink}
          />
        }
      >
        {/* Header Banner */}
        <LinearGradient colors={GRADIENTS.navyHeader} style={styles.topHeader}>
        {/* Row 1: Icon + Title + Actions */}
        <View style={styles.topHeaderRow}>
          <View style={styles.titleIconRow}>
            <View style={styles.iconBadge}>
              <Store size={20} color={COLORS.white} />
            </View>
            <View style={styles.titleTextWrapper}>
              <Text style={styles.screenTitle} numberOfLines={1}>
                Dark Stores & Hubs
              </Text>
            </View>
          </View>

          <View style={styles.headerActionsRow}>
            <TouchableOpacity
              style={styles.refreshBtn}
              onPress={handleRefresh}
              disabled={refreshing}
              accessibilityLabel="Refresh stores"
            >
              <RefreshCw
                size={14}
                color={COLORS.white}
                style={refreshing ? styles.rotating : undefined}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.createStoreBtn}
              onPress={() => {
                setFiveStepEditingStore(null);
                setShowFiveStepModal(true);
              }}
              activeOpacity={0.85}
              accessibilityLabel="New Dark Store"
            >
              <LinearGradient
                colors={GRADIENTS.primary}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.createBtnGradient}
              >
                <Plus size={14} color={COLORS.white} />
                <Text style={styles.createBtnText}>+ ADD DARK STORE</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>

        {/* Row 2: Subtitle Architecture Badge */}
        <View style={styles.subtitleRow}>
          <View style={styles.subtitleBadge}>
            <Text style={styles.subtitleBadgeText} numberOfLines={1}>
              City → Area → Store (1:1 Architecture) & Fulfillment
            </Text>
          </View>
        </View>

        {/* 2x2 Telemetry Summary KPI Grid (Clean & Fully Legible) */}
        <View style={styles.kpiGrid}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiValue}>{totalStores}</Text>
            <Text style={styles.kpiLabel}>Total Dark Stores</Text>
          </View>

          <View style={[styles.kpiCard, styles.kpiCardPink]}>
            <Text style={[styles.kpiValue, { color: COLORS.hotPink }]}>
              {stores.filter((s) => s.loginId).length} / {totalStores}
            </Text>
            <Text style={styles.kpiLabel}>Store IDs Active</Text>
          </View>

          <View style={[styles.kpiCard, styles.kpiCardPurple]}>
            <Text style={[styles.kpiValue, { color: COLORS.purple }]}>{totalOrders}</Text>
            <Text style={styles.kpiLabel}>
              Orders Handled {totalPending > 0 ? `(${totalPending} Active)` : ''}
            </Text>
          </View>

          <View style={[styles.kpiCard, styles.kpiCardBlue]}>
            <Text style={[styles.kpiValue, { color: COLORS.blue }]}>{totalRiders}</Text>
            <Text style={styles.kpiLabel}>Assigned Riders</Text>
          </View>
        </View>
      </LinearGradient>

      {/* ================= CASCADING FILTER CONTROLS & SEARCH BAR ================= */}
      <View style={styles.filterSection}>
        {/* Row 1: Search Box & New Store Button */}
        <View style={styles.searchRowContainer}>
          <View style={styles.searchBox}>
            <Search size={16} color={COLORS.textMuted} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search stores, areas, codes..."
              placeholderTextColor={COLORS.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <X size={15} color={COLORS.textMuted} />
              </TouchableOpacity>
            ) : null}
          </View>

          <TouchableOpacity
            style={[styles.fullViewBtn, isFullView && styles.fullViewBtnActive]}
            onPress={() => setIsFullView(!isFullView)}
            activeOpacity={0.85}
            accessibilityLabel="Full View"
          >
            {isFullView ? (
              <Minimize2 size={13} color={COLORS.purple} />
            ) : (
              <Maximize2 size={13} color={COLORS.navy} />
            )}
            <Text style={[styles.fullViewBtnText, isFullView && styles.fullViewBtnTextActive]}>
              {isFullView ? 'Compact' : 'Full View'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.createStoreBtn}
            onPress={() => {
              setFiveStepEditingStore(null);
              setShowFiveStepModal(true);
            }}
            activeOpacity={0.85}
            accessibilityLabel="New Dark Store"
          >
            <LinearGradient
              colors={GRADIENTS.primary}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.createBtnGradient}
            >
              <Plus size={14} color={COLORS.white} />
              <Text style={styles.createBtnText}>NEW STORE</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Row 2: Cascading City & Area Filter Buttons */}
        <View style={styles.cascadeFilterRow}>
          {/* City Filter Selector */}
          <View style={styles.cascadeDropdownCol}>
            <Text style={styles.cascadeFilterLabel}>CITY HIERARCHY</Text>
            <TouchableOpacity
              style={[
                styles.cascadeDropdownBtn,
                selectedCityFilter !== 'ALL' && styles.cascadeDropdownBtnActive,
              ]}
              onPress={() => setShowCityFilterModal(true)}
              activeOpacity={0.8}
            >
              <View style={styles.cascadeBtnContent}>
                <Building2
                  size={14}
                  color={selectedCityFilter !== 'ALL' ? COLORS.hotPink : COLORS.textMuted}
                />
                <Text
                  style={[
                    styles.cascadeBtnText,
                    selectedCityFilter !== 'ALL' && styles.cascadeBtnTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {selectedCityLabel}
                </Text>
              </View>
              <ChevronDown size={14} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Area Filter Selector (Cascades from City) */}
          <View style={styles.cascadeDropdownCol}>
            <Text style={styles.cascadeFilterLabel}>AREA (1:1 STORE)</Text>
            <TouchableOpacity
              style={[
                styles.cascadeDropdownBtn,
                selectedAreaFilter !== 'ALL' && styles.cascadeDropdownBtnActive,
              ]}
              onPress={() => setShowAreaFilterModal(true)}
              activeOpacity={0.8}
            >
              <View style={styles.cascadeBtnContent}>
                <MapPin
                  size={14}
                  color={selectedAreaFilter !== 'ALL' ? COLORS.purple : COLORS.textMuted}
                />
                <Text
                  style={[
                    styles.cascadeBtnText,
                    selectedAreaFilter !== 'ALL' && styles.cascadeBtnTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {selectedAreaLabel}
                </Text>
              </View>
              <ChevronDown size={14} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Reset Filters Pill */}
          {(selectedCityFilter !== 'ALL' || selectedAreaFilter !== 'ALL') && (
            <TouchableOpacity
              style={styles.clearFiltersBtn}
              onPress={() => {
                setSelectedCityFilter('ALL');
                setSelectedAreaFilter('ALL');
              }}
            >
              <X size={12} color={COLORS.error} />
              <Text style={styles.clearFiltersText}>Reset</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Row 3: Status Filter Chips */}
        <View style={styles.filterChipsRow}>
          {(['All', 'Active', 'Pending', 'On Shift', 'Logged In'] as const).map((filter) => {
            const isAll = filter === 'All';
            const count = filteredStores.length;
            const isSelected = filterStatus === filter;
            return (
              <TouchableOpacity
                key={filter}
                style={[
                  styles.filterChip,
                  isSelected && styles.filterChipActive,
                  isAll && { position: 'relative', paddingRight: count > 0 ? 22 : 12 },
                ]}
                onPress={() => setFilterStatus(filter)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    isSelected && styles.filterChipTextActive,
                  ]}
                >
                  {filter}
                </Text>
                {isAll && count > 0 && (
                  <View style={styles.chipBadge}>
                    <Text style={styles.chipBadgeText}>{count}</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* ================= STORES LIST GROUPED BY CITY ================= */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.hotPink} />
          <Text style={styles.loadingText}>Loading Dark Stores from MongoDB Atlas...</Text>
        </View>
      ) : filteredStores.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Store size={48} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>No Dark Stores Found</Text>
          <Text style={styles.emptySubtitle}>
            {searchQuery || selectedCityFilter !== 'ALL' || selectedAreaFilter !== 'ALL'
              ? 'No dark store matches the selected city, area, or search query.'
              : 'Create your first dark store to get started.'}
          </Text>
          <TouchableOpacity
            style={styles.emptyActionBtn}
            onPress={() => {
              setSelectedCityFilter('ALL');
              setSelectedAreaFilter('ALL');
              setSearchQuery('');
            }}
          >
            <Text style={styles.emptyActionText}>Clear All Filters</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.listContent}>
          {isFullView && (
            <View style={styles.fullViewHeaderBar}>
              <TouchableOpacity
                style={styles.fullViewBackBtn}
                onPress={() => setIsFullView(false)}
                activeOpacity={0.75}
              >
                <ChevronLeft size={16} color={COLORS.purple} />
                <Text style={styles.fullViewBackText}>Back to Compact View</Text>
              </TouchableOpacity>
              <View style={styles.fullViewCountBadge}>
                <Text style={styles.fullViewCountText}>
                  {filteredStores.length} {filteredStores.length === 1 ? 'STORE' : 'STORES'}
                </Text>
              </View>
            </View>
          )}

          {isFullView ? (
            <View style={styles.fullViewStoresList}>
              {filteredStores.map((store) => {
                const hasLogin = !!store.loginId;
                const hasLoggedIn = !!store.lastLoginAt;
                const isStoreActive = store.isActive !== false;
                const staffOnShift = Number(store.staffOnShift ?? (store.isOnShift ? 1 : 0));
                const staffTotal = Number(store.staffTotal ?? (staffOnShift > 0 ? staffOnShift : 1));
                const hasPickers = staffOnShift > 0;
                const coordsText = Array.isArray(store.coordinates) && store.coordinates.length >= 2
                  ? `${store.coordinates[0]}, ${store.coordinates[1]}`
                  : null;

                return (
                  <View key={store.id} style={styles.fullViewCard}>
                    {/* Top Header: Name and Status Badge */}
                    <View style={styles.fullViewCardTop}>
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <Text style={styles.fullViewStoreName}>{store.name}</Text>
                        <View style={styles.fullViewIdRow}>
                          <View style={styles.fullViewIdBadge}>
                            <Text style={styles.fullViewIdText}>ID: {store.id}</Text>
                          </View>
                          <View style={styles.fullViewCodeBadge}>
                            <Text style={styles.fullViewCodeText}>CODE: {store.code}</Text>
                          </View>
                        </View>
                      </View>

                      {store.status === 'PENDING' ? (
                        <View style={[styles.activeTag, { backgroundColor: '#FEF3C7' }]}>
                          <View style={[styles.activeDot, { backgroundColor: '#F59E0B' }]} />
                          <Text style={[styles.activeTagText, { color: '#B45309' }]}>APPROVAL PENDING</Text>
                        </View>
                      ) : !isStoreActive ? (
                        <View style={[styles.activeTag, styles.statusInactiveTag]}>
                          <View style={[styles.activeDot, { backgroundColor: COLORS.error }]} />
                          <Text style={[styles.activeTagText, { color: COLORS.error }]}>STORE INACTIVE</Text>
                        </View>
                      ) : hasPickers ? (
                        <View style={[styles.activeTag, styles.statusOnlineTag]}>
                          <View style={[styles.activeDot, { backgroundColor: COLORS.success }]} />
                          <Text style={[styles.activeTagText, { color: COLORS.success }]}>
                            ACTIVE · {staffOnShift}/{staffTotal} ON SHIFT
                          </Text>
                        </View>
                      ) : (
                        <View style={[styles.activeTag, styles.statusWarningTag]}>
                          <View style={[styles.activeDot, { backgroundColor: '#F59E0B' }]} />
                          <Text style={[styles.activeTagText, { color: '#B45309' }]}>
                            ACTIVE · NO PICKERS
                          </Text>
                        </View>
                      )}
                    </View>

                    {/* Warning Banner if Store is Active but 0 pickers on shift */}
                    {isStoreActive && !hasPickers && (
                      <View style={styles.unattendedWarningBox}>
                        <AlertTriangle size={13} color="#D97706" style={{ marginRight: 6 }} />
                        <Text style={styles.unattendedWarningText}>
                          ⚠️ Orders may not be picked — no pickers currently on shift
                        </Text>
                      </View>
                    )}

                    {/* Operating Area, City, Address & Location Info */}
                    <View style={styles.fullViewInfoSection}>
                      <View style={styles.fullViewInfoRow}>
                        <Text style={styles.fullViewInfoLabel}>OPERATING AREA:</Text>
                        <Text style={styles.fullViewInfoValue}>
                          {store.areaName || 'Paldi / Central'}
                        </Text>
                      </View>

                      <View style={styles.fullViewInfoRow}>
                        <Text style={styles.fullViewInfoLabel}>CITY / CLUSTER:</Text>
                        <Text style={styles.fullViewInfoValue}>
                          {store.cityName || store.city || 'Ahmedabad'}
                        </Text>
                      </View>

                      <View style={styles.fullViewInfoRow}>
                        <Text style={styles.fullViewInfoLabel}>ADDRESS:</Text>
                        <Text style={styles.fullViewInfoValue}>
                          {store.address
                            ? `${store.address}${store.pincode ? ` - ${store.pincode}` : ''}`
                            : 'Physical address pending specification'}
                        </Text>
                      </View>

                      {coordsText && (
                        <View style={styles.fullViewInfoRow}>
                          <Text style={styles.fullViewInfoLabel}>GPS COORDS:</Text>
                          <Text style={[styles.fullViewInfoValue, { fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', fontSize: 11 }]}>
                            {coordsText}
                          </Text>
                        </View>
                      )}
                    </View>

                    {/* Authentication & Store Login Credentials Box */}
                    <View style={styles.fullViewCredBox}>
                      <View style={styles.fullViewCredTextCol}>
                        <Text style={styles.fullViewCredLabel}>STORE LOGIN ID</Text>
                        <Text style={styles.fullViewCredValue}>
                          {hasLogin ? store.loginId : 'No Login ID Assigned'}
                        </Text>
                      </View>

                      <View style={styles.fullViewCredActions}>
                        {hasLogin && (
                          <TouchableOpacity
                            style={styles.copyBtn}
                            onPress={() => copyToClipboard(store.loginId!, 'Store ID')}
                            activeOpacity={0.7}
                          >
                            <Copy size={13} color={COLORS.textPrimary} />
                            <Text style={styles.copyBtnText}>Copy ID</Text>
                          </TouchableOpacity>
                        )}

                        <TouchableOpacity
                          style={styles.editBtn}
                          onPress={() => openEditStoreModal(store)}
                          activeOpacity={0.7}
                        >
                          <Edit3 size={13} color="#FFFFFF" />
                          <Text style={styles.editBtnText}>Edit Store</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.resetBtn}
                          onPress={() => openResetPasswordModal(store)}
                          activeOpacity={0.7}
                        >
                          <KeyRound size={13} color={COLORS.purple} />
                          <Text style={styles.resetBtnText}>Reset Password</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Operational Metrics Grid */}
                    <View style={styles.fullViewMetricsGrid}>
                      <View style={styles.fullViewMetricCard}>
                        <Package size={16} color={COLORS.hotPink} />
                        <View>
                          <Text style={styles.fullViewMetricVal}>{store.orderCount || 0}</Text>
                          <Text style={styles.fullViewMetricLbl}>Orders Handled</Text>
                        </View>
                      </View>

                      <View style={styles.fullViewMetricCard}>
                        <Bike size={16} color={COLORS.blue} />
                        <View>
                          <Text style={styles.fullViewMetricVal}>{store.riderCount || 0}</Text>
                          <Text style={styles.fullViewMetricLbl}>Assigned Riders</Text>
                        </View>
                      </View>

                      <View style={styles.fullViewMetricCard}>
                        <Radio size={16} color={COLORS.purple} />
                        <View>
                          <Text style={styles.fullViewMetricVal}>{store.serviceRadiusKm || 4.5} km</Text>
                          <Text style={styles.fullViewMetricLbl}>Service Radius</Text>
                        </View>
                      </View>

                      <View style={styles.fullViewMetricCard}>
                        <Clock size={16} color={COLORS.success} />
                        <View>
                          <Text style={styles.fullViewMetricVal}>{store.estimatedDeliveryMinutes || 9} mins</Text>
                          <Text style={styles.fullViewMetricLbl}>Delivery SLA</Text>
                        </View>
                      </View>
                    </View>

                    {/* Approval Banner if Pending */}
                    {store.status === 'PENDING' && (
                      <View style={styles.storeApprovalBanner}>
                        <View style={styles.storeApprovalLeft}>
                          <AlertTriangle size={15} color="#D97706" style={{ marginRight: 6 }} />
                          <View>
                            <Text style={styles.storeApprovalTitle}>Approval Required</Text>
                            <Text style={styles.storeApprovalSub}>Dark Store registration is awaiting admin verification</Text>
                          </View>
                        </View>
                        <View style={styles.storeApprovalBtns}>
                          <TouchableOpacity
                            style={styles.rejectStoreBtn}
                            onPress={() => handleRejectStore(store.id)}
                          >
                            <X size={13} color={COLORS.error} style={{ marginRight: 4 }} />
                            <Text style={styles.rejectStoreBtnText}>Reject</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.approveStoreBtn}
                            onPress={() => handleApproveStore(store.id)}
                          >
                            <CheckCircle2 size={13} color="#FFFFFF" style={{ marginRight: 4 }} />
                            <Text style={styles.approveStoreBtnText}>Approve Store</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}

                    {/* Footer: Shift / Last Login & Delete Store Action */}
                    <View style={styles.fullViewFooterRow}>
                      <Text style={styles.lastLoginText}>
                        {hasLoggedIn
                          ? `Last Login: ${new Date(store.lastLoginAt!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                          : 'Shift: Shared Store Tablet'}
                      </Text>

                      <TouchableOpacity
                        style={styles.fullViewDeleteBtn}
                        onPress={() => setDeleteConfirmStore(store)}
                        activeOpacity={0.7}
                      >
                        <Trash2 size={13} color={COLORS.error} />
                        <Text style={styles.fullViewDeleteText}>Delete Store</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            cityGroups.map((cityName) => {
            const cityStores = storesByCity[cityName] || [];
            return (
              <View key={cityName} style={styles.citySectionGroup}>
                {/* 🏙️ City Section Header */}
                <View style={styles.citySectionHeader}>
                  <View style={styles.citySectionHeaderLeft}>
                    <Text style={styles.citySectionEmoji}>🏙️</Text>
                    <Text style={styles.citySectionTitle}>{cityName.toUpperCase()}</Text>
                    <View style={styles.cityStoreCountBadge}>
                      <Text style={styles.cityStoreCountText}>
                        {cityStores.length} {cityStores.length === 1 ? 'Store' : 'Stores'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.cityHubStatusTag}>
                    <View style={styles.activeDot} />
                    <Text style={styles.cityHubStatusText}>Active Cluster</Text>
                  </View>
                </View>

                {/* Stores in this city */}
                <View style={styles.cityStoresList}>
                  {cityStores.map((store) => {
                    const hasLogin = !!store.loginId;
                    const hasLoggedIn = !!store.lastLoginAt;
                    const isStoreActive = store.isActive !== false;
                    const staffOnShift = Number(store.staffOnShift ?? (store.isOnShift ? 1 : 0));
                    const staffTotal = Number(store.staffTotal ?? (staffOnShift > 0 ? staffOnShift : 1));
                    const hasPickers = staffOnShift > 0;

                    return (
                      <View key={store.id} style={styles.storeCard}>
                        {/* Store Header Row */}
                        <View style={styles.cardHeader}>
                          <View style={styles.storeIconCircle}>
                            <Store size={20} color={COLORS.purple} />
                          </View>
                          <View style={styles.storeMainInfo}>
                            <View style={styles.storeTitleRow}>
                              <View style={styles.storeNameContainer}>
                                <Text style={styles.storeName}>{store.name}</Text>
                              </View>
                              {store.status === 'PENDING' ? (
                                <View style={[styles.activeTag, { backgroundColor: '#FEF3C7' }]}>
                                  <View style={[styles.activeDot, { backgroundColor: '#F59E0B' }]} />
                                  <Text style={[styles.activeTagText, { color: '#B45309' }]}>APPROVAL PENDING</Text>
                                </View>
                              ) : !isStoreActive ? (
                                <View style={[styles.activeTag, styles.statusInactiveTag]}>
                                  <View style={[styles.activeDot, { backgroundColor: COLORS.error }]} />
                                  <Text style={[styles.activeTagText, { color: COLORS.error }]}>STORE INACTIVE</Text>
                                </View>
                              ) : hasPickers ? (
                                <View style={[styles.activeTag, styles.statusOnlineTag]}>
                                  <View style={[styles.activeDot, { backgroundColor: COLORS.success }]} />
                                  <Text style={[styles.activeTagText, { color: COLORS.success }]}>
                                    STORE ACTIVE · {staffOnShift}/{staffTotal} ON SHIFT
                                  </Text>
                                </View>
                              ) : (
                                <View style={[styles.activeTag, styles.statusWarningTag]}>
                                  <View style={[styles.activeDot, { backgroundColor: '#F59E0B' }]} />
                                  <Text style={[styles.activeTagText, { color: '#B45309' }]}>
                                    STORE ACTIVE · NO PICKERS
                                  </Text>
                                </View>
                              )}
                            </View>

                            <View style={styles.storeMetaRow}>
                              <Text style={styles.storeCode}>CODE: {store.code}</Text>
                              {isStoreActive && (
                                <View style={[styles.pickerLiveIndicator, !hasPickers && styles.pickerLiveIndicatorWarning]}>
                                  <Users size={12} color={hasPickers ? COLORS.success : '#B45309'} style={{ marginRight: 5 }} />
                                  <Text style={[styles.pickerLiveText, { color: hasPickers ? COLORS.success : '#B45309' }]}>
                                    {hasPickers ? `${staffOnShift} of ${staffTotal} pickers on shift` : '0 pickers on shift'}
                                  </Text>
                                </View>
                              )}
                            </View>

                            {/* Warning Banner if Store is Active but 0 pickers on shift */}
                            {isStoreActive && !hasPickers && (
                              <View style={styles.unattendedWarningBox}>
                                <AlertTriangle size={13} color="#D97706" style={{ marginRight: 6 }} />
                                <Text style={styles.unattendedWarningText}>
                                  ⚠️ Orders may not be picked — no pickers currently on shift
                                </Text>
                              </View>
                            )}
                          </View>
                        </View>

                        {/* 🔒 Operating Area and City Identity Banner */}
                        <View style={styles.cardAreaLockBanner}>
                          <View style={styles.cardAreaLockLeft}>
                            <Lock size={12} color={COLORS.purple} />
                            <Text style={styles.cardAreaLockLabel}>OPERATING AREA:</Text>
                            <Text style={styles.cardAreaLockValue}>
                              {store.areaName || 'Paldi / Central'}
                            </Text>
                          </View>
                          <View style={styles.cardCityBadge}>
                            <MapPin size={11} color={COLORS.hotPink} />
                            <Text style={styles.cardCityBadgeText}>
                              {store.cityName || store.city || cityName}
                            </Text>
                          </View>
                        </View>

                        {/* Authentication Credentials Highlight Box */}
                        <View style={styles.credentialsBox}>
                          <View style={styles.credLeft}>
                            <KeyRound size={16} color={COLORS.purple} style={{ marginRight: 8, flexShrink: 0 }} />
                            <View style={{ flex: 1, minWidth: 140 }}>
                              <Text style={styles.credLabel}>STORE LOGIN ID</Text>
                              <Text style={styles.credValue} numberOfLines={1} ellipsizeMode="middle">
                                {hasLogin ? store.loginId : 'No Login ID Assigned'}
                              </Text>
                            </View>
                          </View>

                          <View style={styles.credActions}>
                            {hasLogin && (
                              <TouchableOpacity
                                style={styles.copyBtn}
                                onPress={() => copyToClipboard(store.loginId!, 'Store ID')}
                              >
                                <Copy size={13} color={COLORS.textPrimary} />
                                <Text style={styles.copyBtnText}>Copy ID</Text>
                              </TouchableOpacity>
                            )}

                            <TouchableOpacity
                              style={styles.editBtn}
                              onPress={() => openEditStoreModal(store)}
                            >
                              <Edit3 size={13} color="#FFFFFF" />
                              <Text style={styles.editBtnText}>Edit Store</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                              style={styles.resetBtn}
                              onPress={() => openResetPasswordModal(store)}
                            >
                              <KeyRound size={13} color={COLORS.purple} />
                              <Text style={styles.resetBtnText}>Reset Password</Text>
                            </TouchableOpacity>
                          </View>
                        </View>

                        {/* Metrics Pill Grid */}
                        <View style={styles.cardMetricsGrid}>
                          <View style={styles.cardMetricItem}>
                            <Package size={14} color={COLORS.hotPink} />
                            <Text style={styles.cardMetricText}>
                              <Text style={styles.cardMetricBold}>{store.orderCount || 0}</Text> Orders
                            </Text>
                          </View>

                          <View style={styles.cardMetricItem}>
                            <Bike size={14} color={COLORS.blue} />
                            <Text style={styles.cardMetricText}>
                              <Text style={styles.cardMetricBold}>{store.riderCount || 0}</Text> Riders
                            </Text>
                          </View>

                          <View style={styles.cardMetricItem}>
                            <Radio size={14} color={COLORS.purple} />
                            <Text style={styles.cardMetricText}>
                              <Text style={styles.cardMetricBold}>{store.serviceRadiusKm || 4.5}</Text> km Radius
                            </Text>
                          </View>

                          <View style={styles.cardMetricItem}>
                            <Clock size={14} color={COLORS.success} />
                            <Text style={styles.cardMetricText}>
                              <Text style={styles.cardMetricBold}>{store.estimatedDeliveryMinutes || 9}</Text> min SLA
                            </Text>
                          </View>
                        </View>

                        {/* Real Admin Approval Action Bar for Pending Stores */}
                        {store.status === 'PENDING' && (
                          <View style={styles.storeApprovalBanner}>
                            <View style={styles.storeApprovalLeft}>
                              <AlertTriangle size={15} color="#D97706" style={{ marginRight: 6 }} />
                              <View>
                                <Text style={styles.storeApprovalTitle}>Approval Required</Text>
                                <Text style={styles.storeApprovalSub}>Dark Store registration is awaiting admin verification</Text>
                              </View>
                            </View>
                            <View style={styles.storeApprovalBtns}>
                              <TouchableOpacity
                                style={styles.rejectStoreBtn}
                                onPress={() => handleRejectStore(store.id)}
                              >
                                <X size={13} color={COLORS.error} style={{ marginRight: 4 }} />
                                <Text style={styles.rejectStoreBtnText}>Reject</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={styles.approveStoreBtn}
                                onPress={() => handleApproveStore(store.id)}
                              >
                                <CheckCircle2 size={13} color="#FFFFFF" style={{ marginRight: 4 }} />
                                <Text style={styles.approveStoreBtnText}>Approve Store</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        )}

                        {/* Location & Status Footer */}
                        <View style={styles.cardFooter}>
                          <View style={styles.addressRow}>
                            <Navigation size={13} color={COLORS.textMuted} style={{ marginRight: 4 }} />
                            <Text style={styles.addressText} numberOfLines={1}>
                              {store.address
                                ? `${store.address}, ${store.city} - ${store.pincode || ''}`
                                : `${store.city} Hub`}
                            </Text>
                          </View>

                          <View style={styles.footerActions}>
                            <Text style={styles.lastLoginText}>
                              {hasLoggedIn
                                ? `Last Login: ${new Date(store.lastLoginAt!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                                : 'Shift: Shared Store Tablet'}
                            </Text>

                            <TouchableOpacity
                              style={styles.footerEditBtn}
                              onPress={() => openEditStoreModal(store)}
                            >
                              <Edit3 size={14} color={COLORS.purple} />
                            </TouchableOpacity>

                            <TouchableOpacity
                              style={styles.deleteBtn}
                              onPress={() => setDeleteConfirmStore(store)}
                            >
                              <Trash2 size={14} color={COLORS.error} />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          })
        )}
        </View>
      )}
      </ScrollView>

      {/* ================= MODAL: CITY FILTER SELECTOR ================= */}
      <Modal
        visible={showCityFilterModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCityFilterModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalPanel, { maxHeight: 420 }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Building2 size={20} color={COLORS.hotPink} />
                <Text style={styles.modalTitle}>Filter Stores by City</Text>
              </View>
              <TouchableOpacity onPress={() => setShowCityFilterModal(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {/* Option: All Cities */}
              <TouchableOpacity
                style={[
                  styles.filterOptionItem,
                  selectedCityFilter === 'ALL' && styles.filterOptionItemActive,
                ]}
                onPress={() => {
                  setSelectedCityFilter('ALL');
                  setSelectedAreaFilter('ALL');
                  setShowCityFilterModal(false);
                }}
              >
                <View style={styles.filterOptionLeft}>
                  <Building2 size={16} color={selectedCityFilter === 'ALL' ? COLORS.hotPink : COLORS.textMuted} />
                  <Text
                    style={[
                      styles.filterOptionText,
                      selectedCityFilter === 'ALL' && styles.filterOptionTextActive,
                    ]}
                  >
                    All Cities (All Stores)
                  </Text>
                </View>
                {selectedCityFilter === 'ALL' && <Check size={16} color={COLORS.hotPink} />}
              </TouchableOpacity>

              {/* Each Active City */}
              {activeCities.map((city) => {
                const cityIdStr = city.id || city._id || '';
                const isSelected =
                  selectedCityFilter === cityIdStr ||
                  selectedCityFilter.toLowerCase() === city.name.toLowerCase();
                const count = stores.filter(
                  (s) =>
                    (s.cityId && cityIdStr && String(s.cityId) === String(cityIdStr)) ||
                    (s.cityName || s.city || '').toLowerCase() === city.name.toLowerCase()
                ).length;

                return (
                  <TouchableOpacity
                    key={cityIdStr || city.name}
                    style={[
                      styles.filterOptionItem,
                      isSelected && styles.filterOptionItemActive,
                    ]}
                    onPress={() => {
                      setSelectedCityFilter(cityIdStr || city.name);
                      setSelectedAreaFilter('ALL'); // Reset area when city changes
                      setShowCityFilterModal(false);
                    }}
                  >
                    <View style={styles.filterOptionLeft}>
                      <Text style={styles.cityOptionEmoji}>🏙️</Text>
                      <View>
                        <Text
                          style={[
                            styles.filterOptionText,
                            isSelected && styles.filterOptionTextActive,
                          ]}
                        >
                          {city.name}
                        </Text>
                        <Text style={styles.filterOptionSubtext}>
                          {count} {count === 1 ? 'Dark Store' : 'Dark Stores'} Assigned
                        </Text>
                      </View>
                    </View>
                    {isSelected && <Check size={16} color={COLORS.hotPink} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL: AREA FILTER SELECTOR ================= */}
      <Modal
        visible={showAreaFilterModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAreaFilterModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalPanel, { maxHeight: 480 }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <MapPin size={20} color={COLORS.purple} />
                <View>
                  <Text style={styles.modalTitle}>Filter Stores by Area</Text>
                  <Text style={styles.modalSubtitle}>
                    {selectedCityFilter === 'ALL'
                      ? 'Showing all areas across all cities'
                      : `Scoped to ${selectedCityLabel} areas`}
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setShowAreaFilterModal(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {/* Option: All Areas */}
              <TouchableOpacity
                style={[
                  styles.filterOptionItem,
                  selectedAreaFilter === 'ALL' && styles.filterOptionItemActive,
                ]}
                onPress={() => {
                  setSelectedAreaFilter('ALL');
                  setShowAreaFilterModal(false);
                }}
              >
                <View style={styles.filterOptionLeft}>
                  <MapPin size={16} color={selectedAreaFilter === 'ALL' ? COLORS.purple : COLORS.textMuted} />
                  <Text
                    style={[
                      styles.filterOptionText,
                      selectedAreaFilter === 'ALL' && styles.filterOptionTextActive,
                    ]}
                  >
                    All Areas
                  </Text>
                </View>
                {selectedAreaFilter === 'ALL' && <Check size={16} color={COLORS.purple} />}
              </TouchableOpacity>

              {/* Each Area */}
              {filterableAreas.map((area) => {
                const areaIdStr = area.id || area._id || '';
                const isSelected =
                  selectedAreaFilter === areaIdStr ||
                  selectedAreaFilter.toLowerCase() === area.name.toLowerCase();

                // Find store assigned to this area
                const assignedStore = stores.find(
                  (s) =>
                    (s.areaId && areaIdStr && String(s.areaId) === String(areaIdStr)) ||
                    (s.areaName && s.areaName.toLowerCase() === area.name.toLowerCase())
                );

                return (
                  <TouchableOpacity
                    key={areaIdStr || area.name}
                    style={[
                      styles.filterOptionItem,
                      isSelected && styles.filterOptionItemActive,
                    ]}
                    onPress={() => {
                      setSelectedAreaFilter(areaIdStr || area.name);
                      setShowAreaFilterModal(false);
                    }}
                  >
                    <View style={styles.filterOptionLeft}>
                      <Lock size={14} color={assignedStore ? COLORS.purple : COLORS.textMuted} />
                      <View>
                        <Text
                          style={[
                            styles.filterOptionText,
                            isSelected && styles.filterOptionTextActive,
                          ]}
                        >
                          {area.name}
                        </Text>
                        <Text style={styles.filterOptionSubtext}>
                          {assignedStore
                            ? `Store: ${assignedStore.name}`
                            : 'No Store Currently Assigned'}
                        </Text>
                      </View>
                    </View>
                    {isSelected && <Check size={16} color={COLORS.purple} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL: CREATE DARK STORE (WITH CITY & AREA CASCADE) ================= */}
      <Modal
        visible={showCreateModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCreateModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalPanel}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Store size={20} color={COLORS.hotPink} />
                <View>
                  <Text style={styles.modalTitle}>Create New Dark Store</Text>
                  <Text style={styles.modalSubtitle}>City → Area → Store 1:1 Architecture</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            {createdCredentials ? (
              <View style={styles.successCredBox}>
                <CheckCircle2 size={36} color={COLORS.success} style={{ marginBottom: 12 }} />
                <Text style={styles.successTitle}>Dark Store Created Successfully!</Text>
                <Text style={styles.successDesc}>
                  Share these store credentials with your dark store staff / tablet.
                </Text>

                <View style={styles.credDisplayBox}>
                  <View style={styles.credDisplayRow}>
                    <Text style={styles.credDisplayLabel}>Store Name:</Text>
                    <Text style={styles.credDisplayValue}>{createdCredentials.name}</Text>
                  </View>
                  <View style={styles.credDisplayRow}>
                    <Text style={styles.credDisplayLabel}>Store ID:</Text>
                    <Text style={[styles.credDisplayValue, { color: COLORS.purple, fontWeight: '700' }]}>
                      {createdCredentials.loginId}
                    </Text>
                  </View>
                  <View style={styles.credDisplayRow}>
                    <Text style={styles.credDisplayLabel}>Password:</Text>
                    <Text style={[styles.credDisplayValue, { color: COLORS.hotPink, fontWeight: '700' }]}>
                      {createdCredentials.password}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.copyAllBtn}
                  onPress={() =>
                    copyToClipboard(
                      `🏪 WOMUP STORE LOGIN CREDENTIALS\nStore: ${createdCredentials.name}\nStore ID: ${createdCredentials.loginId}\nPassword: ${createdCredentials.password}\nLogin at: http://localhost:8084`,
                      'Full Credentials'
                    )
                  }
                >
                  <Copy size={16} color={COLORS.white} />
                  <Text style={styles.copyAllBtnText}>Copy Full Credentials</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.doneBtn}
                  onPress={() => setShowCreateModal(false)}
                >
                  <Text style={styles.doneBtnText}>Close & Return</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                {/* Section 1: City & Area Cascading Selectors */}
                <Text style={styles.inputSectionTitle}>1. City & Area Assignment</Text>
                <Text style={styles.helperText}>
                  Assign the dark store to an operational Area with available store capacity slots.
                </Text>

                {/* City Picker in Modal */}
                <Text style={styles.inputLabel}>Select City *</Text>
                <TouchableOpacity
                  style={styles.modalSelectorBtn}
                  onPress={() => setShowCreateCityPicker(true)}
                >
                  <View style={styles.cascadeBtnContent}>
                    <Building2 size={16} color={COLORS.hotPink} />
                    <Text style={styles.modalSelectorText}>{newCityName}</Text>
                  </View>
                  <ChevronDown size={16} color={COLORS.textMuted} />
                </TouchableOpacity>

                {/* Area Picker in Modal */}
                <Text style={styles.inputLabel}>Select Area *</Text>
                <TouchableOpacity
                  style={[
                    styles.modalSelectorBtn,
                    !newAreaName && styles.modalSelectorBtnPlaceholder,
                  ]}
                  onPress={() => setShowCreateAreaPicker(true)}
                >
                  <View style={styles.cascadeBtnContent}>
                    <MapPin size={16} color={newAreaName ? COLORS.purple : COLORS.textMuted} />
                    <Text
                      style={[
                        styles.modalSelectorText,
                        !newAreaName && { color: COLORS.textMuted },
                      ]}
                    >
                      {newAreaName ? newAreaName : 'Select an unassigned area...'}
                    </Text>
                  </View>
                  <ChevronDown size={16} color={COLORS.textMuted} />
                </TouchableOpacity>

                {/* Section 2: Basic Store Identity */}
                <Text style={[styles.inputSectionTitle, { marginTop: 14 }]}>2. Store Details</Text>

                <Text style={styles.inputLabel}>Store Name *</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Wom Up Satellite Dark Store"
                  value={newStoreName}
                  onChangeText={(v) => handleNameOrCodeChange(v, newStoreCode)}
                />

                <Text style={styles.inputLabel}>Store Code * (Used in order prefixes)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. STORE-SATELLITE"
                  value={newStoreCode}
                  onChangeText={(v) => handleNameOrCodeChange(newStoreName, v)}
                  autoCapitalize="characters"
                />

                {/* Section 3: Credentials */}
                <Text style={styles.inputSectionTitle}>3. Store Login Credentials</Text>
                <Text style={styles.helperText}>
                  All pickers & tablets at this dark store will use this Store ID and Password.
                </Text>

                <Text style={styles.inputLabel}>Store Login ID *</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. womupSatellite"
                  value={newLoginId}
                  onChangeText={setNewLoginId}
                  autoCapitalize="none"
                />

                <View style={styles.labelWithAction}>
                  <Text style={styles.inputLabel}>Store Password *</Text>
                  <TouchableOpacity
                    onPress={() => setNewPassword(generateRandomPassword())}
                  >
                    <Text style={styles.generateText}>Generate Random</Text>
                  </TouchableOpacity>
                </View>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Womup@2026"
                  value={newPassword}
                  onChangeText={setNewPassword}
                  autoCapitalize="none"
                />

                {/* Section 4: Physical Address & SLA */}
                <Text style={styles.inputSectionTitle}>4. Location & Delivery SLA</Text>

                <Text style={styles.inputLabel}>Physical Address *</Text>
                <TextInput
                  style={[styles.textInput, { height: 50 }]}
                  placeholder="Shop No, Building, Road, Area"
                  value={newAddress}
                  onChangeText={setNewAddress}
                  multiline
                />

                <View style={styles.formRow}>
                  <View style={styles.formCol}>
                    <Text style={styles.inputLabel}>Pincode</Text>
                    <TextInput
                      style={styles.textInput}
                      value={newPincode}
                      onChangeText={setNewPincode}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={styles.formCol}>
                    <Text style={styles.inputLabel}>Service Radius (km)</Text>
                    <TextInput
                      style={styles.textInput}
                      value={newRadius}
                      onChangeText={setNewRadius}
                      keyboardType="numeric"
                    />
                  </View>
                </View>

                <View style={styles.formRow}>
                  <View style={styles.formCol}>
                    <Text style={styles.inputLabel}>Est. Delivery (mins)</Text>
                    <TextInput
                      style={styles.textInput}
                      value={newDeliveryMins}
                      onChangeText={setNewDeliveryMins}
                      keyboardType="numeric"
                    />
                  </View>
                </View>

                {/* Physical Store GPS Coordinates Callout */}
                <View style={{ backgroundColor: '#EEF2FF', borderWidth: 1, borderColor: '#C7D2FE', borderRadius: 8, padding: 10, marginTop: 10, marginBottom: 8 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: '#3730A3', marginBottom: 2 }}>
                    📍 Physical Store GPS Coordinates (Unique per Store)
                  </Text>
                  <Text style={{ fontSize: 10, color: '#4338CA', lineHeight: 14 }}>
                    Each dark store must have its own physical coordinates separate from the Area center. The system routes orders to the nearest physical dark store in this area.
                  </Text>
                </View>

                <View style={styles.formRow}>
                  <View style={styles.formCol}>
                    <Text style={styles.inputLabel}>Store Latitude *</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="e.g. 23.0250"
                      value={newLatitude}
                      onChangeText={setNewLatitude}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={styles.formCol}>
                    <Text style={styles.inputLabel}>Store Longitude *</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="e.g. 72.5780"
                      value={newLongitude}
                      onChangeText={setNewLongitude}
                      keyboardType="numeric"
                    />
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.submitCreateBtn}
                  onPress={handleCreateStore}
                  disabled={createSubmitting}
                >
                  <LinearGradient colors={GRADIENTS.primary} style={styles.submitGradient}>
                    {createSubmitting ? (
                      <ActivityIndicator size="small" color={COLORS.white} />
                    ) : (
                      <>
                        <Plus size={16} color={COLORS.white} style={{ marginRight: 6 }} />
                        <Text style={styles.submitBtnText}>Create Dark Store</Text>
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Picker Modal for City in Create Flow */}
      <Modal
        visible={showCreateCityPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCreateCityPicker(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalPanel, { maxHeight: 380 }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Building2 size={18} color={COLORS.hotPink} />
                <Text style={styles.modalTitle}>Choose City for Store</Text>
              </View>
              <TouchableOpacity onPress={() => setShowCreateCityPicker(false)}>
                <X size={18} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              {activeCities.map((c) => (
                <TouchableOpacity
                  key={c.id || c._id || c.name}
                  style={[
                    styles.filterOptionItem,
                    newCityName === c.name && styles.filterOptionItemActive,
                  ]}
                  onPress={() => handleSelectCreateCity(c)}
                >
                  <View style={styles.filterOptionLeft}>
                    <Text style={styles.cityOptionEmoji}>🏙️</Text>
                    <Text style={styles.filterOptionText}>{c.name}</Text>
                  </View>
                  {newCityName === c.name && <Check size={16} color={COLORS.hotPink} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Picker Modal for Area in Create Flow */}
      <Modal
        visible={showCreateAreaPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCreateAreaPicker(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalPanel, { maxHeight: 460 }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <MapPin size={18} color={COLORS.purple} />
                <View>
                  <Text style={styles.modalTitle}>Choose Area for Store</Text>
                  <Text style={styles.modalSubtitle}>Capacity & Slot Availability</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setShowCreateAreaPicker(false)}>
                <X size={18} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              {zones
                .filter((z) => {
                  if (!newCityName) return true;
                  if (z.cityName && z.cityName.toLowerCase() === newCityName.toLowerCase()) return true;
                  if (z.city && z.city.toLowerCase() === newCityName.toLowerCase()) return true;
                  if (z.cityId && newCityId && String(z.cityId) === String(newCityId)) return true;
                  return false;
                })
                .map((a) => {
                  const areaIdStr = a.id || a._id || '';
                  const matchingStores = stores.filter(
                    (s) =>
                      (s.areaId && areaIdStr && String(s.areaId) === String(areaIdStr)) ||
                      (s.areaName && s.areaName.toLowerCase() === a.name.toLowerCase())
                  );
                  const maxStores = Number(a.maxStores) || 1;
                  const currentCount = a.assignedStores?.length || matchingStores.length;
                  const availableSlots = Math.max(0, maxStores - currentCount);
                  const isFull = currentCount >= maxStores;

                  return (
                    <TouchableOpacity
                      key={areaIdStr || a.name}
                      style={[
                        styles.filterOptionItem,
                        newAreaName === a.name && styles.filterOptionItemActive,
                        isFull && { opacity: 0.7, backgroundColor: '#FEF2F2' },
                      ]}
                      onPress={() => {
                        if (isFull) {
                          Alert.alert(
                            'Area at Full Capacity',
                            `"${a.name}" already has ${currentCount}/${maxStores} active stores. Please increase the area limit in Location Management or choose another area.`
                          );
                          return;
                        }
                        handleSelectCreateArea(a);
                      }}
                    >
                      <View style={styles.filterOptionLeft}>
                        {isFull ? (
                          <Lock size={14} color="#DC2626" />
                        ) : currentCount > 0 ? (
                          <Store size={14} color="#D97706" />
                        ) : (
                          <CheckCircle2 size={14} color={COLORS.success} />
                        )}
                        <View style={{ flex: 1, marginLeft: 6 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Text style={[styles.filterOptionText, isFull && { color: '#991B1B' }]}>
                              {a.name}
                            </Text>
                            <Text style={{ fontSize: 10, fontWeight: '800', color: isFull ? '#DC2626' : currentCount > 0 ? '#D97706' : COLORS.success }}>
                              {isFull ? 'FULL' : `${availableSlots} slot${availableSlots > 1 ? 's' : ''}`}
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.filterOptionSubtext,
                              isFull && { color: '#DC2626' },
                            ]}
                          >
                            {isFull
                              ? `⚠️ Capacity full: ${currentCount}/${maxStores} stores assigned`
                              : currentCount > 0
                              ? `🟡 ${currentCount}/${maxStores} stores active · ${availableSlots} slot left`
                              : `🟢 0/${maxStores} stores · Ready for allocation`}
                          </Text>
                        </View>
                      </View>
                      {newAreaName === a.name && <Check size={16} color={COLORS.purple} />}
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL: EDIT DARK STORE ================= */}
      <Modal
        visible={!!editModalStore}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalStore(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalPanel}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Edit3 size={20} color={COLORS.purple} />
                <View>
                  <Text style={styles.modalTitle}>Edit Dark Store</Text>
                  <Text style={styles.modalSubtitle}>{editModalStore?.name}</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setEditModalStore(null)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            {editSuccessMsg ? (
              <View style={styles.successCredBox}>
                <CheckCircle2 size={36} color={COLORS.success} style={{ marginBottom: 12 }} />
                <Text style={styles.successTitle}>Changes Saved Successfully!</Text>
                <Text style={styles.successDesc}>{editSuccessMsg}</Text>
              </View>
            ) : (
              <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                {/* Section 1: Store Status & Shift Controls */}
                <Text style={styles.inputSectionTitle}>1. Store Status & Availability</Text>
                <View style={styles.statusToggleRow}>
                  <TouchableOpacity
                    style={[
                      styles.statusToggleBtn,
                      editIsActive ? styles.statusToggleBtnActive : styles.statusToggleBtnInactive,
                    ]}
                    onPress={() => setEditIsActive(!editIsActive)}
                  >
                    <CheckCircle2 size={16} color={editIsActive ? COLORS.success : COLORS.error} />
                    <Text
                      style={[
                        styles.statusToggleText,
                        editIsActive ? styles.statusToggleTextActive : styles.statusToggleTextInactive,
                      ]}
                    >
                      {editIsActive ? 'Store Active (Live)' : 'Store Inactive (Offline)'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.statusToggleBtn,
                      editIsOnShift ? styles.statusToggleBtnActive : styles.statusToggleBtnInactive,
                    ]}
                    onPress={() => setEditIsOnShift(!editIsOnShift)}
                  >
                    <Users size={16} color={editIsOnShift ? COLORS.success : COLORS.textMuted} />
                    <Text
                      style={[
                        styles.statusToggleText,
                        editIsOnShift ? styles.statusToggleTextActive : undefined,
                      ]}
                    >
                      {editIsOnShift ? 'Pickers On-Shift' : 'No Pickers (Off-Shift)'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Section 2: City & Area Assignment */}
                <Text style={styles.inputSectionTitle}>2. Location Assignment</Text>
                <Text style={styles.helperText}>
                  Operating Area and City identity for delivery dispatch.
                </Text>

                {/* City Picker in Edit Flow */}
                <Text style={styles.inputLabel}>City *</Text>
                <TouchableOpacity
                  style={styles.modalSelectorBtn}
                  onPress={() => setShowEditCityPicker(true)}
                >
                  <View style={styles.cascadeBtnContent}>
                    <Building2 size={16} color={COLORS.hotPink} />
                    <Text style={styles.modalSelectorText}>{editCityName || 'Ahmedabad'}</Text>
                  </View>
                  <ChevronDown size={16} color={COLORS.textMuted} />
                </TouchableOpacity>

                {/* Area Picker in Edit Flow */}
                <Text style={styles.inputLabel}>Operating Area *</Text>
                <TouchableOpacity
                  style={[
                    styles.modalSelectorBtn,
                    !editAreaName && styles.modalSelectorBtnPlaceholder,
                  ]}
                  onPress={() => setShowEditAreaPicker(true)}
                >
                  <View style={styles.cascadeBtnContent}>
                    <MapPin size={16} color={editAreaName ? COLORS.purple : COLORS.textMuted} />
                    <Text
                      style={[
                        styles.modalSelectorText,
                        !editAreaName && { color: COLORS.textMuted },
                      ]}
                    >
                      {editAreaName || 'Select an area...'}
                    </Text>
                  </View>
                  <ChevronDown size={16} color={COLORS.textMuted} />
                </TouchableOpacity>

                {/* Section 3: Identity & Login */}
                <Text style={[styles.inputSectionTitle, { marginTop: 14 }]}>3. Store Identity & Code</Text>

                <Text style={styles.inputLabel}>Store Name *</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Wom Up Sanand Dark Store"
                  value={editStoreName}
                  onChangeText={setEditStoreName}
                />

                <Text style={styles.inputLabel}>Store Code * (Prefix used in inventory and orders)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. SANAND_DS_01"
                  value={editStoreCode}
                  onChangeText={(v) => setEditStoreCode(v.toUpperCase())}
                  autoCapitalize="characters"
                />

                <Text style={styles.inputLabel}>Store Login ID (Used on Dark Store Tablet)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. sanand.store"
                  value={editLoginId}
                  onChangeText={setEditLoginId}
                  autoCapitalize="none"
                />

                {/* Section 4: Address, Coordinates & SLA */}
                <Text style={[styles.inputSectionTitle, { marginTop: 14 }]}>4. Physical Address & Coordinates</Text>

                <Text style={styles.inputLabel}>Physical Address *</Text>
                <TextInput
                  style={[styles.textInput, { height: 50 }]}
                  placeholder="Shop No, Building, Road, Area"
                  value={editAddress}
                  onChangeText={setEditAddress}
                  multiline
                />

                <View style={styles.formRow}>
                  <View style={styles.formCol}>
                    <Text style={styles.inputLabel}>Pincode *</Text>
                    <TextInput
                      style={styles.textInput}
                      value={editPincode}
                      onChangeText={setEditPincode}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={styles.formCol}>
                    <Text style={styles.inputLabel}>Service Radius (km)</Text>
                    <TextInput
                      style={styles.textInput}
                      value={editRadius}
                      onChangeText={setEditRadius}
                      keyboardType="numeric"
                    />
                  </View>
                </View>

                <View style={styles.formRow}>
                  <View style={styles.formCol}>
                    <Text style={styles.inputLabel}>Est. Delivery SLA (mins)</Text>
                    <TextInput
                      style={styles.textInput}
                      value={editDeliveryMins}
                      onChangeText={setEditDeliveryMins}
                      keyboardType="numeric"
                    />
                  </View>
                </View>

                {/* GPS Coordinates */}
                <View style={{ backgroundColor: '#EEF2FF', borderWidth: 1, borderColor: '#C7D2FE', borderRadius: 8, padding: 10, marginTop: 10, marginBottom: 8 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: '#3730A3', marginBottom: 2 }}>
                    📍 Store GPS Coordinates
                  </Text>
                  <Text style={{ fontSize: 10, color: '#4338CA', lineHeight: 14 }}>
                    Coordinates are used to calculate the nearest dark store for customer delivery routing.
                  </Text>
                </View>

                <View style={styles.formRow}>
                  <View style={styles.formCol}>
                    <Text style={styles.inputLabel}>Store Latitude</Text>
                    <TextInput
                      style={styles.textInput}
                      value={editLatitude}
                      onChangeText={setEditLatitude}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={styles.formCol}>
                    <Text style={styles.inputLabel}>Store Longitude</Text>
                    <TextInput
                      style={styles.textInput}
                      value={editLongitude}
                      onChangeText={setEditLongitude}
                      keyboardType="numeric"
                    />
                  </View>
                </View>

                {/* Action Buttons */}
                <View style={{ marginTop: 16, marginBottom: 12 }}>
                  <TouchableOpacity
                    style={styles.submitCreateBtn}
                    onPress={handleSaveEditStore}
                    disabled={editSubmitting}
                  >
                    <LinearGradient colors={GRADIENTS.primary} style={styles.submitGradient}>
                      {editSubmitting ? (
                        <ActivityIndicator size="small" color={COLORS.white} />
                      ) : (
                        <>
                          <CheckCircle2 size={16} color={COLORS.white} style={{ marginRight: 6 }} />
                          <Text style={styles.submitBtnText}>Save Store Changes</Text>
                        </>
                      )}
                    </LinearGradient>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.doneBtn, { marginTop: 8 }]}
                    onPress={() => setEditModalStore(null)}
                    disabled={editSubmitting}
                  >
                    <Text style={styles.doneBtnText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Picker Modal for City in Edit Flow */}
      <Modal
        visible={showEditCityPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEditCityPicker(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalPanel, { maxHeight: 380 }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Building2 size={18} color={COLORS.hotPink} />
                <Text style={styles.modalTitle}>Choose City</Text>
              </View>
              <TouchableOpacity onPress={() => setShowEditCityPicker(false)}>
                <X size={18} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              {activeCities.map((c) => (
                <TouchableOpacity
                  key={c.id || c._id || c.name}
                  style={[
                    styles.filterOptionItem,
                    editCityName === c.name && styles.filterOptionItemActive,
                  ]}
                  onPress={() => handleSelectEditCity(c)}
                >
                  <View style={styles.filterOptionLeft}>
                    <Text style={styles.cityOptionEmoji}>🏙️</Text>
                    <Text style={styles.filterOptionText}>{c.name}</Text>
                  </View>
                  {editCityName === c.name && <Check size={16} color={COLORS.hotPink} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Picker Modal for Area in Edit Flow */}
      <Modal
        visible={showEditAreaPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEditAreaPicker(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalPanel, { maxHeight: 460 }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <MapPin size={18} color={COLORS.purple} />
                <View>
                  <Text style={styles.modalTitle}>Choose Area for Store</Text>
                  <Text style={styles.modalSubtitle}>Select Operating Area</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setShowEditAreaPicker(false)}>
                <X size={18} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              {zones
                .filter((z) => {
                  if (!editCityName) return true;
                  if (z.cityName && z.cityName.toLowerCase() === editCityName.toLowerCase()) return true;
                  if (z.city && z.city.toLowerCase() === editCityName.toLowerCase()) return true;
                  if (z.cityId && editCityId && String(z.cityId) === String(editCityId)) return true;
                  return false;
                })
                .map((a) => {
                  const areaIdStr = a.id || a._id || '';
                  const isSelected = editAreaName === a.name || editAreaId === areaIdStr;
                  return (
                    <TouchableOpacity
                      key={areaIdStr || a.name}
                      style={[
                        styles.filterOptionItem,
                        isSelected && styles.filterOptionItemActive,
                      ]}
                      onPress={() => handleSelectEditArea(a)}
                    >
                      <View style={styles.filterOptionLeft}>
                        <MapPin size={14} color={COLORS.purple} />
                        <View style={{ flex: 1, marginLeft: 6 }}>
                          <Text style={styles.filterOptionText}>{a.name}</Text>
                          {a.pincodes && a.pincodes.length > 0 && (
                            <Text style={styles.filterOptionSubtext}>
                              PIN: {a.pincodes.join(', ')}
                            </Text>
                          )}
                        </View>
                      </View>
                      {isSelected && <Check size={16} color={COLORS.purple} />}
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL: RESET STORE PASSWORD ================= */}
      <Modal
        visible={!!resetModalStore}
        transparent
        animationType="fade"
        onRequestClose={() => setResetModalStore(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalPanel, { maxHeight: 420 }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <KeyRound size={20} color={COLORS.purple} />
                <Text style={styles.modalTitle}>Reset Store Password</Text>
              </View>
              <TouchableOpacity onPress={() => setResetModalStore(null)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Text style={styles.resetStoreName}>{resetModalStore?.name}</Text>
              <Text style={styles.resetStoreCode}>
                Store ID: <Text style={{ color: COLORS.purple, fontWeight: '700' }}>{resetModalStore?.loginId}</Text>
              </Text>

              {resetSuccessMessage ? (
                <View style={styles.successResetBox}>
                  <CheckCircle2 size={24} color={COLORS.success} style={{ marginRight: 8 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.successResetTitle}>{resetSuccessMessage}</Text>
                    <Text style={styles.successResetPwd}>New Password: {resetPasswordValue}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.copySmallBtn}
                    onPress={() => copyToClipboard(resetPasswordValue, 'New Password')}
                  >
                    <Copy size={14} color={COLORS.white} />
                  </TouchableOpacity>
                </View>
              ) : (
                <>
                  <View style={styles.labelWithAction}>
                    <Text style={styles.inputLabel}>New Password *</Text>
                    <TouchableOpacity
                      onPress={() => setResetPasswordValue(generateRandomPassword())}
                    >
                      <Text style={styles.generateText}>Generate Random</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.passwordInputRow}>
                    <TextInput
                      style={[styles.textInput, { flex: 1, marginBottom: 0 }]}
                      value={resetPasswordValue}
                      onChangeText={setResetPasswordValue}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                    />
                    <TouchableOpacity
                      style={styles.eyeBtn}
                      onPress={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? (
                        <EyeOff size={18} color={COLORS.textMuted} />
                      ) : (
                        <Eye size={18} color={COLORS.textMuted} />
                      )}
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    style={[styles.submitCreateBtn, { marginTop: SPACING.md }]}
                    onPress={handleResetPassword}
                    disabled={resetSubmitting}
                  >
                    <LinearGradient colors={GRADIENTS.cardBadge} style={styles.submitGradient}>
                      {resetSubmitting ? (
                        <ActivityIndicator size="small" color={COLORS.white} />
                      ) : (
                        <Text style={styles.submitBtnText}>Update Store Password</Text>
                      )}
                    </LinearGradient>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL: DELETE CONFIRMATION ================= */}
      <Modal
        visible={!!deleteConfirmStore}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteConfirmStore(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalPanel, { maxHeight: 320 }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Trash2 size={20} color={COLORS.error} />
                <Text style={[styles.modalTitle, { color: COLORS.error }]}>Delete Dark Store</Text>
              </View>
              <TouchableOpacity onPress={() => setDeleteConfirmStore(null)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Text style={styles.deleteConfirmText}>
                Are you sure you want to permanently delete:
              </Text>
              <Text style={styles.deleteTargetStore}>{deleteConfirmStore?.name}</Text>
              <Text style={styles.deleteWarning}>
                This action is irreversible. Stores with active in-flight orders cannot be deleted.
              </Text>

              <View style={styles.deleteActionRow}>
                <TouchableOpacity
                  style={styles.cancelDeleteBtn}
                  onPress={() => setDeleteConfirmStore(null)}
                >
                  <Text style={styles.cancelDeleteText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.confirmDeleteBtn}
                  onPress={handleDeleteStore}
                  disabled={deleteSubmitting}
                >
                  {deleteSubmitting ? (
                    <ActivityIndicator size="small" color={COLORS.white} />
                  ) : (
                    <Text style={styles.confirmDeleteText}>Delete Hub</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      <CreateDarkStoreModal
        visible={showFiveStepModal}
        editingStore={fiveStepEditingStore}
        onClose={() => {
          setShowFiveStepModal(false);
          setFiveStepEditingStore(null);
        }}
        onSaved={() => {
          loadStores();
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.cardBackground,
  },
  topHeader: {
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 14,
    borderBottomLeftRadius: RADIUS.card,
    borderBottomRightRadius: RADIUS.card,
  },
  topHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  titleIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 6,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  titleTextWrapper: {
    flex: 1,
  },
  screenTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.white,
    letterSpacing: -0.3,
  },
  headerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  refreshBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rotating: {
    transform: [{ rotate: '45deg' }],
  },
  createStoreBtn: {
    borderRadius: RADIUS.input,
    overflow: 'hidden',
    flexShrink: 0,
    height: 42,
    justifyContent: 'center',
  },
  createBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 42,
    gap: 4,
  },
  createBtnText: {
    color: COLORS.white,
    fontWeight: '800',
    fontSize: 11,
    letterSpacing: 0.5,
  },
  subtitleRow: {
    marginBottom: 10,
  },
  subtitleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  subtitleBadgeText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#E2E8F0',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  kpiCard: {
    width: '48.5%',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  kpiCardPink: {
    borderColor: 'rgba(255, 0, 122, 0.25)',
  },
  kpiCardPurple: {
    borderColor: 'rgba(147, 51, 234, 0.25)',
  },
  kpiCardBlue: {
    borderColor: 'rgba(59, 130, 246, 0.25)',
  },
  kpiValue: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.white,
  },
  kpiLabel: {
    fontSize: 10,
    color: COLORS.secondaryText,
    marginTop: 2,
    textAlign: 'center',
  },
  filterSection: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.cardBackground,
  },
  searchRowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.input,
    paddingHorizontal: 12,
    height: 42,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  cascadeFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  cascadeDropdownCol: {
    flex: 1,
  },
  cascadeFilterLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  cascadeDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  cascadeDropdownBtnActive: {
    borderColor: COLORS.purple,
    backgroundColor: '#F8F6FF',
  },
  cascadeBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    marginRight: 4,
  },
  cascadeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  cascadeBtnTextActive: {
    color: COLORS.purple,
    fontWeight: '700',
  },
  clearFiltersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
    alignSelf: 'flex-end',
  },
  clearFiltersText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.error,
  },
  filterChipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  filterChipText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: COLORS.white,
  },
  chipBadge: {
    position: 'absolute',
    top: -4,
    right: 2,
    backgroundColor: '#EF4444',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    zIndex: 10,
    elevation: 3,
  },
  chipBadgeText: {
    color: '#FFFFFF',
    fontSize: 8.5,
    fontWeight: '800',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: COLORS.textMuted,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: SPACING.md,
  },
  emptyActionBtn: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
  },
  emptyActionText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 13,
  },
  mainScroll: {
    flex: 1,
  },
  mainScrollContent: {
    paddingBottom: 120,
  },
  listScroll: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: 6,
    gap: 16,
  },
  citySectionGroup: {
    marginBottom: 8,
  },
  citySectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.hotPink,
    borderWidth: 1,
    borderColor: '#ECEAF3',
    marginBottom: 10,
  },
  citySectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  citySectionEmoji: {
    fontSize: 18,
  },
  citySectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: 0.5,
  },
  cityStoreCountBadge: {
    backgroundColor: '#F3F0FA',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  cityStoreCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.purple,
  },
  cityHubStatusTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E6F9F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  cityHubStatusText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.success,
  },
  cityStoresList: {
    gap: 12,
  },
  storeCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.card,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  storeIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#F3E8FF',
    borderWidth: 1,
    borderColor: '#E9D5FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 2,
    flexShrink: 0,
  },
  storeMainInfo: {
    flex: 1,
  },
  storeTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 6,
    flexWrap: 'wrap',
    gap: 8,
  },
  storeNameContainer: {
    flex: 1,
    minWidth: '55%',
    marginRight: 6,
  },
  storeName: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
    lineHeight: 23,
    flexWrap: 'wrap',
  },
  activeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E6F9F0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    gap: 4,
    flexShrink: 0,
    alignSelf: 'flex-start',
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.success,
  },
  activeTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.success,
  },
  statusOnlineTag: {
    backgroundColor: '#E6F9F0',
    borderWidth: 1,
    borderColor: '#B7F0D0',
  },
  statusWarningTag: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  statusInactiveTag: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  storeMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 3,
    flexWrap: 'wrap',
    gap: 8,
  },
  pickerLiveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E6F9F0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  pickerLiveIndicatorWarning: {
    backgroundColor: '#FEF3C7',
  },
  pickerLiveText: {
    fontSize: 11,
    fontWeight: '700',
  },
  unattendedWarningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: RADIUS.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginTop: 6,
  },
  unattendedWarningText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#B45309',
    flex: 1,
  },
  storeCode: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 0.5,
  },
  cardAreaLockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8F6FF',
    borderWidth: 1,
    borderColor: '#E9E4F5',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 10,
  },
  cardAreaLockLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  cardAreaLockLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.purple,
    letterSpacing: 0.5,
  },
  cardAreaLockValue: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  cardCityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFEBF3',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  cardCityBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.hotPink,
  },
  credentialsBox: {
    backgroundColor: '#F7F6FD',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E7E4F9',
    marginBottom: 12,
    gap: 8,
  },
  credLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  credLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.purple,
    letterSpacing: 0.5,
  },
  credValue: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    fontFamily: 'monospace',
    marginTop: 1,
  },
  credActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: '100%',
  },
  copyBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
  },
  copyBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  resetBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.purple,
    gap: 4,
  },
  resetBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.purple,
  },
  cardMetricsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  cardMetricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  cardMetricText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  cardMetricBold: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F0EFF6',
    paddingTop: 8,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  addressText: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lastLoginText: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  deleteBtn: {
    padding: 5,
    borderRadius: 6,
  },
  storeApprovalBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: RADIUS.card,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    flexWrap: 'wrap',
    gap: 8,
  },
  storeApprovalLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 200,
  },
  storeApprovalTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
  },
  storeApprovalSub: {
    fontSize: 11,
    color: '#B45309',
    marginTop: 1,
  },
  storeApprovalBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rejectStoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  rejectStoreBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.error,
  },
  approveStoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.success,
  },
  approveStoreBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 6, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.md,
  },
  modalPanel: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '90%',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.card,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  modalSubtitle: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  modalBody: {
    padding: SPACING.md,
  },
  filterOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 6,
    backgroundColor: '#FAFAFD',
    borderWidth: 1,
    borderColor: '#ECEAF3',
  },
  filterOptionItemActive: {
    backgroundColor: '#F3F0FA',
    borderColor: COLORS.purple,
  },
  filterOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  cityOptionEmoji: {
    fontSize: 16,
  },
  filterOptionText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  filterOptionTextActive: {
    color: COLORS.purple,
  },
  filterOptionSubtext: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  inputSectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.purple,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 8,
    marginBottom: 6,
  },
  helperText: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginBottom: 8,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
    marginTop: 6,
  },
  modalSelectorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.input,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  modalSelectorBtnPlaceholder: {
    borderColor: '#D4CEE8',
    backgroundColor: '#FAF9FE',
  },
  modalSelectorText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  labelWithAction: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  generateText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.hotPink,
  },
  textInput: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.input,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  passwordInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  eyeBtn: {
    position: 'absolute',
    right: 12,
    height: '100%',
    justifyContent: 'center',
  },
  formRow: {
    flexDirection: 'row',
    gap: 10,
  },
  formCol: {
    flex: 1,
  },
  submitCreateBtn: {
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
    marginTop: SPACING.md,
    marginBottom: SPACING.lg,
  },
  submitGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  submitBtnText: {
    color: COLORS.white,
    fontWeight: '800',
    fontSize: 14,
  },
  successCredBox: {
    alignItems: 'center',
    padding: SPACING.xl,
  },
  successTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
    textAlign: 'center',
  },
  successDesc: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginBottom: SPACING.md,
  },
  credDisplayBox: {
    width: '100%',
    backgroundColor: '#F7F6FD',
    borderRadius: 12,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: '#E7E4F9',
    gap: 8,
    marginBottom: SPACING.md,
  },
  credDisplayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  credDisplayLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  credDisplayValue: {
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  copyAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 8,
    width: '100%',
    justifyContent: 'center',
    marginBottom: 10,
  },
  copyAllBtnText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 13,
  },
  doneBtn: {
    paddingVertical: 8,
  },
  doneBtnText: {
    color: COLORS.textMuted,
    fontWeight: '600',
    fontSize: 13,
  },
  resetStoreName: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  resetStoreCode: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginBottom: SPACING.md,
  },
  successResetBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E6F9F0',
    padding: 12,
    borderRadius: 10,
    marginTop: 8,
  },
  successResetTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.success,
  },
  successResetPwd: {
    fontSize: 12,
    color: COLORS.textPrimary,
    fontFamily: 'monospace',
    marginTop: 2,
  },
  copySmallBtn: {
    backgroundColor: COLORS.success,
    padding: 6,
    borderRadius: 6,
  },
  deleteConfirmText: {
    fontSize: 14,
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  deleteTargetStore: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.error,
    marginBottom: 10,
  },
  deleteWarning: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginBottom: SPACING.lg,
  },
  deleteActionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  cancelDeleteBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.cardBackground,
  },
  cancelDeleteText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  confirmDeleteBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.error,
  },
  confirmDeleteText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.white,
  },
  /* Full View Styles */
  fullViewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.input,
    paddingHorizontal: 9,
    height: 42,
    flexShrink: 0,
    justifyContent: 'center',
  },
  fullViewBtnActive: {
    backgroundColor: '#F5F3FF',
    borderColor: COLORS.purple,
  },
  fullViewBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.navy,
  },
  fullViewBtnTextActive: {
    color: COLORS.purple,
  },
  fullViewHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F3F0FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  fullViewBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E9D5FF',
  },
  fullViewBackText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.purple,
  },
  fullViewCountBadge: {
    backgroundColor: COLORS.purple,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  fullViewCountText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.white,
    letterSpacing: 0.3,
  },
  fullViewStoresList: {
    gap: 14,
    paddingBottom: 24,
  },
  fullViewCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    gap: 12,
  },
  fullViewCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  fullViewStoreName: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy,
    flexShrink: 1,
  },
  fullViewIdRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  fullViewIdBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  fullViewIdText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontWeight: '600',
  },
  fullViewCodeBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  fullViewCodeText: {
    fontSize: 11,
    color: '#4F46E5',
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  fullViewInfoSection: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  fullViewInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fullViewInfoLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    minWidth: 95,
  },
  fullViewInfoValue: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
    flex: 1,
  },
  fullViewCredBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FAF5FF',
    borderWidth: 1,
    borderColor: '#E9D5FF',
    borderRadius: 10,
    padding: 12,
    gap: 8,
    flexWrap: 'wrap',
  },
  fullViewCredTextCol: {
    flex: 1,
    minWidth: 140,
  },
  fullViewCredLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.purple,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  fullViewCredValue: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  fullViewCredActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fullViewMetricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  fullViewMetricCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fullViewMetricVal: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy,
  },
  fullViewMetricLbl: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  fullViewFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  fullViewDeleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#FEE2E2',
  },
  fullViewDeleteText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.error,
  },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.purple,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 4,
  },
  editBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  footerEditBtn: {
    padding: 5,
    borderRadius: 6,
    backgroundColor: '#F3E8FF',
  },
  statusToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
    marginBottom: 12,
  },
  statusToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    gap: 6,
  },
  statusToggleBtnActive: {
    borderColor: COLORS.success,
    backgroundColor: '#ECFDF5',
  },
  statusToggleBtnInactive: {
    borderColor: COLORS.error,
    backgroundColor: '#FEF2F2',
  },
  statusToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  statusToggleTextActive: {
    color: COLORS.success,
    fontWeight: '700',
  },
  statusToggleTextInactive: {
    color: COLORS.error,
    fontWeight: '700',
  },
});
