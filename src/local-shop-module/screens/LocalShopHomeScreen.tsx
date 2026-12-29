import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  BackHandler,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useApp } from '../../context/AppContext';
import { LocationService } from '../../services/locationService';
import { StorageService } from '../../services/storageService';

// Local Shop Components
import { WomupHeader } from '../components/WomupHeader';
import { UserCoinHero } from '../components/UserCoinHero';
import { SearchBarFilter } from '../components/SearchBarFilter';
import { CategoryHScroll } from '../components/CategoryHScroll';
import { ShopCard } from '../components/ShopCard';
import { LocalBottomNav, LocalTabKey } from '../components/LocalBottomNav';
import { QRScannerModal } from '../components/QRScannerModal';
import { StoreDirectionMapModal } from '../components/StoreDirectionMapModal';

// Sub-screens
import { ShopDetailScreen } from './ShopDetailScreen';
import { CartScreen } from './CartScreen';
import { QRScannerScreen } from './QRScannerScreen';
import { MyCoinWalletScreen } from './MyCoinWalletScreen';
import { MyOrdersScreen } from './MyOrdersScreen';
import { MyProfileScreen } from './MyProfileScreen';
import { CityAreaDropdownModal, AdminArea } from '../../components/common/CityAreaDropdownModal';

// API & Types
import { LocalShopApi } from '../api/localShopApi';
import { LocalVendor, LocalCartItem } from '../types/localShop.types';

const cachedLocalVendors: Record<string, LocalVendor[]> = {};

