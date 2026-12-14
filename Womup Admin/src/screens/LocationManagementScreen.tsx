import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  MapPin,
  Building2,
  Store,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Trash2,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Zap,
  Clock,
  Layers,
  X,
  ArrowRight,
  Check,
  Lock,
} from 'lucide-react-native';
import { COLORS, GRADIENTS, RADIUS, SPACING } from '../theme';
import { useAdminState } from '../context/AdminStateContext';
import { CityItem, Zone } from '../types/admin';
import { ApiService } from '../services/api';
import { PaginationBar } from '../components/common/PaginationBar';

const LOC_PAGE_SIZE = 20;

export const LocationManagementScreen: React.FC = () => {
  const [cityPage, setCityPage] = useState(1);
  const [areaPage, setAreaPage] = useState(1);
  const [pincodePage, setPincodePage] = useState(1);
  const {
    cities,
    selectedCity,
    setSelectedCity,
    zones,
    darkStores,
    addCity,
    updateCity,
    deleteCity,
    deleteAreaSafe,
    refreshFromDb,
    setActiveTab,
    locationSubTab,
    setLocationSubTab,
  } = useAdminState();

  // Active Main Tab: 'Cities' | 'Areas' | 'Pincodes'
  const activeSubTab = locationSubTab || 'Cities';
  const setActiveSubTab = setLocationSubTab;

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCityFilter, setSelectedCityFilter] = useState<string>('All');
  const [storeStatusFilter, setStoreStatusFilter] = useState<'All' | 'Assigned' | 'Available'>('All');
  const [pincodeStatusFilter, setPincodeStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');
  const [togglingAreaId, setTogglingAreaId] = useState<string | null>(null);
  const [dbPincodes, setDbPincodes] = useState<any[]>([]);
  const [loadingPincodes, setLoadingPincodes] = useState(false);
  const [togglingPincodeKey, setTogglingPincodeKey] = useState<string | null>(null);
  const [pincodeToast, setPincodeToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);

  const handlePullToRefresh = async () => {
    setIsPullRefreshing(true);
    try {
      await refreshFromDb();
      await fetchDbPincodes();
    } catch (e) {
      console.warn('Pull to refresh failed:', e);
    } finally {
      setIsPullRefreshing(false);
    }
  };

  const fetchDbPincodes = async () => {
    try {
      setLoadingPincodes(true);
      const res = await ApiService.getPincodes();
      if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
        setDbPincodes(res.data);
      }
    } catch (err) {
      console.error('Error loading pincodes:', err);
    } finally {
      setLoadingPincodes(false);
    }
  };

  useEffect(() => {
    fetchDbPincodes();
  }, []);

  // City Modal State
  const [showCityModal, setShowCityModal] = useState(false);
  const [editingCity, setEditingCity] = useState<CityItem | null>(null);
  const [cityName, setCityName] = useState('');
  const [cityCode, setCityCode] = useState('');
  const [cityState, setCityState] = useState('Gujarat');
  const [cityStatus, setCityStatus] = useState<'Active' | 'Inactive'>('Active');
  const [citySubmitting, setCitySubmitting] = useState(false);

  // Area Modal State
  const [showAreaModal, setShowAreaModal] = useState(false);
  const [editingArea, setEditingArea] = useState<Zone | null>(null);
  const [areaName, setAreaName] = useState('');
  const [areaCode, setAreaCode] = useState('');
  const [areaCityId, setAreaCityId] = useState('');
  const [areaSla, setAreaSla] = useState('9');
  const [areaRadius, setAreaRadius] = useState('3.5');
  const [areaLat, setAreaLat] = useState('23.0225');
  const [areaLng, setAreaLng] = useState('72.5714');
  const [areaPincodes, setAreaPincodes] = useState('380015');
  const [areaMaxStores, setAreaMaxStores] = useState('1');
  const [areaRoutingStrategy, setAreaRoutingStrategy] = useState('NEAREST');
  const [areaSubmitting, setAreaSubmitting] = useState(false);

  // Store Modal State
  const [showStoreModal, setShowStoreModal] = useState(false);
  const [editingStore, setEditingStore] = useState<any>(null);
  const [storeName, setStoreName] = useState('');
  const [storeCode, setStoreCode] = useState('');
  const [storeLoginId, setStoreLoginId] = useState('');
  const [storeLat, setStoreLat] = useState('23.0225');
  const [storeLng, setStoreLng] = useState('72.5714');
  const [storeRadius, setStoreRadius] = useState('3.5');
  const [storeSla, setStoreSla] = useState('9');
  const [storeIsActive, setStoreIsActive] = useState(true);
  const [storeSubmitting, setStoreSubmitting] = useState(false);

  // Pincode CRUD Modal State
  const [showPincodeModal, setShowPincodeModal] = useState(false);
  const [editingPincode, setEditingPincode] = useState<any | null>(null);
  const [modalPincode, setModalPincode] = useState('');
  const [modalCityId, setModalCityId] = useState('');
  const [modalAreaId, setModalAreaId] = useState('');
  const [modalStoreId, setModalStoreId] = useState('');
  const [modalIsActive, setModalIsActive] = useState(true);
  const [pincodeSubmitting, setPincodeSubmitting] = useState(false);

  // Delete Confirmation Modal State
  const [showDeletePincodeModal, setShowDeletePincodeModal] = useState(false);
  const [pincodeToDelete, setPincodeToDelete] = useState<any | null>(null);
  const [pincodeDeleting, setPincodeDeleting] = useState(false);

  // Calculate Metrics (Multi-Store Capacity Aware)
  const totalCities = cities.length;
  const activeCitiesCount = cities.filter((c) => c.status === 'Active' || !c.status).length;
  const totalAreas = zones.length;
  const totalStoreCapacity = zones.reduce((sum, z) => sum + (Number(z.maxStores) || 1), 0);
  const totalActiveStores = zones.reduce((sum, z) => sum + (z.assignedStores?.length || (z.hasActiveStore ? 1 : 0)), 0);
  const totalAvailableSlots = Math.max(0, totalStoreCapacity - totalActiveStores);
  const assignedAreasCount = zones.filter((z) => {
    if (z.hasActiveStore || (z.assignedStores && z.assignedStores.length > 0)) return true;
    const zIdStr = z.id || z._id;
    return darkStores.some((s) => {
      if (s.areaId && zIdStr && String(s.areaId) === String(zIdStr)) return true;
      if (s.areaName && z.name && s.areaName.toLowerCase() === z.name.toLowerCase()) return true;
      return false;
    });
  }).length;
  const availableAreasCount = Math.max(0, totalAreas - assignedAreasCount);

  // Filtered Cities
  const filteredCities = useMemo(() => {
    return cities.filter((c) => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.state || '').toLowerCase().includes(q)
      );
    });
  }, [cities, searchQuery]);

  // Filtered Areas
  const filteredAreas = useMemo(() => {
    return zones.filter((z) => {
      const zIdStr = z.id || z._id;
      const isAssigned =
        z.hasActiveStore ||
        darkStores.some((s) => {
          if (s.areaId && zIdStr && String(s.areaId) === String(zIdStr)) return true;
          if (s.areaName && z.name && s.areaName.toLowerCase() === z.name.toLowerCase()) return true;
          return false;
        });

      // 1. City filter
      if (selectedCityFilter !== 'All') {
        const matchesCityId = z.cityId && String(z.cityId) === String(selectedCityFilter);
        const matchesCityName =
          (z.cityName || z.city || '').toLowerCase() === selectedCityFilter.toLowerCase();
        if (!matchesCityId && !matchesCityName) return false;
      }

      // 2. Store assignment filter
      if (storeStatusFilter === 'Assigned' && !isAssigned) return false;
      if (storeStatusFilter === 'Available' && isAssigned) return false;

      // 3. Search query
      const q = searchQuery.toLowerCase().trim();
      if (q) {
        const nameMatch = z.name.toLowerCase().includes(q);
        const codeMatch = (z.code || '').toLowerCase().includes(q);
        const storeMatch = (z.assignedStore?.name || z.darkStore || '').toLowerCase().includes(q);
        const pincodeMatch = (z.pincodes || []).some((p) => p.includes(q));
        if (!nameMatch && !codeMatch && !storeMatch && !pincodeMatch) return false;
      }

      return true;
    });
  }, [zones, selectedCityFilter, storeStatusFilter, searchQuery, darkStores]);

  // Complete GeoJSON Database Pincodes List
  const geojsonPincodes = useMemo(() => {
    if (dbPincodes && dbPincodes.length > 0) {
      return dbPincodes;
    }

    const list: Array<{
      id: string;
      pincode: string;
      areaId: string;
      areaName: string;
      areaCode?: string;
      cityName: string;
      cityId?: string;
      isActive: boolean;
      polygonCoordsCount: number;
      assignedStoreName: string;
      hasActiveStore?: boolean;
      slaMinutes: number;
      centerLat?: number;
      centerLng?: number;
      allPins: string[];
    }> = [];

    zones.forEach((z) => {
      const city = cities.find((c) => c.id === z.cityId || (c as any)._id === z.cityId);
      const cityName = z.cityName || city?.name || (z as any).city || 'Ahmedabad';
      const store = darkStores.find((s: any) => s.areaId === z.id || s.id === (z as any).hubStoreId);
      const storeName = store?.name || (z.hasActiveStore ? 'Assigned Dark Store' : 'No Store Assigned');
      const polygonCoords = z.polygon?.coordinates?.[0]?.length || (z as any).geometry?.coordinates?.[0]?.length || 0;
      const pins = Array.isArray(z.pincodes) && z.pincodes.length > 0
        ? z.pincodes
        : ((z as any).pincode ? [(z as any).pincode] : []);

      pins.forEach((pin) => {
        list.push({
          id: `${pin}_${z.id || (z as any)._id}`,
          pincode: pin,
          areaId: z.id || (z as any)._id,
          areaName: z.name,
          areaCode: z.code,
          cityName,
          cityId: z.cityId || undefined,
          isActive: z.isActive !== false,
          polygonCoordsCount: polygonCoords,
          assignedStoreName: storeName,
          hasActiveStore: !!store,
          slaMinutes: Number(z.slaMinutes) || 9,
          centerLat: z.centerLat,
          centerLng: z.centerLng,
          allPins: pins,
        });
      });
    });

    return list;
  }, [dbPincodes, zones, cities, darkStores]);

  // Filtered GeoJSON Pincodes
  const filteredPincodes = useMemo(() => {
    return geojsonPincodes.filter((item) => {
      if (pincodeStatusFilter === 'Active' && !item.isActive) return false;
      if (pincodeStatusFilter === 'Inactive' && item.isActive) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const pinMatch = item.pincode.toLowerCase().includes(q);
        const areaMatch = item.areaName.toLowerCase().includes(q);
        const cityMatch = item.cityName.toLowerCase().includes(q);
        const codeMatch = (item.areaCode || '').toLowerCase().includes(q);
        if (!pinMatch && !areaMatch && !cityMatch && !codeMatch) return false;
      }
      return true;
    });
  }, [geojsonPincodes, pincodeStatusFilter, searchQuery]);

  // Toggle Pincode Status by Admin (Active vs Inactive)
  const handleTogglePincodeStatus = async (item: any, setActive: boolean) => {
    if (item.isActive === setActive) return;
    const pinKey = `${item.pincode}_${item.areaId || item.id}`;
    setTogglingPincodeKey(pinKey);
    setTogglingAreaId(item.areaId || item.id);

    // 1. Optimistic state update in local state for 0ms delay (match strictly by pincode)
    setDbPincodes((prev) => {
      if (!prev || prev.length === 0) {
        return geojsonPincodes.map((p) =>
          p.pincode === item.pincode ? { ...p, isActive: setActive, isDeliveryAllowed: setActive } : p
        );
      }
      return prev.map((p) => {
        if (item.pincode ? p.pincode === item.pincode : (item.areaId && p.areaId === item.areaId)) {
          return { ...p, isActive: setActive, isDeliveryAllowed: setActive };
        }
        return p;
      });
    });

    try {
      const res = await ApiService.togglePincodeStatus(
        item.id || item._id,
        item.pincode,
        setActive,
        item.areaId
      );

      if (res && res.success !== false) {
        const msg = `Pincode ${item.pincode} (${item.areaName}) is now ${setActive ? 'ACTIVE (Serviceable)' : 'INACTIVE (Unserviceable)'}.`;
        setPincodeToast({ message: msg, type: 'success' });
        setTimeout(() => setPincodeToast(null), 4500);

        // Background sync
        refreshFromDb();
        fetchDbPincodes();
      } else {
        // Rollback on failure
        setDbPincodes((prev) =>
          prev.map((p) => {
            if (item.pincode ? p.pincode === item.pincode : (item.areaId && p.areaId === item.areaId)) {
              return { ...p, isActive: !setActive, isDeliveryAllowed: !setActive };
            }
            return p;
          })
        );
        const errMsg = res?.error || res?.message || 'Failed to update serviceability.';
        setPincodeToast({ message: errMsg, type: 'error' });
        setTimeout(() => setPincodeToast(null), 4500);
      }
    } catch (err: any) {
      // Rollback on failure
      setDbPincodes((prev) =>
        prev.map((p) => {
          if (p.pincode === item.pincode || (item.areaId && p.areaId === item.areaId)) {
            return { ...p, isActive: !setActive, isDeliveryAllowed: !setActive };
          }
          return p;
        })
      );
      setPincodeToast({ message: err?.message || 'Network error updating pincode.', type: 'error' });
      setTimeout(() => setPincodeToast(null), 4500);
    } finally {
      setTogglingPincodeKey(null);
      setTogglingAreaId(null);
    }
  };

  // Handle Open Create City
  const handleOpenCreateCity = () => {
    setEditingCity(null);
    setCityName('');
    setCityCode('');
    setCityState('Gujarat');
    setCityStatus('Active');
    setShowCityModal(true);
  };

  // Handle Open Edit City
  const handleOpenEditCity = (city: CityItem) => {
    setEditingCity(city);
    setCityName(city.name);
    setCityCode(city.code);
    setCityState(city.state || 'Gujarat');
    setCityStatus(city.status);
    setShowCityModal(true);
  };

  // Submit City Form
  const handleSubmitCity = async () => {
    if (!cityName.trim()) {
      Alert.alert('Required', 'Please enter city name');
      return;
    }
    const cleanCode = cityCode.trim().toUpperCase() || cityName.trim().substring(0, 3).toUpperCase();

    setCitySubmitting(true);
    try {
      if (editingCity) {
        const cIdStr = String(editingCity.id || (editingCity as any)._id || '');
        const res = await updateCity(cIdStr, {
          name: cityName.trim(),
          code: cleanCode,
          state: cityState.trim(),
          status: cityStatus,
        });
        if (res.success) {
          setShowCityModal(false);
          if (Platform.OS !== 'web') {
            Alert.alert('Success', `City "${cityName}" updated successfully`);
          }
        } else {
          Alert.alert('Error', res.error || 'Failed to update city');
        }
      } else {
        const res = await addCity({
          name: cityName.trim(),
          code: cleanCode,
          state: cityState.trim(),
          status: cityStatus,
        });
        if (res.success) {
          setShowCityModal(false);
          if (Platform.OS !== 'web') {
            Alert.alert('Success', `City "${cityName}" created successfully`);
          }
        } else {
          Alert.alert('Error', res.error || 'Failed to add city');
        }
      }
    } finally {
      setCitySubmitting(false);
    }
  };

  // Handle Delete City
  const handleDeleteCity = (city: CityItem) => {
    const cityIdStr = String(city.id || (city as any)._id || '');
    if (Platform.OS === 'web') {
      if (window.confirm(`Are you sure you want to delete "${city.name}"? This will check that no areas are assigned to this city.`)) {
        deleteCity(cityIdStr).then((res) => {
          if (!res.success) {
            window.alert(res.error || 'Failed to delete city');
          }
        });
      }
      return;
    }

    Alert.alert(
      'Delete City',
      `Are you sure you want to delete ${city.name}? This will check that no areas are assigned to this city.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const res = await deleteCity(cityIdStr);
            if (!res.success) {
              Alert.alert('Cannot Delete', res.error || 'Failed to delete city');
            } else {
              Alert.alert('Deleted', `City ${city.name} deleted successfully`);
            }
          },
        },
      ]
    );
  };

  // Handle Open Create Area
  const handleOpenCreateArea = () => {
    setEditingArea(null);
    setAreaName('');
    setAreaCode('');
    const defaultCity = cities.find((c) => c.id === selectedCityFilter || c._id === selectedCityFilter) || cities[0];
    const defaultCityId = defaultCity ? (defaultCity.id || defaultCity._id || '') : '';
    setAreaCityId(defaultCityId);
    setAreaSla('9');
    setAreaRadius('3.5');
    setAreaLat('23.0225');
    setAreaLng('72.5714');
    setAreaPincodes('380015');
    setAreaMaxStores('1');
    setAreaRoutingStrategy('NEAREST');
    setShowAreaModal(true);
  };

  // Handle Open Edit Area
  const handleOpenEditArea = (area: Zone) => {
    setEditingArea(area);
    setAreaName(area.name);
    setAreaCode(area.code || '');
    setAreaCityId(area.cityId || cities[0]?.id || '');
    setAreaSla(String(area.defaultDeliveryMinutes || 9));
    setAreaRadius(String(area.radiusKm || 3.5));
    setAreaLat(String(area.centerLat || 23.0225));
    setAreaLng(String(area.centerLng || 72.5714));
    setAreaPincodes((area.pincodes || ['380015']).join(', '));
    setAreaMaxStores(String(area.maxStores || 1));
    setAreaRoutingStrategy(area.storeRoutingStrategy || 'NEAREST');
    setShowAreaModal(true);
  };

  // Submit Area Form
  const handleSubmitArea = async () => {
    if (!areaName.trim()) {
      Alert.alert('Required', 'Please enter area name');
      return;
    }
    const cleanCode = (areaCode.trim() || areaName.trim()).toUpperCase().replace(/\s+/g, '_');
    const selectedCityObj = cities.find((c) => c.id === areaCityId || c._id === areaCityId) || cities[0];

    const pins = areaPincodes
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);

    setAreaSubmitting(true);
    try {
      const parsedMaxStores = Math.max(1, Number(areaMaxStores) || 1);
      if (editingArea) {
        const targetId = String(editingArea.id || editingArea._id);
        const res = await ApiService.updateArea(targetId, {
          name: areaName.trim(),
          code: cleanCode,
          cityId: selectedCityObj ? (selectedCityObj.id || selectedCityObj._id) : null,
          cityName: selectedCityObj ? selectedCityObj.name : 'Ahmedabad',
          city: selectedCityObj ? selectedCityObj.name : 'Ahmedabad',
          defaultDeliveryMinutes: Number(areaSla) || 9,
          radiusKm: Number(areaRadius) || 3.5,
          centerLat: Number(areaLat) || 23.0225,
          centerLng: Number(areaLng) || 72.5714,
          maxStores: parsedMaxStores,
          storeRoutingStrategy: areaRoutingStrategy,
          pincodes: pins.length > 0 ? pins : ['380015'],
        });
        if (res.success) {
          setShowAreaModal(false);
          refreshFromDb().catch(() => {});
          if (Platform.OS !== 'web') {
            Alert.alert('Success', `Area "${areaName}" updated with ${parsedMaxStores} max store capacity`);
          }
        } else {
          Alert.alert('Error', res.error || 'Failed to update area');
        }
      } else {
        const res = await ApiService.addOperationalZone({
          name: areaName.trim(),
          code: cleanCode,
          cityId: selectedCityObj ? (selectedCityObj.id || selectedCityObj._id) : undefined,
          city: selectedCityObj ? selectedCityObj.name : 'Ahmedabad',
          darkStore: `Wom Up ${areaName.trim()} Dark Store`,
          address: `${areaName.trim()}, ${selectedCityObj?.name || 'Ahmedabad'}`,
          defaultDeliveryMinutes: Number(areaSla) || 9,
          radiusKm: Number(areaRadius) || 3.5,
          centerLat: Number(areaLat) || 23.0225,
          centerLng: Number(areaLng) || 72.5714,
          maxStores: parsedMaxStores,
          storeRoutingStrategy: areaRoutingStrategy,
          isActive: true,
        });
        if (res.success) {
          setShowAreaModal(false);
          refreshFromDb().catch(() => {});
          if (Platform.OS !== 'web') {
            Alert.alert('Success', `Area "${areaName}" created with ${parsedMaxStores} store capacity`);
          }
        } else {
          Alert.alert('Error', res.error || 'Failed to add area');
        }
      }
    } finally {
      setAreaSubmitting(false);
    }
  };

  // Handle Delete Area
  const handleDeleteArea = (area: Zone) => {
    const zIdStr = String(area.id || area._id || '');
    const assignedStore = darkStores.find((s) => {
      if (s.areaId && zIdStr && String(s.areaId) === String(zIdStr)) return true;
      if (s.areaName && area.name && s.areaName.toLowerCase() === area.name.toLowerCase()) return true;
      return false;
    });

    if (area.hasActiveStore || assignedStore) {
      const msg = `Cannot delete area "${area.name}" because active store "${assignedStore?.name || area.assignedStore?.name}" is assigned to it. Reassign or deactivate the store first.`;
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Action Blocked', msg);
      }
      return;
    }

    if (Platform.OS === 'web') {
      if (window.confirm(`Are you sure you want to delete ${area.name}? This action cannot be undone.`)) {
        deleteAreaSafe(zIdStr).then((res) => {
          if (!res.success) {
            window.alert(res.error || 'Failed to delete area');
          }
        });
      }
      return;
    }

    Alert.alert(
      'Delete Area',
      `Are you sure you want to delete ${area.name}? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const res = await deleteAreaSafe(zIdStr);
            if (!res.success) {
              Alert.alert('Cannot Delete', res.error || 'Failed to delete area');
            } else {
              Alert.alert('Deleted', `Area ${area.name} deleted successfully`);
            }
          },
        },
      ]
    );
  };

  // Handle Open Edit Store
  const handleOpenEditStore = (st: any) => {
    // Merge with master darkStores item to ensure live coordinates & operational data
    const liveStore = darkStores.find((ds: any) =>
      String(ds.id || ds._id) === String(st.id || st._id) ||
      (ds.code && st.code && ds.code.toUpperCase() === st.code.toUpperCase()) ||
      (ds.loginId && st.loginId && ds.loginId.toLowerCase() === st.loginId.toLowerCase())
    ) || {};
    const merged = { ...st, ...liveStore };

    setEditingStore(merged);
    setStoreName(merged.name || '');
    setStoreCode(merged.code || '');
    setStoreLoginId(merged.loginId || '');

    const lng = merged.location?.coordinates?.[0] !== undefined
      ? merged.location.coordinates[0]
      : merged.coordinates?.[0] !== undefined
      ? merged.coordinates[0]
      : merged.longitude !== undefined
      ? merged.longitude
      : 72.5714;

    const lat = merged.location?.coordinates?.[1] !== undefined
      ? merged.location.coordinates[1]
      : merged.coordinates?.[1] !== undefined
      ? merged.coordinates[1]
      : merged.latitude !== undefined
      ? merged.latitude
      : 23.0225;

    setStoreLat(String(lat));
    setStoreLng(String(lng));
    setStoreRadius(String(merged.serviceRadiusKm || 3.5));
    setStoreSla(String(merged.estimatedDeliveryMinutes || 9));
    setStoreIsActive(merged.isActive !== false);
    setShowStoreModal(true);
  };

  // Submit Store Form
  const handleSubmitStore = async () => {
    if (!editingStore) return;
    if (!storeName.trim()) {
      Alert.alert('Required', 'Please enter store name');
      return;
    }
    const storeId = String(editingStore.id || editingStore._id);
    const parsedLat = parseFloat(storeLat) || 23.0225;
    const parsedLng = parseFloat(storeLng) || 72.5714;
    const cleanCode = (storeCode.trim() || storeName.trim()).toUpperCase().replace(/\s+/g, '_');

    setStoreSubmitting(true);
    try {
      const payload: any = {
        name: storeName.trim(),
        code: cleanCode,
        loginId: storeLoginId.trim() || undefined,
        serviceRadiusKm: parseFloat(storeRadius) || 3.5,
        estimatedDeliveryMinutes: parseInt(storeSla, 10) || 9,
        location: {
          type: 'Point',
          coordinates: [parsedLng, parsedLat],
        },
        coordinates: [parsedLng, parsedLat],
        latitude: parsedLat,
        longitude: parsedLng,
        isActive: storeIsActive,
      };

      const res = await ApiService.updateStore(storeId, payload);
      if (res.success) {
        await refreshFromDb();
        setShowStoreModal(false);
        Alert.alert('Success', `Dark Store "${storeName}" updated successfully`);
      } else {
        Alert.alert('Error', res.error || 'Failed to update store');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'An error occurred while updating the store');
    } finally {
      setStoreSubmitting(false);
    }
  };

  // Switch to Areas tab filtered by specific city
  const handleViewCityAreas = (city: CityItem) => {
    setSelectedCityFilter(city.id || city._id || city.name);
    setActiveSubTab('Areas');
  };

  // Open Add Pincode Modal
  const handleOpenAddPincode = () => {
    setEditingPincode(null);
    setModalPincode('');
    const defCity = cities.find((c) => c.name.toLowerCase() === 'ahmedabad') || cities[0];
    const cityIdStr = defCity ? (defCity.id || defCity._id || '') : '';
    setModalCityId(cityIdStr);
    const matchingZones = zones.filter((z) => (z.cityId && z.cityId === cityIdStr) || (z.city && defCity && z.city === defCity.name));
    setModalAreaId(matchingZones[0] ? (matchingZones[0].id || matchingZones[0]._id || '') : '');
    setModalStoreId('');
    setModalIsActive(true);
    setShowPincodeModal(true);
  };

  // Open Edit Pincode Modal
  const handleOpenEditPincode = (item: any) => {
    setEditingPincode(item);
    setModalPincode(item.pincode);
    const matchedCity = cities.find(
      (c) => (item.cityId && (c.id === item.cityId || c._id === item.cityId)) || (item.cityName && c.name.toLowerCase() === item.cityName.toLowerCase())
    );
    setModalCityId(matchedCity ? (matchedCity.id || matchedCity._id || '') : (item.cityId || ''));
    setModalAreaId(item.areaId || '');
    const matchedStore = darkStores.find(
      (s: any) => (item.storeId && (s.id === item.storeId || s._id === item.storeId)) || (item.assignedStoreName && s.name === item.assignedStoreName)
    );
    setModalStoreId(matchedStore ? (matchedStore.id || (matchedStore as any)._id || '') : (item.storeId || ''));
    setModalIsActive(item.isActive !== false);
    setShowPincodeModal(true);
  };

  // Save / Update Pincode
  const handleSavePincode = async () => {
    const cleanPin = modalPincode.trim();
    if (!cleanPin || !/^\d{6}$/.test(cleanPin)) {
      Alert.alert('Invalid Pincode', 'Please enter a valid 6-digit PIN code');
      return;
    }

    const selectedCityDoc = cities.find((c) => c.id === modalCityId || c._id === modalCityId);
    const selectedAreaDoc = zones.find((z) => z.id === modalAreaId || z._id === modalAreaId);
    const selectedStoreDoc = darkStores.find((s: any) => s.id === modalStoreId || s._id === modalStoreId);

    setPincodeSubmitting(true);
    try {
      if (editingPincode) {
        // Edit existing pincode
        const targetId = editingPincode.id || editingPincode._id || editingPincode.pincode;
        const res = await ApiService.updatePincode(targetId, {
          pincode: cleanPin,
          oldPincode: editingPincode.pincode,
          cityId: modalCityId || undefined,
          cityName: selectedCityDoc?.name || editingPincode.cityName,
          areaId: modalAreaId || undefined,
          areaName: selectedAreaDoc?.name || editingPincode.areaName,
          storeId: modalStoreId || undefined,
          storeName: selectedStoreDoc?.name || undefined,
          isActive: modalIsActive,
          isDeliveryAllowed: modalIsActive,
        });

        if (res && res.success !== false) {
          setPincodeToast({
            message: `Pincode ${cleanPin} updated successfully!`,
            type: 'success',
          });
          setShowPincodeModal(false);
          await fetchDbPincodes();
          refreshFromDb();
        } else {
          Alert.alert('Update Failed', res?.message || res?.error || 'Could not update pincode');
        }
      } else {
        // Add new pincode
        const res = await ApiService.addPincode({
          pincode: cleanPin,
          cityId: modalCityId || undefined,
          cityName: selectedCityDoc?.name || 'Ahmedabad',
          areaId: modalAreaId || undefined,
          areaName: selectedAreaDoc?.name || cleanPin,
          storeId: modalStoreId || undefined,
          storeName: selectedStoreDoc?.name || undefined,
          isActive: modalIsActive,
          isDeliveryAllowed: modalIsActive,
          isIncomeEnabled: true,
        });

        if (res && res.success !== false) {
          setPincodeToast({
            message: `PIN code ${cleanPin} added to serviceability master!`,
            type: 'success',
          });
          setShowPincodeModal(false);
          await fetchDbPincodes();
          refreshFromDb();
        } else {
          Alert.alert('Add Pincode Failed', res?.message || res?.error || 'Could not add pincode');
        }
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Network error occurred');
    } finally {
      setPincodeSubmitting(false);
      setTimeout(() => setPincodeToast(null), 4500);
    }
  };

  // Open Delete Confirmation
  const handlePromptDeletePincode = (item: any) => {
    setPincodeToDelete(item);
    setShowDeletePincodeModal(true);
  };

  // Confirm Delete
  const handleConfirmDeletePincode = async () => {
    if (!pincodeToDelete) return;
    setPincodeDeleting(true);
    try {
      const res = await ApiService.deletePincode(
        pincodeToDelete.id || pincodeToDelete._id || pincodeToDelete.pincode,
        pincodeToDelete.pincode
      );

      if (res && res.success !== false) {
        setPincodeToast({
          message: `PIN code ${pincodeToDelete.pincode} (${pincodeToDelete.areaName}) deleted successfully!`,
          type: 'success',
        });
        setShowDeletePincodeModal(false);
        setPincodeToDelete(null);
        await fetchDbPincodes();
        refreshFromDb();
      } else {
        Alert.alert('Cannot Delete', res?.message || res?.error || 'Failed to delete pincode');
      }
    } catch (err: any) {
      Alert.alert('Delete Error', err?.message || 'Network error deleting pincode');
    } finally {
      setPincodeDeleting(false);
      setTimeout(() => setPincodeToast(null), 4500);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.mainScroll}
        contentContainerStyle={styles.mainScrollContent}
        showsVerticalScrollIndicator={true}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={handlePullToRefresh}
            colors={[COLORS.hotPink]}
            tintColor={COLORS.hotPink}
          />
        }
      >
        {/* 1. Top Header Banner */}
        <LinearGradient colors={GRADIENTS.navyHeader} style={styles.headerBanner}>
        <View style={styles.headerTop}>
          <View style={styles.headerLeftCol}>
            <View style={styles.badgeRow}>
              <View style={styles.liveBadge}>
                <View style={styles.liveDot} />
                <Text style={styles.liveBadgeText}>MULTI-CITY ARCHITECTURE</Text>
              </View>
              <View style={styles.ruleBadge}>
                <ShieldCheck size={11} color={COLORS.success} />
                <Text style={styles.ruleBadgeText}>Multi-Store Capacity Architecture</Text>
              </View>
            </View>

            <Text style={styles.headerTitle}>Location Management</Text>
            <Text style={styles.headerSubtitle}>
              City (Admin) → Area (Multi-Store Capacity) → Dark Stores Pool
            </Text>
          </View>

          <TouchableOpacity
            style={styles.refreshBtn}
            onPress={() => refreshFromDb()}
            activeOpacity={0.7}
          >
            <Zap size={13} color={COLORS.hotPink} />
            <Text style={styles.refreshBtnText}>Sync DB</Text>
          </TouchableOpacity>
        </View>

        {/* 2x2 Responsive KPI Grid */}
        <View style={styles.kpiGrid}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiValue}>{totalCities}</Text>
            <Text style={styles.kpiLabel}>Cities Master</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiValue}>{totalAreas}</Text>
            <Text style={styles.kpiLabel}>Total Areas</Text>
          </View>
          <View style={[styles.kpiCard, styles.kpiCardPurple]}>
            <Text style={[styles.kpiValue, { color: COLORS.purple }]}>
              {totalActiveStores}/{totalStoreCapacity}
            </Text>
            <Text style={styles.kpiLabel}>Stores Active</Text>
          </View>
          <View style={[styles.kpiCard, styles.kpiCardEmerald]}>
            <Text style={[styles.kpiValue, { color: COLORS.success }]}>{totalAvailableSlots}</Text>
            <Text style={styles.kpiLabel}>Slots Available</Text>
          </View>
        </View>
      </LinearGradient>

      {/* 2. Responsive Main Navigation Tabs */}
      <View style={styles.tabNavContainer}>
        <View style={styles.tabNavPills}>
          <TouchableOpacity
            style={[styles.tabNavBtn, activeSubTab === 'Cities' && styles.tabNavBtnActive]}
            onPress={() => setActiveSubTab('Cities')}
            activeOpacity={0.8}
          >
            <Building2
              size={14}
              color={activeSubTab === 'Cities' ? COLORS.white : COLORS.textMuted}
            />
            <Text
              style={[
                styles.tabNavText,
                activeSubTab === 'Cities' && styles.tabNavTextActive,
              ]}
              numberOfLines={1}
            >
              Cities
            </Text>
            {cities.length > 0 && (
              <View style={[styles.tabBadge, activeSubTab === 'Cities' && styles.tabBadgeActive]}>
                <Text style={styles.tabBadgeText}>{cities.length}</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabNavBtn, activeSubTab === 'Areas' && styles.tabNavBtnActive]}
            onPress={() => setActiveSubTab('Areas')}
            activeOpacity={0.8}
          >
            <MapPin
              size={14}
              color={activeSubTab === 'Areas' ? COLORS.white : COLORS.textMuted}
            />
            <Text
              style={[
                styles.tabNavText,
                activeSubTab === 'Areas' && styles.tabNavTextActive,
              ]}
              numberOfLines={1}
            >
              Areas & Stores
            </Text>
            {zones.length > 0 && (
              <View style={[styles.tabBadge, activeSubTab === 'Areas' && styles.tabBadgeActive]}>
                <Text style={styles.tabBadgeText}>{zones.length}</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabNavBtn, activeSubTab === 'Pincodes' && styles.tabNavBtnActive]}
            onPress={() => setActiveSubTab('Pincodes')}
            activeOpacity={0.8}
          >
            <Layers
              size={14}
              color={activeSubTab === 'Pincodes' ? COLORS.white : COLORS.textMuted}
            />
            <Text
              style={[
                styles.tabNavText,
                activeSubTab === 'Pincodes' && styles.tabNavTextActive,
              ]}
              numberOfLines={1}
            >
              Pincodes
            </Text>
            {geojsonPincodes.length > 0 && (
              <View style={[styles.tabBadge, activeSubTab === 'Pincodes' && styles.tabBadgeActive]}>
                <Text style={styles.tabBadgeText}>{geojsonPincodes.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.actionAddBtn}
          onPress={
            activeSubTab === 'Cities'
              ? handleOpenCreateCity
              : activeSubTab === 'Areas'
              ? handleOpenCreateArea
              : handleOpenAddPincode
          }
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={GRADIENTS.primary}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.actionAddBtnGradient}
          >
            <Plus size={15} color={COLORS.white} />
            <Text style={styles.actionAddBtnText}>
              {activeSubTab === 'Cities'
                ? 'Add City'
                : activeSubTab === 'Areas'
                ? 'Add Area'
                : '+ Add New Pincode'}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* 3. Search & Filter Bar */}
      <View style={styles.searchBarContainer}>
        <View style={styles.searchInputWrap}>
          <Search size={16} color={COLORS.textMuted} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder={
              activeSubTab === 'Cities'
                ? 'Search cities by name, code, or state...'
                : activeSubTab === 'Pincodes'
                ? 'Search by 6-digit pincode, area, or city...'
                : 'Search areas by name, code, pincode, or store...'
            }
            placeholderTextColor={COLORS.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <X size={16} color={COLORS.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        {activeSubTab === 'Pincodes' && (
          <View style={[styles.filterGroup, { marginTop: 8 }]}>
            <Text style={styles.filterLabel}>Serviceability Status:</Text>
            {(['All', 'Active', 'Inactive'] as const).map((st) => {
              const count = st === 'All' ? geojsonPincodes.length : st === 'Active' ? geojsonPincodes.filter((p) => p.isActive).length : geojsonPincodes.filter((p) => !p.isActive).length;
              const isSelected = pincodeStatusFilter === st;
              return (
                <TouchableOpacity
                  key={st}
                  style={[
                    styles.filterChip,
                    isSelected && styles.filterChipActive,
                    { position: 'relative', paddingRight: count > 0 ? 22 : 12 },
                  ]}
                  onPress={() => setPincodeStatusFilter(st)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      isSelected && styles.filterChipTextActive,
                    ]}
                  >
                    {st}
                  </Text>
                  {count > 0 && (
                    <View style={styles.chipBadge}>
                      <Text style={styles.chipBadgeText}>{count}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {activeSubTab === 'Areas' && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScroll}
          >
            {/* City Selector Filter */}
            <View style={styles.filterGroup}>
              <Text style={styles.filterLabel}>City:</Text>
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  selectedCityFilter === 'All' && styles.filterChipActive,
                ]}
                onPress={() => setSelectedCityFilter('All')}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    selectedCityFilter === 'All' && styles.filterChipTextActive,
                  ]}
                >
                  All
                </Text>
              </TouchableOpacity>
              {cities.map((c) => {
                const cIdStr = c.id || c._id || c.name;
                const isSelected = selectedCityFilter === cIdStr || selectedCityFilter === c.name;
                return (
                  <TouchableOpacity
                    key={cIdStr}
                    style={[styles.filterChip, isSelected && styles.filterChipActive]}
                    onPress={() => setSelectedCityFilter(cIdStr)}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        isSelected && styles.filterChipTextActive,
                      ]}
                    >
                      {c.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Store Status Filter */}
            <View style={[styles.filterGroup, { marginLeft: 10 }]}>
              <Text style={styles.filterLabel}>Store:</Text>
              {(['All', 'Assigned', 'Available'] as const).map((status) => (
                <TouchableOpacity
                  key={status}
                  style={[
                    styles.filterChip,
                    storeStatusFilter === status && styles.filterChipActive,
                  ]}
                  onPress={() => setStoreStatusFilter(status)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      storeStatusFilter === status && styles.filterChipTextActive,
                    ]}
                  >
                    {status}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        )}
      </View>

      {/* 4. Main Content List */}
      <View style={styles.scrollContent}>
        {/* ================= VIEW: CITIES ================= */}
        {activeSubTab === 'Cities' && (
          <View>
            <View style={styles.sectionHeadingRow}>
              <Text style={styles.sectionHeading}>Configured Cities ({filteredCities.length})</Text>
              <Text style={styles.sectionSub}>
                Master Cities list. Dark stores & vendor registrations select from this list.
              </Text>
            </View>

            {filteredCities.length === 0 ? (
              <View style={styles.emptyState}>
                <Building2 size={40} color={COLORS.textMuted} />
                <Text style={styles.emptyTitle}>No Cities Found</Text>
                <Text style={styles.emptySub}>
                  Try adjusting your search query or add a new city above.
                </Text>
              </View>
            ) : (
              <View style={styles.cardsGrid}>
                {filteredCities.slice((cityPage - 1) * LOC_PAGE_SIZE, cityPage * LOC_PAGE_SIZE).map((city) => {
                  const cityIdStr = city.id || city._id || '';
                  const cityAreas = zones.filter((z) => {
                    if (z.cityId && cityIdStr && String(z.cityId) === String(cityIdStr)) return true;
                    if (z.cityName && city.name && z.cityName.toLowerCase() === city.name.toLowerCase()) return true;
                    if (z.city && city.name && z.city.toLowerCase() === city.name.toLowerCase()) return true;
                    return false;
                  });
                  const cityStores = darkStores.filter((s) => {
                    if (s.cityId && cityIdStr && String(s.cityId) === String(cityIdStr)) return true;
                    if (s.cityName && city.name && s.cityName.toLowerCase() === city.name.toLowerCase()) return true;
                    if (s.city && city.name && s.city.toLowerCase() === city.name.toLowerCase()) return true;
                    return false;
                  });

                  return (
                    <View key={cityIdStr || city.name} style={styles.cityCard}>
                      {/* Top Row: Name, Code, Status */}
                      <View style={styles.cityCardTop}>
                        <View style={styles.cityTitleWrap}>
                          <View style={styles.cityIconWrap}>
                            <Building2 size={20} color={COLORS.purple} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.cityNameText}>{city.name}</Text>
                            <Text style={styles.cityStateText}>
                              {city.state || 'Gujarat'} · Code: {city.code}
                            </Text>
                          </View>
                        </View>

                        <View
                          style={[
                            styles.statusBadge,
                            city.status === 'Active'
                              ? styles.statusBadgeActive
                              : styles.statusBadgeInactive,
                          ]}
                        >
                          <View
                            style={[
                              styles.statusDot,
                              city.status === 'Active'
                                ? styles.statusDotActive
                                : styles.statusDotInactive,
                            ]}
                          />
                          <Text
                            style={[
                              styles.statusBadgeText,
                              city.status === 'Active'
                                ? styles.statusBadgeTextActive
                                : styles.statusBadgeTextInactive,
                            ]}
                          >
                            {city.status || 'Active'}
                          </Text>
                        </View>
                      </View>

                      {/* Middle: Stats */}
                      <View style={styles.cityStatsRow}>
                        <View style={styles.cityStatCol}>
                          <Text style={styles.cityStatNum}>{cityAreas.length}</Text>
                          <Text style={styles.cityStatLabel}>Areas</Text>
                        </View>
                        <View style={styles.cityStatDivider} />
                        <View style={styles.cityStatCol}>
                          <Text style={styles.cityStatNum}>{cityStores.length}</Text>
                          <Text style={styles.cityStatLabel}>Dark Stores</Text>
                        </View>
                        <View style={styles.cityStatDivider} />
                        <View style={styles.cityStatCol}>
                          <Text style={[styles.cityStatNum, { color: COLORS.success }]}>
                            {cityStores.filter((s) => s.isActive !== false).length}
                          </Text>
                          <Text style={styles.cityStatLabel}>Online</Text>
                        </View>
                      </View>

                      {/* Bottom: Action buttons */}
                      <View style={styles.cityCardActions}>
                        <TouchableOpacity
                          style={styles.viewAreasBtn}
                          onPress={() => handleViewCityAreas(city)}
                          activeOpacity={0.7}
                        >
                          <Text style={styles.viewAreasBtnText}>Manage Areas ({cityAreas.length})</Text>
                          <ArrowRight size={13} color={COLORS.purple} />
                        </TouchableOpacity>

                        <View style={styles.cardIconActions}>
                          <TouchableOpacity
                            style={styles.iconBtn}
                            onPress={() => handleOpenEditCity(city)}
                            activeOpacity={0.7}
                          >
                            <Edit2 size={14} color={COLORS.textPrimary} />
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={[styles.iconBtn, styles.deleteBtn]}
                            onPress={() => handleDeleteCity(city)}
                            activeOpacity={0.7}
                          >
                            <Trash2 size={14} color={COLORS.error} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  );
                })}
                {filteredCities.length > 0 && (
                  <PaginationBar
                    page={cityPage}
                    totalItems={filteredCities.length}
                    pageSize={LOC_PAGE_SIZE}
                    label="cities"
                    onPageChange={setCityPage}
                  />
                )}
              </View>
            )}
          </View>
        )}

        {/* ================= VIEW: AREAS ================= */}
        {activeSubTab === 'Areas' && (
          <View>
            <View style={styles.sectionHeadingRow}>
              <Text style={styles.sectionHeading}>Operational Areas ({filteredAreas.length})</Text>
              <Text style={styles.sectionSub}>
                Strict 1-Store-Per-Area rule guarantees instant 9-minute SLA fulfillment without inventory collision.
              </Text>
            </View>

            {filteredAreas.length === 0 ? (
              <View style={styles.emptyState}>
                <MapPin size={40} color={COLORS.textMuted} />
                <Text style={styles.emptyTitle}>No Areas Found</Text>
                <Text style={styles.emptySub}>
                  Try adjusting your filters or click "Add Area" to register one.
                </Text>
              </View>
            ) : (
              <View style={styles.cardsGrid}>
                {filteredAreas.slice((areaPage - 1) * LOC_PAGE_SIZE, areaPage * LOC_PAGE_SIZE).map((area) => {
                  const zIdStr = area.id || area._id;
                  const matchingStores = darkStores.filter((s) => {
                    if (s.areaId && zIdStr && String(s.areaId) === String(zIdStr)) return true;
                    if (s.areaName && area.name && s.areaName.toLowerCase() === area.name.toLowerCase()) return true;
                    return false;
                  });

                  const rawStores = area.assignedStores && area.assignedStores.length > 0
                    ? area.assignedStores
                    : matchingStores.length > 0
                    ? matchingStores
                    : area.assignedStore
                    ? [area.assignedStore]
                    : [];

                  const allStores = rawStores.map((st: any) => {
                    const live = darkStores.find((ds: any) =>
                      String(ds.id || ds._id) === String(st.id || st._id) ||
                      (ds.code && st.code && ds.code.toUpperCase() === st.code.toUpperCase()) ||
                      (ds.loginId && st.loginId && ds.loginId.toLowerCase() === st.loginId.toLowerCase())
                    );
                    return live ? { ...st, ...live } : st;
                  });

                  const maxStores = Number(area.maxStores) || 1;
                  const currentCount = allStores.length;
                  const availableSlots = Math.max(0, maxStores - currentCount);
                  const isFull = currentCount >= maxStores;
                  const percent = Math.min(100, Math.round((currentCount / maxStores) * 100));

                  return (
                    <View key={area.id || area._id || area.name} style={styles.areaCard}>
                      {/* Top Row: Name, City, Store status pill */}
                      <View style={styles.areaCardTop}>
                        <View style={styles.areaTitleWrap}>
                          <View
                            style={[
                              styles.areaIconWrap,
                              isFull ? styles.areaIconAssigned : currentCount > 0 ? styles.areaIconPartial : styles.areaIconAvailable,
                            ]}
                          >
                            <MapPin
                              size={18}
                              color={isFull ? '#DC2626' : currentCount > 0 ? '#D97706' : COLORS.success}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.areaNameText}>{area.name}</Text>
                            <View style={styles.areaCityBadge}>
                              <Building2 size={11} color={COLORS.textMuted} />
                              <Text style={styles.areaCityText}>
                                {area.cityName || area.city || 'Ahmedabad'}
                              </Text>
                              <Text style={styles.areaCodeText}>· {area.code}</Text>
                            </View>
                          </View>
                        </View>

                        {/* Multi-Store Capacity Pill */}
                        {isFull ? (
                          <View style={styles.fullPill}>
                            <Lock size={11} color="#DC2626" />
                            <Text style={styles.fullPillText}>{currentCount}/{maxStores} FULL</Text>
                          </View>
                        ) : currentCount > 0 ? (
                          <View style={styles.partialPill}>
                            <Store size={11} color="#D97706" />
                            <Text style={styles.partialPillText}>
                              {currentCount}/{maxStores} STORES ({availableSlots} SLOT{availableSlots > 1 ? 'S' : ''})
                            </Text>
                          </View>
                        ) : (
                          <View style={styles.availablePill}>
                            <CheckCircle2 size={11} color={COLORS.success} />
                            <Text style={styles.availablePillText}>0/{maxStores} AVAILABLE</Text>
                          </View>
                        )}
                      </View>

                      {/* Capacity Progress Bar */}
                      <View style={styles.capacityProgressSection}>
                        <View style={styles.capacityLabelRow}>
                          <Text style={styles.capacityLabelText}>
                            Capacity: {currentCount} of {maxStores} stores
                          </Text>
                          <Text style={[styles.capacitySlotsText, isFull ? { color: '#DC2626' } : { color: COLORS.success }]}>
                            {isFull ? 'No slots left' : `${availableSlots} slot${availableSlots > 1 ? 's' : ''} available`}
                          </Text>
                        </View>
                        <View style={styles.capacityBarTrack}>
                          <View
                            style={[
                              styles.capacityBarFill,
                              { width: `${Math.max(percent, currentCount > 0 ? 12 : 0)}%` },
                              isFull
                                ? { backgroundColor: '#DC2626' }
                                : currentCount > 0
                                ? { backgroundColor: '#F59E0B' }
                                : { backgroundColor: '#10B981' },
                            ]}
                          />
                        </View>
                      </View>

                      {/* Stores Pool Box */}
                      <View
                        style={[
                          styles.storeInfoBox,
                          currentCount > 0 ? styles.storeInfoBoxAssigned : styles.storeInfoBoxAvailable,
                        ]}
                      >
                        {allStores.length > 0 ? (
                          <View>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                              <Text style={{ fontSize: 10, fontWeight: '800', color: COLORS.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                                Stores in Area ({allStores.length})
                              </Text>
                              <Text style={{ fontSize: 9.5, color: COLORS.purple, fontWeight: '700' }}>
                                Routing: {area.storeRoutingStrategy || 'NEAREST'}
                              </Text>
                            </View>
                            {allStores.map((st: any, idx: number) => (
                              <View key={st.id || st._id || idx} style={styles.assignedStoreItemRow}>
                                <Store size={13} color={COLORS.purple} />
                                <View style={{ flex: 1, marginLeft: 6, marginRight: 6 }}>
                                  <Text style={styles.assignedStoreName} numberOfLines={1}>
                                    {st.name}
                                  </Text>
                                  <Text style={styles.assignedStoreMetaText}>
                                    Code: {st.code || st.loginId} · 📍 {st.location?.coordinates ? `${st.location.coordinates[1]?.toFixed(4)}, ${st.location.coordinates[0]?.toFixed(4)}` : st.latitude ? `${st.latitude}, ${st.longitude}` : 'GPS Linked'}
                                  </Text>
                                </View>
                                <TouchableOpacity
                                  style={styles.editStoreItemBtn}
                                  onPress={() => handleOpenEditStore(st)}
                                  activeOpacity={0.7}
                                >
                                  <Edit2 size={11} color="#2563EB" />
                                  <Text style={styles.editStoreItemBtnText}>Edit Store</Text>
                                </TouchableOpacity>
                              </View>
                            ))}
                            {!isFull && (
                              <TouchableOpacity
                                style={styles.addStoreSlotBtn}
                                onPress={() => setActiveTab('Stores')}
                                activeOpacity={0.7}
                              >
                                <Plus size={11} color="#2563EB" />
                                <Text style={styles.addStoreSlotText}>
                                  + Add Store ({availableSlots} slot{availableSlots > 1 ? 's' : ''} left)
                                </Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        ) : (
                          <View style={styles.availableStorePrompt}>
                            <AlertCircle size={14} color={COLORS.success} />
                            <Text style={styles.availableStoreText}>
                              Ready for store allocation. Up to {maxStores} store{maxStores > 1 ? 's' : ''} can operate in this area.
                            </Text>
                          </View>
                        )}
                      </View>

                      {/* Metrics Row: SLA, Radius, Pincodes */}
                      <View style={styles.areaMetricsRow}>
                        <View style={styles.metricItem}>
                          <Clock size={13} color={COLORS.textMuted} />
                          <Text style={styles.metricText}>
                            {area.defaultDeliveryMinutes || 9} min SLA
                          </Text>
                        </View>
                        <View style={styles.metricItem}>
                          <Zap size={13} color={COLORS.textMuted} />
                          <Text style={styles.metricText}>{area.radiusKm || 3.5} km radius</Text>
                        </View>
                        <View style={styles.metricItem}>
                          <Layers size={13} color={COLORS.textMuted} />
                          <Text style={styles.metricText}>
                            {area.pincodes && area.pincodes.length > 0 ? area.pincodes[0] : '380015'}
                          </Text>
                        </View>
                      </View>

                      {/* Bottom Actions */}
                      <View style={styles.areaCardFooter}>
                        <TouchableOpacity
                          style={styles.editAreaBtn}
                          onPress={() => handleOpenEditArea(area)}
                          activeOpacity={0.7}
                        >
                          <Edit2 size={13} color={COLORS.textPrimary} />
                          <Text style={styles.editAreaBtnText}>Edit Zone</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[
                            styles.deleteAreaBtn,
                            currentCount > 0 && styles.deleteAreaBtnDisabled,
                          ]}
                          onPress={() => handleDeleteArea(area)}
                          activeOpacity={0.7}
                        >
                          <Trash2
                            size={14}
                            color={currentCount > 0 ? COLORS.secondaryText : COLORS.error}
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
                {filteredAreas.length > 0 && (
                  <PaginationBar
                    page={areaPage}
                    totalItems={filteredAreas.length}
                    pageSize={LOC_PAGE_SIZE}
                    label="areas"
                    onPageChange={setAreaPage}
                  />
                )}
              </View>
            )}
          </View>
        )}

        {/* ================= VIEW: PINCODES TABLE ================= */}
        {activeSubTab === 'Pincodes' && (
          <View>
            <View style={styles.sectionHeadingRow}>
              <View>
                <Text style={styles.sectionHeading}>
                  GeoJSON Pincodes & Serviceability Master ({filteredPincodes.length})
                </Text>
                <Text style={styles.sectionSub}>
                  All database pincodes extracted from verified Admin GeoJSON boundaries. Control customer app ordering eligibility per area.
                </Text>
              </View>
            </View>

            {/* Quick Helper Notice */}
            <View style={styles.pincodeInfoNotice}>
              <ShieldCheck size={16} color={COLORS.navy} />
              <Text style={styles.pincodeInfoNoticeText}>
                <Text style={{ fontWeight: '800' }}>Admin Serviceability Rules: </Text>
                Each pincode is tied to its GeoJSON Polygon Area. Clicking <Text style={{ color: COLORS.success, fontWeight: '800' }}>Active</Text> allows customer app auto-detection & instant checkout. Clicking <Text style={{ color: COLORS.error, fontWeight: '800' }}>Inactive</Text> immediately displays &quot;Sorry, WormUp is not serviceable in your area&quot; and disables ordering.
              </Text>
            </View>

            {/* Real-time Toast Feedback */}
            {pincodeToast && (
              <View
                style={[
                  styles.toastBox,
                  pincodeToast.type === 'success' ? styles.toastSuccessBox : styles.toastErrorBox,
                ]}
              >
                {pincodeToast.type === 'success' ? (
                  <CheckCircle2 size={16} color={COLORS.success} />
                ) : (
                  <AlertCircle size={16} color={COLORS.error} />
                )}
                <Text
                  style={[
                    styles.toastText,
                    pincodeToast.type === 'success' ? styles.toastSuccessText : styles.toastErrorText,
                  ]}
                >
                  {pincodeToast.message}
                </Text>
                <TouchableOpacity onPress={() => setPincodeToast(null)} style={{ marginLeft: 'auto', padding: 4 }}>
                  <X size={14} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>
            )}

            {filteredPincodes.length === 0 ? (
              <View style={styles.emptyState}>
                <Layers size={40} color={COLORS.textMuted} />
                <Text style={styles.emptyTitle}>No Pincodes Found</Text>
                <Text style={styles.emptySub}>
                  Try adjusting your search query or filter by status above.
                </Text>
              </View>
            ) : (
              <View style={styles.pincodeTableCard}>
                <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                  <View style={styles.pincodeTableWrapper}>
                    {/* Table Header */}
                    <View style={styles.pincodeTableHeader}>
                      <Text style={[styles.pincodeTh, { width: 110 }]}>PINCODE</Text>
                      <Text style={[styles.pincodeTh, { width: 170 }]}>AREA / ZONE</Text>
                      <Text style={[styles.pincodeTh, { width: 120 }]}>CITY</Text>
                      <Text style={[styles.pincodeTh, { width: 160 }]}>GEOJSON POLYGON</Text>
                      <Text style={[styles.pincodeTh, { width: 220 }]}>ACTIVE DARK STORE</Text>
                      <Text style={[styles.pincodeTh, { width: 110, textAlign: 'center' }]}>STATUS</Text>
                      <Text style={[styles.pincodeTh, { width: 280, textAlign: 'center' }]}>ADMIN ACTION</Text>
                    </View>

                    {/* Table Rows */}
                    {filteredPincodes.slice((pincodePage - 1) * LOC_PAGE_SIZE, pincodePage * LOC_PAGE_SIZE).map((item, index) => {
                      const isToggling =
                        togglingPincodeKey === `${item.pincode}_${item.areaId || item.id}` ||
                        (togglingAreaId && item.areaId && togglingAreaId === item.areaId);
                      const hasNoStore = item.assignedStoreName === 'No Store Assigned' || !item.assignedStoreName;

                      return (
                        <View
                          key={`${item.areaId || ''}-${item.pincode}-${index}`}
                          style={[
                            styles.pincodeTableRow,
                            index % 2 === 1 && styles.pincodeTableRowAlt,
                          ]}
                        >
                          {/* 1. Pincode */}
                          <View style={[styles.pincodeTd, { width: 110, flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                            <Layers size={14} color={COLORS.purple} />
                            <Text style={styles.pincodeCodeText}>{item.pincode}</Text>
                          </View>

                          {/* 2. Area */}
                          <View style={[styles.pincodeTd, { width: 170 }]}>
                            <Text style={styles.pincodeAreaNameText} numberOfLines={1}>
                              {item.areaName}
                            </Text>
                            {item.areaCode ? (
                              <Text style={styles.pincodeAreaCodeText}>Code: {item.areaCode}</Text>
                            ) : null}
                          </View>

                          {/* 3. City */}
                          <View style={[styles.pincodeTd, { width: 120, flexDirection: 'row', alignItems: 'center', gap: 5 }]}>
                            <Building2 size={13} color={COLORS.textMuted} />
                            <Text style={styles.pincodeCityText}>{item.cityName}</Text>
                          </View>

                          {/* 4. GeoJSON Polygon */}
                          <View style={[styles.pincodeTd, { width: 160 }]}>
                            <View style={styles.pincodePolygonBadge}>
                              <CheckCircle2 size={11} color={COLORS.success} />
                              <Text style={styles.pincodePolygonText}>
                                {item.polygonCoordsCount > 0
                                  ? `${item.polygonCoordsCount} Vertices GeoJSON`
                                  : 'Center Lat/Lng Radius'}
                              </Text>
                            </View>
                          </View>

                          {/* 5. Dark Store */}
                          <View style={[styles.pincodeTd, { width: 220, flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                            <Store size={14} color={hasNoStore ? COLORS.warning : COLORS.navy} />
                            <View style={{ flex: 1 }}>
                              <Text
                                style={[
                                  styles.pincodeStoreText,
                                  hasNoStore && { color: COLORS.warning, fontWeight: '700' },
                                ]}
                                numberOfLines={1}
                              >
                                {item.assignedStoreName}
                              </Text>
                              {hasNoStore ? (
                                <Text style={{ fontSize: 10, color: COLORS.textMuted }}>
                                  Add store to enable serviceability
                                </Text>
                              ) : null}
                            </View>
                          </View>

                          {/* 6. Current Status Badge */}
                          <View style={[styles.pincodeTd, { width: 110, alignItems: 'center', justifyContent: 'center' }]}>
                            <View
                              style={[
                                styles.statusBadge,
                                item.isActive ? styles.statusBadgeActive : styles.statusBadgeInactive,
                              ]}
                            >
                              <View
                                style={[
                                  styles.statusDot,
                                  item.isActive ? styles.statusDotActive : styles.statusDotInactive,
                                ]}
                              />
                              <Text
                                style={[
                                  styles.statusBadgeText,
                                  item.isActive
                                    ? styles.statusBadgeTextActive
                                    : styles.statusBadgeTextInactive,
                                ]}
                              >
                                {item.isActive ? 'Active' : 'Inactive'}
                              </Text>
                            </View>
                          </View>

                          {/* 7. Admin Action Options: Active / Inactive + Edit ✏️ + Delete 🗑️ */}
                          <View style={[styles.pincodeTd, { width: 280, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }]}>
                            {isToggling ? (
                              <ActivityIndicator size="small" color={COLORS.navy} />
                            ) : (
                              <>
                                <TouchableOpacity
                                  style={[
                                    styles.adminPincodeBtn,
                                    styles.adminPincodeBtnActive,
                                    item.isActive && styles.adminPincodeBtnActiveSelected,
                                  ]}
                                  onPress={() => handleTogglePincodeStatus(item, true)}
                                  activeOpacity={0.8}
                                >
                                  {item.isActive && <Check size={12} color={COLORS.white} />}
                                  <Text
                                    style={[
                                      styles.adminPincodeBtnText,
                                      styles.adminPincodeBtnTextActive,
                                      item.isActive && styles.adminPincodeBtnTextActiveSelected,
                                    ]}
                                  >
                                    Active
                                  </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                  style={[
                                    styles.adminPincodeBtn,
                                    styles.adminPincodeBtnInactive,
                                    !item.isActive && styles.adminPincodeBtnInactiveSelected,
                                  ]}
                                  onPress={() => handleTogglePincodeStatus(item, false)}
                                  activeOpacity={0.8}
                                >
                                  {!item.isActive && <X size={12} color={COLORS.white} />}
                                  <Text
                                    style={[
                                      styles.adminPincodeBtnText,
                                      styles.adminPincodeBtnTextInactive,
                                      !item.isActive && styles.adminPincodeBtnTextInactiveSelected,
                                    ]}
                                  >
                                    Inactive
                                  </Text>
                                </TouchableOpacity>

                                {/* Edit Pincode ✏️ */}
                                <TouchableOpacity
                                  style={styles.pincodeIconActionBtn}
                                  onPress={() => handleOpenEditPincode(item)}
                                  activeOpacity={0.7}
                                >
                                  <Edit2 size={13} color={COLORS.navy} />
                                </TouchableOpacity>

                                {/* Delete Pincode 🗑️ */}
                                <TouchableOpacity
                                  style={[styles.pincodeIconActionBtn, styles.pincodeDeleteActionBtn]}
                                  onPress={() => handlePromptDeletePincode(item)}
                                  activeOpacity={0.7}
                                >
                                  <Trash2 size={13} color={COLORS.error} />
                                </TouchableOpacity>
                              </>
                            )}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </ScrollView>
                {filteredPincodes.length > 0 && (
                  <PaginationBar
                    page={pincodePage}
                    totalItems={filteredPincodes.length}
                    pageSize={LOC_PAGE_SIZE}
                    label="pincodes"
                    onPageChange={setPincodePage}
                  />
                )}
              </View>
            )}
          </View>
        )}
      </View>
      </ScrollView>

      {/* ================= MODAL: ADD / EDIT CITY ================= */}
      <Modal
        visible={showCityModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCityModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Building2 size={20} color={COLORS.hotPink} />
                <Text style={styles.modalTitle}>
                  {editingCity ? `Edit City: ${editingCity.name}` : 'Add New City'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowCityModal(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>City Name *</Text>
              <TextInput
                style={styles.formInput}
                placeholder="e.g. Surat, Vadodara, Rajkot"
                placeholderTextColor={COLORS.textMuted}
                value={cityName}
                onChangeText={(text) => {
                  setCityName(text);
                  if (!editingCity && !cityCode) {
                    setCityCode(text.substring(0, 3).toUpperCase());
                  }
                }}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>City Code * (Short unique code)</Text>
              <TextInput
                style={styles.formInput}
                placeholder="e.g. SUR, BDQ, RAJ"
                placeholderTextColor={COLORS.textMuted}
                value={cityCode}
                onChangeText={(text) => setCityCode(text.toUpperCase())}
                maxLength={6}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>State</Text>
              <TextInput
                style={styles.formInput}
                placeholder="Gujarat"
                placeholderTextColor={COLORS.textMuted}
                value={cityState}
                onChangeText={setCityState}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Status</Text>
              <View style={styles.statusToggleRow}>
                <TouchableOpacity
                  style={[
                    styles.statusOption,
                    cityStatus === 'Active' && styles.statusOptionActive,
                  ]}
                  onPress={() => setCityStatus('Active')}
                >
                  <Text
                    style={[
                      styles.statusOptionText,
                      cityStatus === 'Active' && styles.statusOptionTextActive,
                    ]}
                  >
                    Active
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.statusOption,
                    cityStatus === 'Inactive' && styles.statusOptionInactive,
                  ]}
                  onPress={() => setCityStatus('Inactive')}
                >
                  <Text
                    style={[
                      styles.statusOptionText,
                      cityStatus === 'Inactive' && styles.statusOptionTextInactive,
                    ]}
                  >
                    Inactive
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowCityModal(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleSubmitCity}
                disabled={citySubmitting}
              >
                {citySubmitting ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={styles.submitBtnText}>
                    {editingCity ? 'Save Changes' : 'Create City'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL: ADD / EDIT AREA ================= */}
      <Modal
        visible={showAreaModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAreaModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <MapPin size={20} color={COLORS.purple} />
                <View>
                  <Text style={styles.modalTitle}>
                    {editingArea ? `Edit Area: ${editingArea.name}` : 'Add New Operational Area'}
                  </Text>
                  <Text style={styles.modalSubtitle}>Configurable Multi-Store Capacity Architecture</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setShowAreaModal(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            {/* City Selector */}
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Belongs to City *</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ flexDirection: 'row', marginTop: 4 }}
              >
                {cities.map((c) => {
                  const cIdStr = c.id || c._id || '';
                  const isSelected = areaCityId === cIdStr;
                  return (
                    <TouchableOpacity
                      key={cIdStr}
                      style={[
                        styles.citySelectChip,
                        isSelected && styles.citySelectChipActive,
                      ]}
                      onPress={() => setAreaCityId(cIdStr)}
                    >
                      <Text
                        style={[
                          styles.citySelectChipText,
                          isSelected && styles.citySelectChipTextActive,
                        ]}
                      >
                        {c.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Area / Micro-Hub Name *</Text>
              <TextInput
                style={styles.formInput}
                placeholder="e.g. Satellite, Vastrapur, Adajan"
                placeholderTextColor={COLORS.textMuted}
                value={areaName}
                onChangeText={(text) => {
                  setAreaName(text);
                  if (!editingArea && !areaCode) {
                    setAreaCode(text.toUpperCase().replace(/\s+/g, '_'));
                  }
                }}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Area Code *</Text>
              <TextInput
                style={styles.formInput}
                placeholder="e.g. SATELLITE, ADAJAN"
                placeholderTextColor={COLORS.textMuted}
                value={areaCode}
                onChangeText={(text) => setAreaCode(text.toUpperCase())}
              />
            </View>

            {/* Max Stores in Area (Multi-Store Capacity) */}
            <View style={styles.formGroup}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.formLabel}>Max Stores in Area *</Text>
                <Text style={{ fontSize: 11, color: COLORS.hotPink, fontWeight: '700' }}>
                  Multi-Store Capacity
                </Text>
              </View>
              <TextInput
                style={styles.formInput}
                placeholder="e.g. 1, 3, 5"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="numeric"
                value={areaMaxStores}
                onChangeText={setAreaMaxStores}
              />
              <Text style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 4 }}>
                ⓘ Allow up to {areaMaxStores || '1'} dark stores to operate in this area. Customer orders are intelligently routed to the best store.
              </Text>
            </View>

            <View style={styles.formRow}>
              <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                <Text style={styles.formLabel}>Delivery SLA (Mins)</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="9"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="numeric"
                  value={areaSla}
                  onChangeText={setAreaSla}
                />
              </View>

              <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
                <Text style={styles.formLabel}>Service Radius (Km)</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="3.5"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="numeric"
                  value={areaRadius}
                  onChangeText={setAreaRadius}
                />
              </View>
            </View>

            <View style={styles.formRow}>
              <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                <Text style={styles.formLabel}>Latitude</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="23.0225"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="numeric"
                  value={areaLat}
                  onChangeText={setAreaLat}
                />
              </View>

              <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
                <Text style={styles.formLabel}>Longitude</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="72.5714"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="numeric"
                  value={areaLng}
                  onChangeText={setAreaLng}
                />
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Pincodes (Comma separated)</Text>
              <TextInput
                style={styles.formInput}
                placeholder="380015, 380054"
                placeholderTextColor={COLORS.textMuted}
                value={areaPincodes}
                onChangeText={setAreaPincodes}
              />
            </View>

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowAreaModal(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleSubmitArea}
                disabled={areaSubmitting}
              >
                {areaSubmitting ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={styles.submitBtnText}>
                    {editingArea ? 'Save Area' : 'Create Area'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL: EDIT DARK STORE ================= */}
      <Modal
        visible={showStoreModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowStoreModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Store size={20} color={COLORS.purple} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle} numberOfLines={1}>
                    Edit Store: {editingStore?.name || 'Dark Store'}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    Operational dark store parameters, GPS coordinates, and credentials
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setShowStoreModal(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 520 }}>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Dark Store Name *</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. Wom Up Chandlodiya - Tragad Dark Store"
                  placeholderTextColor={COLORS.textMuted}
                  value={storeName}
                  onChangeText={setStoreName}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Store Code *</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. STORE-CHANDLODIYA_TRAGAD"
                  placeholderTextColor={COLORS.textMuted}
                  value={storeCode}
                  onChangeText={(text) => setStoreCode(text.toUpperCase())}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Store Login ID / Username</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. womup_chandlodiyatragad"
                  placeholderTextColor={COLORS.textMuted}
                  value={storeLoginId}
                  onChangeText={setStoreLoginId}
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.formRow}>
                <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.formLabel}>Delivery SLA (Mins)</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="9"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="numeric"
                    value={storeSla}
                    onChangeText={setStoreSla}
                  />
                </View>

                <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
                  <Text style={styles.formLabel}>Service Radius (Km)</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="3.5"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="numeric"
                    value={storeRadius}
                    onChangeText={setStoreRadius}
                  />
                </View>
              </View>

              <View style={styles.formRow}>
                <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.formLabel}>GPS Latitude</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="23.1288"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="numeric"
                    value={storeLat}
                    onChangeText={setStoreLat}
                  />
                </View>

                <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
                  <Text style={styles.formLabel}>GPS Longitude</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="72.5507"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="numeric"
                    value={storeLng}
                    onChangeText={setStoreLng}
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Operational Status</Text>
                <View style={styles.statusToggleRow}>
                  <TouchableOpacity
                    style={[
                      styles.statusOption,
                      storeIsActive && styles.statusOptionActive,
                    ]}
                    onPress={() => setStoreIsActive(true)}
                  >
                    <Text
                      style={[
                        styles.statusOptionText,
                        storeIsActive && styles.statusOptionTextActive,
                      ]}
                    >
                      Active
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.statusOption,
                      !storeIsActive && styles.statusOptionInactive,
                    ]}
                    onPress={() => setStoreIsActive(false)}
                  >
                    <Text
                      style={[
                        styles.statusOptionText,
                        !storeIsActive && styles.statusOptionTextInactive,
                      ]}
                    >
                      Inactive
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowStoreModal(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleSubmitStore}
                disabled={storeSubmitting}
              >
                {storeSubmitting ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={styles.submitBtnText}>Save Store</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL: ADD / EDIT PINCODE ================= */}
      <Modal
        visible={showPincodeModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPincodeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Layers size={20} color={COLORS.purple} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>
                    {editingPincode ? `Edit Pincode: ${editingPincode.pincode}` : 'Add New Pincode'}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    Configure serviceability, city mapping, area allocation & dark store
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setShowPincodeModal(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 520 }}>
              {/* Pincode Input */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>PIN Code (6 Digits) *</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. 382481"
                  placeholderTextColor={COLORS.textMuted}
                  value={modalPincode}
                  onChangeText={(text) => setModalPincode(text.replace(/\D/g, '').slice(0, 6))}
                  keyboardType="numeric"
                  maxLength={6}
                />
              </View>

              {/* City Selection */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Select City *</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: 'row' }}>
                  {cities.map((c) => {
                    const cIdStr = c.id || c._id || '';
                    const isSelected = modalCityId === cIdStr;
                    return (
                      <TouchableOpacity
                        key={cIdStr}
                        style={[
                          styles.citySelectChip,
                          isSelected && styles.citySelectChipActive,
                        ]}
                        onPress={() => {
                          setModalCityId(cIdStr);
                          const matchingZones = zones.filter((z) => (z.cityId && z.cityId === cIdStr) || (z.city && z.city === c.name));
                          if (matchingZones.length > 0) {
                            setModalAreaId(matchingZones[0].id || matchingZones[0]._id || '');
                          }
                        }}
                      >
                        <Text
                          style={[
                            styles.citySelectChipText,
                            isSelected && styles.citySelectChipTextActive,
                          ]}
                        >
                          {c.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Area / Zone Selection */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Select Area / Micro-Hub *</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: 'row' }}>
                  {zones
                    .filter((z) => {
                      if (!modalCityId) return true;
                      const selCity = cities.find((c) => c.id === modalCityId || c._id === modalCityId);
                      return (z.cityId && z.cityId === modalCityId) || (selCity && z.city && z.city.toLowerCase() === selCity.name.toLowerCase());
                    })
                    .map((z) => {
                      const zIdStr = z.id || z._id || '';
                      const isSelected = modalAreaId === zIdStr;
                      return (
                        <TouchableOpacity
                          key={zIdStr}
                          style={[
                            styles.citySelectChip,
                            isSelected && styles.citySelectChipActive,
                          ]}
                          onPress={() => setModalAreaId(zIdStr)}
                        >
                          <Text
                            style={[
                              styles.citySelectChipText,
                              isSelected && styles.citySelectChipTextActive,
                            ]}
                          >
                            {z.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                </ScrollView>
              </View>

              {/* Assign Dark Store (Optional) */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Assign Dark Store (Optional)</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: 'row' }}>
                  <TouchableOpacity
                    style={[
                      styles.citySelectChip,
                      !modalStoreId && styles.citySelectChipActive,
                    ]}
                    onPress={() => setModalStoreId('')}
                  >
                    <Text
                      style={[
                        styles.citySelectChipText,
                        !modalStoreId && styles.citySelectChipTextActive,
                      ]}
                    >
                      None / Auto Assign
                    </Text>
                  </TouchableOpacity>
                  {darkStores.map((s: any) => {
                    const sIdStr = s.id || s._id || '';
                    const isSelected = modalStoreId === sIdStr;
                    return (
                      <TouchableOpacity
                        key={sIdStr}
                        style={[
                          styles.citySelectChip,
                          isSelected && styles.citySelectChipActive,
                        ]}
                        onPress={() => setModalStoreId(sIdStr)}
                      >
                        <Text
                          style={[
                            styles.citySelectChipText,
                            isSelected && styles.citySelectChipTextActive,
                          ]}
                        >
                          {s.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Serviceability Status Toggle */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Serviceability Status</Text>
                <View style={styles.statusToggleRow}>
                  <TouchableOpacity
                    style={[
                      styles.statusOption,
                      modalIsActive && styles.statusOptionActive,
                    ]}
                    onPress={() => setModalIsActive(true)}
                  >
                    <CheckCircle2
                      size={14}
                      color={modalIsActive ? COLORS.white : COLORS.textMuted}
                    />
                    <Text
                      style={[
                        styles.statusOptionText,
                        modalIsActive && styles.statusOptionTextActive,
                      ]}
                    >
                      Active (Serviceable)
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.statusOption,
                      !modalIsActive && styles.statusOptionInactive,
                    ]}
                    onPress={() => setModalIsActive(false)}
                  >
                    <AlertCircle
                      size={14}
                      color={!modalIsActive ? COLORS.white : COLORS.textMuted}
                    />
                    <Text
                      style={[
                        styles.statusOptionText,
                        !modalIsActive && styles.statusOptionTextInactive,
                      ]}
                    >
                      Inactive (Disabled)
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowPincodeModal(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleSavePincode}
                disabled={pincodeSubmitting}
              >
                {pincodeSubmitting ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={styles.submitBtnText}>
                    {editingPincode ? 'Update Pincode' : 'Add Pincode'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL: DELETE PINCODE CONFIRMATION ================= */}
      <Modal
        visible={showDeletePincodeModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDeletePincodeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxWidth: 440 }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <View style={[styles.pincodeIconActionBtn, styles.pincodeDeleteActionBtn, { width: 34, height: 34, borderRadius: 8 }]}>
                  <Trash2 size={18} color={COLORS.error} />
                </View>
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[styles.modalTitle, { color: COLORS.error }]}>
                    Delete Pincode: {pincodeToDelete?.pincode}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    Permanent removal from serviceability master
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setShowDeletePincodeModal(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={{ paddingVertical: 14 }}>
              <View style={[styles.pincodeInfoNotice, { backgroundColor: '#FEF2F2', borderColor: '#FEE2E2', marginBottom: 14 }]}>
                <AlertCircle size={16} color={COLORS.error} />
                <Text style={[styles.pincodeInfoNoticeText, { color: '#991B1B' }]}>
                  Are you sure you want to delete PIN code <Text style={{ fontWeight: '800' }}>{pincodeToDelete?.pincode}</Text> ({pincodeToDelete?.areaName})? This will permanently disable customer ordering in this area.
                </Text>
              </View>
              <Text style={{ fontSize: 12, color: COLORS.textMuted, lineHeight: 18 }}>
                🛡️ The system will automatically ensure no active or pending deliveries are assigned before deletion.
              </Text>
            </View>

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowDeletePincodeModal(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.submitBtn, { backgroundColor: COLORS.error }]}
                onPress={handleConfirmDeletePincode}
                disabled={pincodeDeleting}
              >
                {pincodeDeleting ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={styles.submitBtnText}>Delete Pincode</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.cardBackground,
    width: '100%',
  },
  headerBanner: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
    borderBottomLeftRadius: RADIUS.card,
    borderBottomRightRadius: RADIUS.card,
    width: '100%',
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  headerLeftCol: {
    flex: 1,
    marginRight: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.hotPink,
    marginRight: 6,
  },
  liveBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.white,
    letterSpacing: 0.5,
  },
  ruleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(34, 168, 107, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    gap: 4,
  },
  ruleBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: COLORS.success,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.white,
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 11,
    color: COLORS.secondaryText,
    marginTop: 2,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  refreshBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.white,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  kpiCard: {
    flex: 1,
    minWidth: '47%',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  kpiCardPurple: {
    borderColor: 'rgba(131, 100, 230, 0.3)',
  },
  kpiCardEmerald: {
    borderColor: 'rgba(34, 168, 107, 0.3)',
  },
  kpiValue: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.white,
  },
  kpiLabel: {
    fontSize: 9,
    color: COLORS.secondaryText,
    fontWeight: '600',
    marginTop: 2,
    textTransform: 'uppercase',
  },
  tabNavContainer: {
    flexDirection: 'column',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
    backgroundColor: COLORS.cardBackground,
    gap: 8,
  },
  tabNavPills: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    padding: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
    width: '100%',
  },
  tabNavBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 8,
    position: 'relative',
  },
  tabNavBtnActive: {
    backgroundColor: COLORS.navy,
  },
  tabBadge: {
    position: 'absolute',
    top: -5,
    right: 2,
    backgroundColor: '#EF4444',
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    zIndex: 10,
    elevation: 4,
  },
  tabBadgeActive: {
    borderColor: COLORS.navy,
  },
  tabBadgeText: {
    color: '#FFFFFF',
    fontSize: 8.5,
    fontWeight: '800',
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
  tabNavText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  tabNavTextActive: {
    color: COLORS.white,
  },
  actionAddBtn: {
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
    alignSelf: 'stretch',
  },
  actionAddBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  actionAddBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.white,
  },
  searchBarContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: COLORS.cardBackground,
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.input,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    height: 38,
  },
  searchIcon: {
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  filterScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingBottom: 2,
  },
  filterGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  filterLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    marginRight: 2,
  },
  filterChip: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  filterChipTextActive: {
    color: COLORS.white,
    fontWeight: '700',
  },
  mainScroll: {
    flex: 1,
  },
  mainScrollContent: {
    paddingBottom: 130,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 20,
  },
  sectionHeadingRow: {
    marginBottom: 10,
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sectionSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  cardsGrid: {
    flexDirection: 'column',
    gap: 12,
  },
  cityCard: {
    width: '100%',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cityCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cityTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 8,
  },
  cityIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F3F0FA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cityNameText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  cityStateText: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    gap: 4,
  },
  statusBadgeActive: {
    backgroundColor: '#E6F9F0',
  },
  statusBadgeInactive: {
    backgroundColor: '#FDE8E8',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusDotActive: {
    backgroundColor: COLORS.success,
  },
  statusDotInactive: {
    backgroundColor: COLORS.error,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  statusBadgeTextActive: {
    color: COLORS.success,
  },
  statusBadgeTextInactive: {
    color: COLORS.error,
  },
  cityStatsRow: {
    flexDirection: 'row',
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
    paddingVertical: 8,
    marginVertical: 10,
    alignItems: 'center',
  },
  cityStatCol: {
    flex: 1,
    alignItems: 'center',
  },
  cityStatNum: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  cityStatLabel: {
    fontSize: 9,
    color: COLORS.textMuted,
    marginTop: 2,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  cityStatDivider: {
    width: 1,
    height: 20,
    backgroundColor: COLORS.border,
  },
  cityCardActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F0EFF6',
    paddingTop: 10,
  },
  viewAreasBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  viewAreasBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.purple,
  },
  cardIconActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: '#F4F4FA',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  deleteBtn: {
    backgroundColor: '#FDE8E8',
    borderColor: '#FCA5A5',
  },
  areaCard: {
    width: '100%',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  areaCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  areaTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 6,
  },
  areaIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  areaIconAssigned: {
    backgroundColor: '#FEE2E2',
  },
  areaIconPartial: {
    backgroundColor: '#FEF3C7',
  },
  areaIconAvailable: {
    backgroundColor: '#E6F9F0',
  },
  areaNameText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  areaCityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  areaCityText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  areaCodeText: {
    fontSize: 10,
    color: COLORS.textMuted,
  },
  fullPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  fullPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#DC2626',
    letterSpacing: 0.3,
  },
  partialPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  partialPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#D97706',
    letterSpacing: 0.3,
  },
  capacityProgressSection: {
    marginTop: 8,
    marginBottom: 4,
  },
  capacityLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  capacityLabelText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  capacitySlotsText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  capacityBarTrack: {
    height: 5,
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    overflow: 'hidden',
  },
  capacityBarFill: {
    height: '100%',
    borderRadius: 999,
  },
  assignedStoreItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 7,
    borderRadius: 6,
    marginVertical: 3,
  },
  editStoreItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 5,
    marginLeft: 8,
  },
  editStoreItemBtnText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#2563EB',
  },
  addStoreSlotBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 6,
    marginTop: 6,
    alignSelf: 'flex-start',
  },
  addStoreSlotText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
  },
  assignedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F3F0FA',
    borderWidth: 1,
    borderColor: '#E2DCF7',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  assignedPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.purple,
    letterSpacing: 0.3,
  },
  availablePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E6F9F0',
    borderWidth: 1,
    borderColor: '#B9ECCF',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  availablePillText: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.success,
    letterSpacing: 0.3,
  },
  storeInfoBox: {
    borderRadius: 8,
    padding: 10,
    marginVertical: 10,
    borderWidth: 1,
  },
  storeInfoBoxAssigned: {
    backgroundColor: '#F8F6FF',
    borderColor: '#E9E4F5',
  },
  storeInfoBoxAvailable: {
    backgroundColor: '#F0FDF4',
    borderColor: '#DCFCE7',
  },
  assignedStoreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  assignedStoreName: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flex: 1,
  },
  assignedStoreMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  assignedStoreMetaText: {
    fontSize: 11,
    color: COLORS.purple,
    fontWeight: '700',
  },
  availableStorePrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  availableStoreText: {
    fontSize: 11,
    color: COLORS.success,
    fontWeight: '600',
    flex: 1,
  },
  areaMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: '#F0EFF6',
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metricText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  areaCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F0EFF6',
    paddingTop: 8,
    marginTop: 4,
  },
  editAreaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
  },
  editAreaBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  deleteAreaBtn: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: '#FDE8E8',
  },
  deleteAreaBtnDisabled: {
    backgroundColor: '#F3F4F6',
    opacity: 0.4,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 20,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 10,
  },
  emptySub: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 6, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.md,
  },
  modalContent: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '90%',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.card,
    padding: SPACING.md,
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
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    marginBottom: 12,
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  modalSubtitle: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  formGroup: {
    marginBottom: 10,
  },
  formLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  formInput: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.input,
    paddingHorizontal: 12,
    paddingVertical: 7,
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  formRow: {
    flexDirection: 'row',
  },
  statusToggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statusOption: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: RADIUS.input,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
  },
  statusOptionActive: {
    borderColor: COLORS.success,
    backgroundColor: '#E6F9F0',
  },
  statusOptionInactive: {
    borderColor: COLORS.error,
    backgroundColor: '#FDE8E8',
  },
  statusOptionText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  statusOptionTextActive: {
    color: COLORS.success,
    fontWeight: '700',
  },
  statusOptionTextInactive: {
    color: COLORS.error,
    fontWeight: '700',
  },
  citySelectChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.cardBackground,
    marginRight: 6,
  },
  citySelectChipActive: {
    borderColor: COLORS.purple,
    backgroundColor: '#F3F0FA',
  },
  citySelectChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  citySelectChipTextActive: {
    color: COLORS.purple,
    fontWeight: '700',
  },
  modalBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.cardBackground,
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  submitBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.navy,
  },
  submitBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.white,
  },

  /* Pincodes Master Table Styles */
  pincodeInfoNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: RADIUS.card,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
    gap: 10,
  },
  pincodeInfoNoticeText: {
    fontSize: 12,
    color: '#312E81',
    flex: 1,
    lineHeight: 18,
  },
  pincodeTableCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 40,
  },
  pincodeTableWrapper: {
    minWidth: 1100,
  },
  pincodeTableHeader: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  pincodeTh: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  pincodeTableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  pincodeTableRowAlt: {
    backgroundColor: '#FBFBFC',
  },
  pincodeTd: {
    justifyContent: 'center',
  },
  pincodeCodeText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: 0.5,
  },
  pincodeAreaNameText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  pincodeAreaCodeText: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  pincodeCityText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  pincodePolygonBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  pincodePolygonText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#065F46',
  },
  pincodeStoreText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.navy,
  },
  adminPincodeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  adminPincodeBtnActive: {
    borderColor: '#10B981',
    backgroundColor: '#F0FDF4',
  },
  adminPincodeBtnActiveSelected: {
    backgroundColor: '#10B981',
    borderColor: '#059669',
  },
  adminPincodeBtnInactive: {
    borderColor: '#EF4444',
    backgroundColor: '#FEF2F2',
  },
  adminPincodeBtnInactiveSelected: {
    backgroundColor: '#EF4444',
    borderColor: '#DC2626',
  },
  adminPincodeBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  adminPincodeBtnTextActive: {
    color: '#059669',
  },
  adminPincodeBtnTextActiveSelected: {
    color: COLORS.white,
  },
  adminPincodeBtnTextInactive: {
    color: '#DC2626',
  },
  adminPincodeBtnTextInactiveSelected: {
    color: COLORS.white,
  },
  toastBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: 16,
    gap: 8,
  },
  toastSuccessBox: {
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
  },
  toastErrorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#EF4444',
  },
  toastText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  toastSuccessText: {
    color: '#065F46',
  },
  toastErrorText: {
    color: '#991B1B',
  },
  pincodeIconActionBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pincodeDeleteActionBtn: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FEE2E2',
  },
});
