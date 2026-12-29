import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../theme/colors';
import { TYPOGRAPHY } from '../../theme/typography';
import { useApp } from '../../context/AppContext';
import { LocationService, DetectedLocation, ResolvedArea } from '../../services/locationService';
import { api } from '../../services/api';
import { StorageService } from '../../services/storageService';
import { getDynamicAreas, syncAreasFromBackend, AreaOption } from '../../data/areas';
import { LocalShopApi } from '../../local-shop-module/api/localShopApi';

export interface AdminCity {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
  zoneCount: number;
}

export interface AdminArea {
  id: string;
  name: string;
  cityName: string;
  cityId?: string;
  pincode?: string;
  deliveryMinutes: number;
  darkStoreName?: string;
  hubStoreId?: string;
  isActive: boolean;
  latitude?: number;
  longitude?: number;
}

interface CityAreaDropdownModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectArea?: (area: AdminArea) => void;
  currentSelectedCity?: string;
  currentSelectedArea?: string;
}

export const CityAreaDropdownModal: React.FC<CityAreaDropdownModalProps> = ({
  visible,
  onClose,
  onSelectArea,
  currentSelectedCity = 'Ahmedabad',
  currentSelectedArea,
}) => {
  const insets = useSafeAreaInsets();
  const {
    currentCityName,
    setCurrentCityName,
    currentAreaName,
    setCurrentArea,
    setCurrentStore,
    setDeliveryLocation,
    setDeliveryEtaMinutes,
    setIsServiceable,
  } = useApp();

  const [areas, setAreas] = useState<AdminArea[]>(() => {
    const dynamic = getDynamicAreas();
    return dynamic.map((d) => ({
      id: d.id || d.storeId || 'sarkhej',
      name: d.name,
      cityName: d.city || 'Ahmedabad',
      pincode: d.pincode,
      deliveryMinutes: 9,
      darkStoreName: d.storeName || `${d.name} Dark Store`,
      hubStoreId: d.storeId,
      isActive: true,
    }));
  });
  const [loadingAreas, setLoadingAreas] = useState(false);

  const [activeCity, setActiveCity] = useState<string>(
    currentSelectedCity || currentCityName || 'Ahmedabad'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [gpsLocation, setGpsLocation] = useState<DetectedLocation | null>(null);
  const [gpsResolved, setGpsResolved] = useState<ResolvedArea | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [storeCounts, setStoreCounts] = useState<Record<string, number>>({});

  // Fetch real database areas and dark stores whenever modal becomes visible
  useEffect(() => {
    let isMounted = true;
    async function fetchDatabaseAreas() {
      if (!visible) return;
      setLoadingAreas(true);
      try {
        // 1. Fetch live areas from backend MongoDB
        const res = await api.get<any>('/location/areas');
        const rawList = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);

        if (isMounted && rawList.length > 0) {
          // Only include areas that are active and have an active registered dark store
          const mapped: AdminArea[] = rawList
            .filter((a: any) => a && a.isActive !== false)
            .map((a: any) => {
              const storeName =
                a.assignedStore?.storeName ||
                a.darkStore ||
                (a.assignedStores && a.assignedStores[0]?.storeName) ||
                `${a.name} Dark Store`;
              const storeId =
                a.assignedStore?.storeId ||
                a.hubStoreId ||
                (a.assignedStores && a.assignedStores[0]?.storeId);

              const rawMongoId = a._id?.toString ? a._id.toString() : (typeof a._id === 'string' ? a._id : '');
              const resolvedAreaId = /^[a-f\d]{24}$/i.test(rawMongoId)
                ? rawMongoId
                : (a.id || rawMongoId);
              const lat = Number(a.latitude ?? a.centerLat ?? a.center?.lat ?? a.location?.coordinates?.[1]);
              const lng = Number(a.longitude ?? a.centerLng ?? a.center?.lng ?? a.location?.coordinates?.[0]);
              return {
                id: resolvedAreaId,
                name: a.name,
                cityName: a.cityName || a.city || 'Ahmedabad',
                cityId: a.cityId?.toString ? a.cityId.toString() : a.cityId,
                pincode: (Array.isArray(a.pincodes) && a.pincodes[0]) || a.pincode || '',
                deliveryMinutes: a.defaultDeliveryMinutes || 9,
                darkStoreName: storeName,
                hubStoreId: storeId,
                isActive: a.isActive !== false,
                latitude: Number.isFinite(lat) && lat !== 0 ? lat : undefined,
                longitude: Number.isFinite(lng) && lng !== 0 ? lng : undefined,
              };
            });

          if (mapped.length > 0) {
            setAreas(mapped);
            if (mapped[0]?.cityName) {
              setActiveCity((prev) => prev || mapped[0].cityName);
            }
            return;
          }
        }
      } catch (e) {
        console.warn('[CityAreaDropdownModal] Error loading database areas:', e);
      } finally {
        if (isMounted) setLoadingAreas(false);
      }

      // 2. Fallback to synced storage
      try {
        const synced = await syncAreasFromBackend();
        if (isMounted && synced.length > 0) {
          setAreas(
            synced.map((d) => ({
              id: d.id || d.storeId || 'sarkhej',
              name: d.name,
              cityName: d.city || 'Ahmedabad',
              pincode: d.pincode,
              deliveryMinutes: 9,
              darkStoreName: d.storeName,
              hubStoreId: d.storeId,
              isActive: true,
            }))
          );
        }
      } catch (_) {}
    }

    fetchDatabaseAreas();
    return () => {
      isMounted = false;
    };
  }, [visible]);

  useEffect(() => {
    if (visible) {
      const candidate = (currentSelectedCity || currentCityName || 'Ahmedabad').trim();
      const hasMatch = areas.some((a) => a.cityName.toLowerCase() === candidate.toLowerCase());
      setActiveCity(hasMatch ? candidate : (areas[0]?.cityName || 'Ahmedabad'));
      setSearchQuery('');
      // Auto-detect current GPS address in background for display
      detectGpsStatus();
    }
  }, [visible, currentSelectedCity, currentCityName]);

  // Keep activeCity aligned to a real city from areas
  useEffect(() => {
    if (areas.length > 0 && !areas.some((a) => a.cityName.toLowerCase() === activeCity.toLowerCase())) {
      setActiveCity(areas[0].cityName || 'Ahmedabad');
    }
  }, [areas, activeCity]);

  // Fetch local store count per area (within 5km radius)
  useEffect(() => {
    if (!visible || areas.length === 0) return;
    let cancelled = false;
    (async () => {
      const entries = await Promise.all(
        areas.map(async (area) => {
          if (typeof area.latitude !== 'number' || typeof area.longitude !== 'number') {
            return [area.id, 0] as const;
          }
          try {
            const list = await LocalShopApi.getNearbyShops(undefined, undefined, area.latitude, area.longitude, 5);
            return [area.id, Array.isArray(list) ? list.length : 0] as const;
          } catch {
            return [area.id, 0] as const;
          }
        })
      );
      if (!cancelled) {
        const next: Record<string, number> = {};
        for (const [id, cnt] of entries) {
          next[id] = cnt;
        }
        setStoreCounts(next);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible, areas]);

  // Dynamic cities derived exclusively from active database areas
  const adminCities: AdminCity[] = useMemo(() => {
    const cityMap = new Map<string, number>();
    areas.forEach((a) => {
      const c = a.cityName || 'Ahmedabad';
      cityMap.set(c, (cityMap.get(c) || 0) + 1);
    });

    if (cityMap.size === 0) {
      return [{ id: 'ahm', name: 'Ahmedabad', code: 'AHM', isActive: true, zoneCount: 1 }];
    }

    return Array.from(cityMap.entries()).map(([name, count]) => ({
      id: name.toLowerCase(),
      name,
      code: name.substring(0, 3).toUpperCase(),
      isActive: count > 0,
      zoneCount: count,
    }));
  }, [areas]);

  const resolvedActiveCity = useMemo(() => {
    if (areas.some((a) => a.cityName.toLowerCase() === activeCity.toLowerCase())) {
      return activeCity;
    }
    return areas[0]?.cityName || 'Ahmedabad';
  }, [areas, activeCity]);

  // Filtered areas from database for the currently active city or search query
  const filteredAreas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return areas.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.cityName.toLowerCase().includes(q) ||
          (a.pincode && a.pincode.includes(q))
      );
    }
    return areas.filter(
      (a) => a.cityName.toLowerCase() === resolvedActiveCity.toLowerCase()
    );
  }, [areas, resolvedActiveCity, searchQuery]);

  const handleSelectArea = (area: AdminArea) => {
    StorageService.saveItem(StorageService.KEYS.MANUAL_AREA, {
      areaId: area.id || '',
      areaName: area.name,
      cityName: area.cityName,
      pincode: area.pincode || '',
      latitude: area.latitude,
      longitude: area.longitude,
      hubStoreId: area.hubStoreId,
      darkStoreName: area.darkStoreName,
      deliveryMinutes: area.deliveryMinutes,
      ts: Date.now(),
    }).catch(() => {});
    if (onSelectArea) {
      onSelectArea(area);
    }
    setCurrentCityName(area.cityName);
    setCurrentArea(area.id || '', area.name);
    if (area.hubStoreId) {
      setCurrentStore(area.hubStoreId, area.darkStoreName || null);
    }
    setDeliveryLocation(`${area.name}, ${area.cityName}`);
    setDeliveryEtaMinutes(area.deliveryMinutes);
    setIsServiceable(area.isActive);
    onClose();
  };

  const detectGpsStatus = async (): Promise<{ loc: DetectedLocation | null; resolved: ResolvedArea | null }> => {
    setIsDetectingGps(true);
    setGpsError(null);
    try {
      const loc = await LocationService.getCurrentLocation();
      if (loc && typeof loc.latitude === 'number' && typeof loc.longitude === 'number') {
        setGpsLocation(loc);
        const resolved = await LocationService.resolveArea(loc.latitude, loc.longitude, true);
        setGpsResolved(resolved);
        return { loc, resolved };
      } else {
        setGpsError('Unable to detect GPS coordinates. Please allow location access or pick a zone below.');
      }
    } catch (err: any) {
      setGpsError(err?.message || 'Unable to detect GPS coordinates.');
    } finally {
      setIsDetectingGps(false);
    }
    return { loc: null, resolved: null };
  };

  const handleAutoDetect = async () => {
    const { loc, resolved } = await detectGpsStatus();
    if (!loc) return;

    const rName = (resolved?.areaName || '').toLowerCase();
    const rPin = (resolved?.pincode || '').trim();
    const match =
      areas.find((a) => rName && a.name.toLowerCase() === rName) ||
      areas.find((a) => rPin && a.pincode && a.pincode === rPin) ||
      areas.find(
        (a) =>
          rName &&
          (a.name.toLowerCase().includes(rName) || rName.includes(a.name.toLowerCase())),
      );

    // Only auto-select & close if GPS is actually serviceable; otherwise keep modal open so user sees "Not Serviceable" and picks a zone
    if (resolved?.serviceable && match) {
      handleSelectArea({
        ...match,
        latitude: loc.latitude,
        longitude: loc.longitude,
      });
    } else if (resolved?.serviceable && resolved?.areaId) {
      handleSelectArea({
        id: resolved.areaId,
        name: resolved.areaName || loc.areaLandmark || loc.city || 'Current Location',
        cityName: resolved.cityName || loc.city || 'Ahmedabad',
        pincode: resolved.pincode || loc.pincode,
        deliveryMinutes: resolved.deliveryMinutes || 9,
        isActive: true,
        latitude: loc.latitude,
        longitude: loc.longitude,
      });
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <TouchableOpacity
          style={styles.backdropTouch}
          activeOpacity={1}
          onPress={onClose}
        />

        <View style={[styles.bottomSheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          {/* Sheet Handle */}
          <View style={styles.handleBar} />

          {/* Header */}
          <View style={styles.sheetHeader}>
            <View style={styles.headerLeft}>
              <View style={styles.headerIconCircle}>
                <Ionicons name="location" size={20} color="#E11D48" />
              </View>
              <View>
                <Text style={styles.sheetTitle}>Select Delivery City & Zone</Text>
                <Text style={styles.sheetSubtitle}>Admin-verified serviceable areas only</Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityLabel="Close location picker"
            >
              <Ionicons name="close" size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          {/* Search Input */}
          <View style={styles.searchBox}>
            <Ionicons name="search" size={18} color="#94A3B8" style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search area, landmark or pincode..."
              placeholderTextColor="#94A3B8"
              value={searchQuery}
              onChangeText={setSearchQuery}
              clearButtonMode="while-editing"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={16} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>

          {/* Current Device Location Card (matching Customer App) */}
          <View
            style={{
              backgroundColor: gpsResolved?.serviceable ? '#ECFDF5' : gpsLocation ? '#FEF2F2' : '#FFF1F2',
              borderWidth: 1,
              borderColor: gpsResolved?.serviceable ? '#A7F3D0' : gpsLocation ? '#FECACA' : '#FECDD3',
              borderRadius: 16,
              padding: 12,
              marginBottom: 14,
            }}
          >
            <TouchableOpacity
              onPress={handleAutoDetect}
              disabled={isDetectingGps}
              activeOpacity={0.8}
              style={{ flexDirection: 'row', alignItems: 'flex-start' }}
            >
              <View
                style={[
                  styles.gpsIconCircle,
                  {
                    backgroundColor: gpsResolved?.serviceable ? '#DCFCE7' : gpsLocation ? '#FEE2E2' : '#FFFFFF',
                    borderWidth: 1,
                    borderColor: gpsResolved?.serviceable ? '#86EFAC' : gpsLocation ? '#FCA5A5' : '#FECDD3',
                  },
                ]}
              >
                {isDetectingGps ? (
                  <ActivityIndicator size="small" color={gpsResolved?.serviceable ? '#15803D' : '#DC2626'} />
                ) : (
                  <Ionicons
                    name="location-outline"
                    size={18}
                    color={gpsResolved?.serviceable ? '#15803D' : gpsLocation ? '#DC2626' : '#E11D48'}
                  />
                )}
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: '800',
                      color: gpsResolved?.serviceable ? '#14532D' : '#14532D',
                    }}
                  >
                    {gpsLocation ? 'Current Device Location' : 'Use Current Location'}
                  </Text>
                  {gpsLocation ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                        borderRadius: 12,
                        backgroundColor: '#FFFFFF',
                        borderWidth: 1,
                        borderColor: gpsResolved?.serviceable ? '#86EFAC' : '#FCA5A5',
                      }}
                    >
                      <Ionicons
                        name={gpsResolved?.serviceable ? 'checkmark-circle' : 'warning-outline'}
                        size={12}
                        color={gpsResolved?.serviceable ? '#15803D' : '#DC2626'}
                      />
                      <Text
                        style={{
                          fontSize: 10.5,
                          fontWeight: '700',
                          color: gpsResolved?.serviceable ? '#15803D' : '#DC2626',
                        }}
                      >
                        {gpsResolved?.serviceable ? 'Serviceable' : 'Not Serviceable'}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {gpsLocation ? (
                  <>
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '700',
                        color: '#0F172A',
                        marginTop: 4,
                        lineHeight: 17,
                      }}
                      numberOfLines={2}
                    >
                      {gpsLocation.readableAddress || [gpsLocation.areaLandmark, gpsLocation.city, gpsLocation.pincode].filter(Boolean).join(', ')}
                    </Text>
                    <Text style={{ fontSize: 11, color: '#475569', marginTop: 3 }}>
                      Lat: {gpsLocation.latitude.toFixed(4)}, Lng: {gpsLocation.longitude.toFixed(4)}
                    </Text>
                  </>
                ) : (
                  <Text style={styles.gpsSub}>
                    {gpsError || 'Auto-detect GPS coordinates via satellite'}
                  </Text>
                )}
              </View>
            </TouchableOpacity>

            {gpsLocation && !gpsResolved?.serviceable ? (
              <View
                style={{
                  marginTop: 8,
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  borderRadius: 10,
                  backgroundColor: '#FFF5F5',
                  borderWidth: 1,
                  borderColor: '#FECACA',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Ionicons name="alert-circle-outline" size={15} color="#DC2626" />
                <Text style={{ flex: 1, fontSize: 11, fontWeight: '600', color: '#DC2626', lineHeight: 15 }}>
                  Wom Up delivery is not yet available at your GPS location. Please select a zone below.
                </Text>
              </View>
            ) : null}

            <TouchableOpacity
              onPress={handleAutoDetect}
              disabled={isDetectingGps}
              activeOpacity={0.75}
              style={{
                marginTop: 8,
                paddingTop: 8,
                borderTopWidth: 1,
                borderTopColor: gpsResolved?.serviceable ? '#BBF7D0' : '#FECACA',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Ionicons name="sparkles-outline" size={14} color="#15803D" />
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#15803D' }}>
                {isDetectingGps ? 'Detecting GPS...' : 'Redetect GPS'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Admin Cities Selector (Horizontal Tabs) */}
          <Text style={styles.sectionHeaderLabel}>OFFICIAL ADMIN CITIES</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.cityTabsContainer}
          >
            {adminCities.map((city) => {
              const isSelected = resolvedActiveCity.toLowerCase() === city.name.toLowerCase() && !searchQuery;
              return (
                <TouchableOpacity
                  key={city.id}
                  style={[
                    styles.cityTab,
                    isSelected && styles.cityTabSelected,
                    !city.isActive && styles.cityTabDisabled,
                  ]}
                  onPress={() => {
                    if (city.isActive) {
                      setActiveCity(city.name);
                      setSearchQuery('');
                    }
                  }}
                  activeOpacity={city.isActive ? 0.75 : 1}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons
                      name="business"
                      size={15}
                      color={isSelected ? '#FFFFFF' : city.isActive ? '#1E293B' : '#94A3B8'}
                    />
                    <Text
                      style={[
                        styles.cityNameText,
                        isSelected && styles.cityNameSelected,
                        !city.isActive && styles.cityNameDisabled,
                      ]}
                    >
                      {city.name}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.cityBadge,
                      isSelected
                        ? { backgroundColor: 'rgba(255,255,255,0.25)' }
                        : city.isActive
                        ? { backgroundColor: '#F1F5F9' }
                        : { backgroundColor: '#F8FAFC' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.cityBadgeText,
                        isSelected ? { color: '#FFFFFF' } : city.isActive ? { color: '#166534' } : { color: '#94A3B8' },
                      ]}
                    >
                      {city.isActive ? `${city.zoneCount} Zones` : 'Coming Soon'}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Areas List */}
          <View style={styles.areasHeaderRow}>
            <Text style={styles.sectionHeaderLabel}>
              {searchQuery ? `SEARCH RESULTS (${filteredAreas.length})` : `SERVICEABLE AREAS IN ${resolvedActiveCity.toUpperCase()} (${filteredAreas.length})`}
            </Text>
            <Text style={styles.guaranteeTag}>Local Partner Stores</Text>
          </View>

          <ScrollView
            style={styles.areasListScroll}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 16 }}
          >
            {filteredAreas.length > 0 ? (
              filteredAreas.map((area) => {
                const activeAreaName = (currentSelectedArea || currentAreaName || '').trim().toLowerCase();
                const isSelected = Boolean(activeAreaName && activeAreaName === area.name.toLowerCase());

                return (
                  <TouchableOpacity
                    key={area.id}
                    style={[styles.areaCard, isSelected && styles.areaCardSelected]}
                    onPress={() => handleSelectArea(area)}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.areaPinCircle, isSelected && styles.areaPinCircleSelected]}>
                      <Ionicons
                        name="location-sharp"
                        size={18}
                        color={isSelected ? '#FFFFFF' : '#E11D48'}
                      />
                    </View>

                    <View style={styles.areaInfoCol}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Text style={[styles.areaNameText, isSelected && styles.areaNameSelected]}>
                          {area.name}
                        </Text>
                        {area.pincode && (
                          <View style={styles.pincodeBadge}>
                            <Text style={styles.pincodeText}>{area.pincode}</Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.areaMetaRow}>
                        <Ionicons
                          name="storefront-outline"
                          size={12}
                          color={(storeCounts[area.id] ?? 0) > 0 ? '#15803D' : '#64748B'}
                        />
                        <Text
                          style={[
                            styles.etaText,
                            { color: (storeCounts[area.id] ?? 0) > 0 ? '#15803D' : '#64748B' },
                          ]}
                        >
                          {storeCounts[area.id] === undefined
                            ? 'Checking local stores...'
                            : `${storeCounts[area.id]} Local ${storeCounts[area.id] === 1 ? 'Store' : 'Stores'} Available`}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.areaRightAction}>
                      {isSelected ? (
                        <View style={styles.selectedCheckCircle}>
                          <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                        </View>
                      ) : (
                        <View style={styles.selectRadioOuter} />
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })
            ) : (
              <View style={styles.emptyAreaBox}>
                <Ionicons name="alert-circle-outline" size={40} color="#94A3B8" />
                <Text style={styles.emptyAreaTitle}>No Areas Found</Text>
                <Text style={styles.emptyAreaDesc}>
                  Service is currently active across Ahmedabad and Surat. We do not operate in unapproved regions like Mesana.
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  backdropTouch: {
    flex: 1,
  },
  bottomSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    maxHeight: '88%',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 20,
  },
  handleBar: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFE4E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  sheetSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 10 : 6,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
  },
  gpsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  gpsIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#E11D48',
  },
  gpsSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  sectionHeaderLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  cityTabsContainer: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 12,
  },
  cityTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  cityTabSelected: {
    backgroundColor: '#E11D48',
    borderColor: '#E11D48',
    shadowColor: '#E11D48',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  cityTabDisabled: {
    opacity: 0.55,
  },
  cityNameText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  cityNameSelected: {
    color: '#FFFFFF',
  },
  cityNameDisabled: {
    color: '#94A3B8',
  },
  cityBadge: {
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  cityBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  areasHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 8,
  },
  guaranteeTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  areasListScroll: {
    maxHeight: 320,
  },
  areaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  areaCardSelected: {
    borderColor: '#E11D48',
    backgroundColor: '#FFF1F2',
  },
  areaPinCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  areaPinCircleSelected: {
    backgroundColor: '#E11D48',
  },
  areaInfoCol: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  areaNameText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  areaNameSelected: {
    color: '#E11D48',
  },
  pincodeBadge: {
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  pincodeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#475569',
  },
  areaMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
    gap: 4,
  },
  darkStoreText: {
    fontSize: 11,
    color: '#64748B',
    maxWidth: 130,
  },
  metaDot: {
    color: '#94A3B8',
    fontSize: 11,
  },
  etaText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#D97706',
  },
  areaRightAction: {
    marginLeft: 4,
  },
  selectRadioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },
  selectedCheckCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#E11D48',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyAreaBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
  emptyAreaTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
    marginTop: 8,
  },
  emptyAreaDesc: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
});