export const LocalShopHomeScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const {
    setActiveScreen,
    user,
    selectedAddress,
    currentCityName,
    currentAreaName,
    setCurrentCityName,
    setCurrentArea,
    setDeliveryLocation,
    isAuthenticated,
    openAuthPrompt,
  } = useApp();

  // City & Area Modal State
  const [isCityModalVisible, setIsCityModalVisible] = useState(false);

  // Navigation State
  const [activeTab, setActiveTab] = useState<LocalTabKey>('Shops');
  const [currentSubScreen, setCurrentSubScreen] = useState<
    'none' | 'shop_detail' | 'cart' | 'qr_scanner'
  >('none');

  // Shop & Cart State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [manualZoneCoords, setManualZoneCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [manualZoneName, setManualZoneName] = useState<string | null>(null);
  const manualZoneSelectedRef = React.useRef(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number }>({
    lat: 23.0125,
    lng: 72.5082,
  });
  const [coinBalance, setCoinBalance] = useState(2000);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedVendor, setSelectedVendor] = useState<LocalVendor | null>(null);
  const [currentCart, setCurrentCart] = useState<LocalCartItem[]>([]);

  // QR Modal State
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [isOverviewMapVisible, setIsOverviewMapVisible] = useState(false);

  // Determine effective user location: prioritize manual zone selection, then selectedAddress, then device GPS
  const effectiveLat =
    manualZoneCoords?.lat ??
    (typeof selectedAddress?.latitude === 'number' && selectedAddress.latitude !== 0
      ? selectedAddress.latitude
      : userLocation.lat);
  const effectiveLng =
    manualZoneCoords?.lng ??
    (typeof selectedAddress?.longitude === 'number' && selectedAddress.longitude !== 0
      ? selectedAddress.longitude
      : userLocation.lng);

  const cacheKey = `${selectedCategory}|${searchQuery}|${effectiveLat.toFixed(3)}|${effectiveLng.toFixed(3)}|${currentAreaName || ''}`;
  const [vendors, setVendors] = useState<LocalVendor[]>(() => cachedLocalVendors[cacheKey] || []);
  const [isLoading, setIsLoading] = useState<boolean>(() => !cachedLocalVendors[cacheKey]);

  // Restore manually selected zone coords & prevent GPS from overriding manual selection
  useEffect(() => {
    (async () => {
      try {
        const savedManual = await StorageService.getItem<any>(StorageService.KEYS.MANUAL_AREA, null);
        if (savedManual && savedManual.areaName) {
          manualZoneSelectedRef.current = true;
          setManualZoneName(savedManual.areaName);
          if (typeof savedManual.latitude === 'number' && typeof savedManual.longitude === 'number') {
            setManualZoneCoords({ lat: savedManual.latitude, lng: savedManual.longitude });
            setUserLocation({ lat: savedManual.latitude, lng: savedManual.longitude });
          }
          return;
        }
        if (manualZoneSelectedRef.current || manualZoneCoords || currentAreaName) return;
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (manualZoneSelectedRef.current) return;
        if (status === 'granted') {
          const loc = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          if (manualZoneSelectedRef.current) return;
          setUserLocation({
            lat: loc.coords.latitude,
            lng: loc.coords.longitude,
          });
          try {
            const resolved = await LocationService.resolveArea(loc.coords.latitude, loc.coords.longitude, true);
            if (!manualZoneSelectedRef.current && resolved?.areaName) {
              setCurrentCityName(resolved.cityName || 'Ahmedabad');
              setCurrentArea(resolved.areaId || '', resolved.areaName);
              setDeliveryLocation(`${resolved.areaName}, ${resolved.cityName || 'Ahmedabad'}`);
            }
          } catch {}
          return;
        }
        if (selectedAddress?.latitude && selectedAddress?.longitude) {
          setUserLocation({
            lat: selectedAddress.latitude,
            lng: selectedAddress.longitude,
          });
        }
      } catch {
        // Fallback to default coordinates
      }
    })();
  }, [selectedAddress?.latitude, selectedAddress?.longitude]);

  // Load live vendors from MongoDB within 5km radius with real distance calculation
  const loadVendors = async (force = false, overrideLat?: number, overrideLng?: number) => {
    const useLat = overrideLat ?? effectiveLat;
    const useLng = overrideLng ?? effectiveLng;
    const key = `${selectedCategory}|${searchQuery}|${useLat.toFixed(3)}|${useLng.toFixed(3)}|${currentAreaName || ''}`;
    if (!force && cachedLocalVendors[key]) {
      setVendors(cachedLocalVendors[key]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await LocalShopApi.getNearbyShops(
        selectedCategory,
        searchQuery,
        useLat,
        useLng,
        5 // 🚨 Strict 5km Radius
      );
      cachedLocalVendors[key] = data;
      setVendors(data);
      if (data.length > 0 && !selectedVendor) {
        setSelectedVendor(data[0]);
      }
      const balance = await LocalShopApi.getCoinBalance();
      setCoinBalance(balance);
    } catch (err) {
      console.warn('Failed to load live vendors:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadVendors(false);
  }, [selectedCategory, searchQuery, effectiveLat, effectiveLng]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadVendors(true);
    setRefreshing(false);
  };

  // Back to Main Quick-Commerce App Handler
  const handleBackToMainApp = () => {
    setActiveScreen('Blinkit_Home');
  };

  // Hardware Back / Browser Back support
  useEffect(() => {
    const onBackPress = () => {
      if (currentSubScreen !== 'none') {
        setCurrentSubScreen('none');
        return true;
      }
      if (activeTab !== 'Shops') {
        setActiveTab('Shops');
        return true;
      }
      handleBackToMainApp();
      return true;
    };

    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [currentSubScreen, activeTab]);

  const handleSelectTab = (tab: LocalTabKey) => {
    if ((tab === 'My Orders' || tab === 'My Coin' || tab === 'My Profile') && !isAuthenticated) {
      openAuthPrompt('Please sign in or register to access this section.', 'Local Shop');
      return;
    }
    if (tab === 'Shops') {
      setSelectedCategory('');
      setSearchQuery('');
    }
    setActiveTab(tab);
  };

  // User taps "Shop Now >" on a ShopCard
  const handleSelectShop = (vendor: LocalVendor) => {
    setSelectedVendor(vendor);
    setCurrentSubScreen('shop_detail');
  };

  // Open Cart
  const handleOpenCart = (cart: LocalCartItem[]) => {
    if (!isAuthenticated) {
      openAuthPrompt('Please sign in or register to view your cart and place order.', 'Local Shop Cart');
      return;
    }
    setCurrentCart(cart);
    setCurrentSubScreen('cart');
  };

  // Successful checkout from Cart
  const handleOrderSuccess = (orderId: string, earnedCoins: number) => {
    setCoinBalance((prev) => prev + earnedCoins);
    setCurrentCart([]);
    setCurrentSubScreen('none');
    setActiveTab('My Orders');
    Alert.alert(
      'Order Placed Successfully! 🎉',
      `Order ID: ${orderId}\n\nYou earned ${earnedCoins} WOMUP Shopping Coins (Worth ₹${earnedCoins})! View your order in My Orders.`,
      [{ text: 'Great!' }]
    );
  };

  // Sub-screen rendering: ShopDetailScreen
  if (currentSubScreen === 'shop_detail' && selectedVendor) {
    return (
      <ShopDetailScreen
        vendorId={selectedVendor.id}
        initialVendor={selectedVendor}
        customerCoords={{ latitude: effectiveLat, longitude: effectiveLng }}
        customerAddress={
          selectedAddress?.houseFlat
            ? `${selectedAddress.houseFlat}, ${selectedAddress.city}`
            : currentAreaName || 'Your Location'
        }
        onGoBack={() => setCurrentSubScreen('none')}
        onOpenCart={handleOpenCart}
        onScanCounterQR={() => {
          setCurrentSubScreen('qr_scanner');
        }}
      />
    );
  }

  // Sub-screen rendering: CartScreen
  if (currentSubScreen === 'cart') {
    return (
      <CartScreen
        initialCart={currentCart}
        onGoBack={() => setCurrentSubScreen('shop_detail')}
        onOrderSuccess={handleOrderSuccess}
      />
    );
  }

  // Sub-screen rendering: QRScannerScreen (Full Camera Scan)
  if (currentSubScreen === 'qr_scanner') {
    return (
      <QRScannerScreen
        initialVendor={selectedVendor}
        onGoBack={() => setCurrentSubScreen('none')}
        onPaymentSuccess={(earnedCoins, amount, vendorName, coinsUsed, newBalance) => {
          if (typeof newBalance === 'number') {
            setCoinBalance(newBalance);
          } else if (coinsUsed && coinsUsed > 0) {
            setCoinBalance((prev) => Math.max(0, prev - coinsUsed));
          } else if (earnedCoins && earnedCoins > 0) {
            setCoinBalance((prev) => prev + earnedCoins);
          }
          // Authoritative sync from backend
          LocalShopApi.getCoinBalance().then((latest) => {
            if (typeof latest === 'number') setCoinBalance(latest);
          });
          setCurrentSubScreen('none');
          setActiveTab('My Coin');
        }}
        onViewOrders={() => {
          LocalShopApi.getCoinBalance().then((latest) => {
            if (typeof latest === 'number') setCoinBalance(latest);
          });
          setCurrentSubScreen('none');
          setActiveTab('My Orders');
        }}
      />
    );
  }

  const handleOpenDirectScanner = () => {
    if (!isAuthenticated) {
      openAuthPrompt('Please sign in or register to scan shop QR codes and pay.', 'Scan & Pay');
      return;
    }
    setSelectedVendor(null);
    setCurrentSubScreen('qr_scanner');
  };

  // Tab rendering: My Coin Wallet
  if (activeTab === 'My Coin') {
    return (
      <View style={{ flex: 1 }}>
        <MyCoinWalletScreen onGoBack={() => setActiveTab('Shops')} />
        <LocalBottomNav
          currentTab={activeTab}
          onSelectTab={handleSelectTab}
          onOpenScanner={handleOpenDirectScanner}
          onBackToMainApp={handleBackToMainApp}
        />
      </View>
    );
  }

  // Tab rendering: My Orders
  if (activeTab === 'My Orders') {
    return (
      <View style={{ flex: 1 }}>
        <MyOrdersScreen
          onGoBack={() => setActiveTab('Shops')}
          onShopAgain={(vId) => {
            const v = vendors.find((item) => item.id === vId) || vendors[0];
            setSelectedVendor(v);
            setCurrentSubScreen('shop_detail');
          }}
        />
        <LocalBottomNav
          currentTab={activeTab}
          onSelectTab={handleSelectTab}
          onOpenScanner={handleOpenDirectScanner}
          onBackToMainApp={handleBackToMainApp}
        />
      </View>
    );
  }

  // Tab rendering: My Profile
  if (activeTab === 'My Profile') {
    return (
      <View style={{ flex: 1 }}>
        <MyProfileScreen
          coinBalance={coinBalance}
          onGoBack={() => setActiveTab('Shops')}
          onOpenWallet={() => setActiveTab('My Coin')}
        />
        <LocalBottomNav
          currentTab={activeTab}
          onSelectTab={handleSelectTab}
          onOpenScanner={handleOpenDirectScanner}
          onBackToMainApp={handleBackToMainApp}
        />
      </View>
    );
  }

  // Master Screen: Home & Shops Tabs (Pixel-matched with the screenshot!)
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* 1. Header (Logo, Location: Admin-verified City/Area, Real Notifications Popup) */}
      <WomupHeader
        location={manualZoneName || currentAreaName || currentCityName || 'Ahmedabad'}
        onSelectLocation={() => {
          setIsCityModalVisible(true);
        }}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#E11D48']} />
        }
      >
        {/* 2. Hero Section: User Welcome & My Shopping Coin (2,000) */}
        <UserCoinHero
          userName={user?.fullName || 'Customer'}
          userId={user?.referralCode || 'WOM5871'}
          coinBalance={coinBalance}
          userAvatar={user?.avatar}
          onPressProfile={() => {
            setActiveTab('My Profile');
          }}
          onPressCoins={() => {
            setActiveTab('My Coin');
          }}
        />

        {/* 3. Search Bar with Filter and Pink Circle Action */}
        <SearchBarFilter
          value={searchQuery}
          onChangeText={setSearchQuery}
          onFilterPress={() => {
            Alert.alert(
              'Filter Shops',
              'Filter by: Highest Coin % • Distance (Near to Far) • Rating 4.5+'
            );
          }}
          onSubmitSearch={loadVendors}
        />

        {/* 4. Category Horizontal Scroll (Vegetables, Grocery, Medical, Salon, Garments, More) */}
        <CategoryHScroll
          selectedCategory={selectedCategory}
          onSelectCategory={(cat) => setSelectedCategory(cat)}
        />

        {/* 5. Nearby WOMUP Shops Header */}
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleLeft}>
            <Ionicons name="location-sharp" size={20} color="#E11D48" style={{ marginRight: 6 }} />
            <Text style={styles.sectionTitleText}>Nearby Shops</Text>
          </View>

          {/* View on Map Pill Button */}
          <TouchableOpacity
            style={styles.viewOnMapBtn}
            activeOpacity={0.8}
            onPress={() => {
              if (vendors.length > 0) {
                setSelectedVendor(vendors[0]);
                setIsOverviewMapVisible(true);
              } else {
                Alert.alert(
                  'Nearby Stores',
                  `No active partner stores found in ${currentAreaName || currentCityName || 'your area'} within 5km.`
                );
              }
            }}
          >
            <Ionicons name="map-outline" size={14} color="#FFFFFF" style={{ marginRight: 4 }} />
            <Text style={styles.viewOnMapText}>View on Map</Text>
            <Ionicons name="chevron-forward" size={12} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* 6. Vendor Cards List */}
        <View style={styles.vendorList}>
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#E11D48" />
              <Text style={styles.loadingText}>Finding nearby partner stores...</Text>
            </View>
          ) : vendors.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="storefront" size={40} color="#E11D48" />
              </View>
              <Text style={styles.emptyTitle}>No Stores Nearby</Text>
              <Text style={styles.emptyDesc}>
                We couldn't find any local stores online within 5km of your location. Please check back later!
              </Text>
              <TouchableOpacity
                style={styles.emptyRefreshBtn}
                activeOpacity={0.8}
                onPress={onRefresh}
              >
                <Ionicons name="refresh" size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.emptyRefreshBtnText}>Refresh Stores</Text>
              </TouchableOpacity>
            </View>
          ) : (
            vendors.map((vendor) => (
              <ShopCard
                key={vendor.id}
                vendor={vendor}
                onPressShop={handleSelectShop}
              />
            ))
          )}
        </View>
      </ScrollView>

      {/* 7. Bottom Navigation (Shops, My Orders, Scan, My Coin, My Profile, App) */}
      <LocalBottomNav
        currentTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenScanner={handleOpenDirectScanner}
        onBackToMainApp={handleBackToMainApp}
      />

      {/* In-Store QR Counter Payment Modal */}
      <QRScannerModal
        visible={isQRModalOpen}
        vendor={selectedVendor}
        onClose={() => setIsQRModalOpen(false)}
        onPaymentSuccess={(earnedCoins) => {
          setCoinBalance((prev) => prev + earnedCoins);
        }}
      />

      {/* Official Admin City & Delivery Zone Dropdown Modal */}
      <CityAreaDropdownModal
        visible={isCityModalVisible}
        onClose={() => setIsCityModalVisible(false)}
        currentSelectedCity={currentCityName || 'Ahmedabad'}
        currentSelectedArea={manualZoneName || currentAreaName || undefined}
        onSelectArea={async (area: AdminArea) => {
          manualZoneSelectedRef.current = true;
          setManualZoneName(area.name);
          let nextLat = area.latitude;
          let nextLng = area.longitude;
          if ((!nextLat || !nextLng) && area.pincode) {
            try {
              const geo = await (LocationService as any).geocodeAddress?.(`${area.name}, ${area.pincode}, ${area.cityName}`);
              if (geo?.latitude && geo?.longitude) {
                nextLat = geo.latitude;
                nextLng = geo.longitude;
              }
            } catch {}
          }
          if (nextLat && nextLng) {
            setManualZoneCoords({ lat: nextLat, lng: nextLng });
            setUserLocation({ lat: nextLat, lng: nextLng });
          } else {
            loadVendors(true);
          }
        }}
      />
      {/* In-App Store Directions Map Modal */}
      {selectedVendor && (
        <StoreDirectionMapModal
          visible={isOverviewMapVisible}
          onClose={() => setIsOverviewMapVisible(false)}
          storeName={selectedVendor.name || selectedVendor.storeName || 'Partner Store'}
          storeAddress={selectedVendor.address}
          storeCoords={{
            latitude: selectedVendor.latitude || (selectedVendor.coordinates?.coordinates?.[1] ?? 23.0195),
            longitude: selectedVendor.longitude || (selectedVendor.coordinates?.coordinates?.[0] ?? 72.5180),
          }}
          customerCoords={{ latitude: effectiveLat, longitude: effectiveLng }}
          customerAddress={
            selectedAddress?.houseFlat
              ? `${selectedAddress.houseFlat}, ${selectedAddress.city}`
              : currentAreaName || 'Your Location'
          }
          distanceKm={selectedVendor.distanceKm}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingBottom: 80,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
  },
  sectionTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionTitleText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
  },
  viewOnMapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E11D48',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    shadowColor: '#E11D48',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  viewOnMapText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  vendorList: {
    paddingHorizontal: 14,
    paddingTop: 4,
  },
  loadingContainer: {
    paddingVertical: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  emptyState: {
    paddingVertical: 48,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FECDD3',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1E293B',
    marginTop: 14,
  },
  emptyDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
    maxWidth: 280,
  },
  emptyRefreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E11D48',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 24,
    marginTop: 18,
    shadowColor: '#E11D48',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  emptyRefreshBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
