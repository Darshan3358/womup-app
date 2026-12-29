import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Platform, BackHandler } from 'react-native';
import {
  Product,
  CartItem,
  Order,
  UserProfile,
  Address,
  FilterSortState,
  ScreenId,
  BlinkitProduct,
} from '../types';
import { INITIAL_USER, INITIAL_ADDRESS, AuthService } from '../services/authService';
import { CartService, CartSummary } from '../services/cartService';
import { StorageService } from '../services/storageService';
import { ProductService } from '../services/productService';
import { OrderService } from '../services/orderService';
import { AddressService } from '../services/addressService';
import { LocationService } from '../services/locationService';
import { api } from '../services/api';
import { getAndCacheInstallReferrer, getCachedReferralCode } from '../utils/installReferrer';
import io, { Socket } from 'socket.io-client';
import { matchAreaByName, syncAreasFromBackend } from '../data/areas';

export interface BlinkitCartEntry {
  product: BlinkitProduct;
  quantity: number;
}

export const mapProductToBlinkit = (p: Product): BlinkitProduct => ({
  id: p.id || (p as any)._id || (p as any).productId || '',
  name: p.name,
  brand: p.brand,
  category: p.categoryId,
  packSize: p.quantityLabel || '1 unit',
  sellingPrice: p.sellingPrice,
  mrp: p.mrp,
  discountBadge: p.discountPercent > 0 ? `${p.discountPercent}% OFF` : undefined,
  deliveryMinutes: p.deliveryMinutes || 9,
  rating: p.rating || 4.8,
  reviewCount: p.reviewCount || 120,
  stockUrgency:
    typeof p.stock === 'number' && p.stock > 0 && p.stock <= 5
      ? `Hurry! Only ${p.stock} left`
      : typeof p.stock === 'number' && p.stock > 5 && p.stock < 10
      ? `Only ${p.stock} left`
      : undefined,
  stock: typeof p.stock === 'number' ? Math.max(0, p.stock) : 100,
  imageUrl: p.imageUrl || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&q=80',
  galleryImages: [p.imageUrl || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&q=80'],
  specifications: p.specifications || {},
  variants: p.variants || [],
  selectedVariantId: (p as any).selectedVariantId,
});

export const mapBlinkitToProduct = (bp: BlinkitProduct): Product => ({
  id: bp.id,
  name: bp.name,
  brand: bp.brand,
  categoryId: bp.category,
  quantityLabel: bp.packSize || '1 unit',
  sellingPrice: bp.sellingPrice,
  mrp: bp.mrp,
  discountPercent:
    bp.mrp > bp.sellingPrice
      ? Math.round(((bp.mrp - bp.sellingPrice) / bp.mrp) * 100)
      : 0,
  shoppingCoins: 10,
  rating: bp.rating || 4.8,
  reviewCount: bp.reviewCount || 100,
  stock: typeof bp.stock === 'number' ? Math.max(0, bp.stock) : 100,
  deliveryMinutes: bp.deliveryMinutes || 9,
  description: bp.description || `${bp.name} - Fresh everyday essential`,
  imageUrl: bp.imageUrl || (bp.galleryImages && bp.galleryImages[0]) || '',
  variants: bp.variants || [],
  specifications: bp.specifications || {},
  selectedVariantId: (bp as any).selectedVariantId,
} as Product);

export const getCartKey = (productId: string, variantId?: string | null): string => {
  const pId = String(productId || '').trim();
  const vId = variantId ? String(variantId).trim() : '';
  return vId ? `${pId}_${vId}` : pId;
};

export const formatCartAuditLog = (
  tag: string,
  items: Array<{
    productId?: string;
    variantId?: string;
    productName?: string;
    quantity?: number;
    sellingPrice?: number;
    mrp?: number;
    canonicalCartKey?: string;
  }>
) => {
  console.log(`[CART_AUDIT] ===== ${tag} (total items: ${items.length}) =====`);
  items.forEach((item, index) => {
    console.log(
      `[CART_AUDIT] #${index + 1} | ${item.productId || 'NONE'} | ${item.variantId || 'NONE'} | ${item.productName || 'UNKNOWN'} | qty: ${item.quantity ?? 0} | sp: ₹${item.sellingPrice ?? 0} | mrp: ₹${item.mrp ?? 0} | key: ${item.canonicalCartKey || 'NONE'}`
    );
  });
  console.log(`[CART_AUDIT] ==========================================`);
};

const DEFAULT_FALLBACK_PRODUCT: Product = {
  id: 'prod_default',
  name: 'Loading Products...',
  brand: 'Womup',
  categoryId: 'cooking',
  quantityLabel: '1 unit',
  mrp: 100,
  sellingPrice: 90,
  discountPercent: 10,
  shoppingCoins: 10,
  rating: 4.8,
  reviewCount: 50,
  stock: 100,
  deliveryMinutes: 15,
  description: 'Fresh quality products delivered directly to you.',
  imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&q=80',
};

interface AppContextType {
  // Current screen for jumper & fallback navigation
  activeScreen: ScreenId;
  setActiveScreen: (screen: ScreenId) => void;
  goBack: () => void;
  canGoBack: boolean;

  // Auth & Profile
  user: UserProfile;
  setUser: React.Dispatch<React.SetStateAction<UserProfile>>;
  selectedAddress: Address;
  selectedAddressId: string | null;
  selectedAddressSource: 'SAVED' | 'GPS';
  setSelectedAddress: (address: Address) => void;
  setActiveDeliveryAddress: (address: Address) => Promise<void>;
  setActiveGpsLocation: (loc: any) => Promise<void>;
  addAddress: (address: Address) => void;

  // Cart
  cart: CartItem[];
  cartCount: number;
  addToCart: (product: Product, variantId?: string) => void;
  removeFromCart: (productId: string, variantId?: string) => void;
  updateQuantity: (productId: string, delta: number, variantId?: string) => void;
  clearCart: () => void;
  cartSummary: CartSummary;
  syncCartFromSummary: (cartSummary: any) => void;

  // Shopping Coins
  appliedCoins: number;
  setAppliedCoins: (coins: number) => void;

  // Orders
  orders: Order[];
  currentOrder: Order | null;
  setCurrentOrder: (order: Order | null) => void;
  placeOrder: (paymentMethod: string, options?: { tip?: number; deliveryInstructions?: string; walletDeduction?: number; deliveryFee?: number; coinsDeduction?: number }) => Promise<Order>;

  // Product Selection for Details / Listing
  selectedProduct: Product;
  setSelectedProduct: (product: Product) => void;
  selectedCategoryId: string;
  setSelectedCategoryId: (categoryId: string) => void;
  selectedCategoryIds: string[];
  setSelectedCategoryIds: (categoryIds: string[]) => void;
  selectedCategoryName: string;
  setSelectedCategoryName: (name: string) => void;
  navigateToProductListing: (title: string, categoryIds: string[]) => void;

  // Search & Filters
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  isVoiceSearchActive: boolean;
  setIsVoiceSearchActive: (active: boolean) => void;
  filters: FilterSortState;
  setFilters: (filters: FilterSortState) => void;
  resetFilters: () => void;

  // Dev screen jumper modal visibility
  isJumperVisible: boolean;
  setJumperVisible: (visible: boolean) => void;

  // --- Blinkit Specific Extensions ---
  walletBalance: number;
  setWalletBalance: React.Dispatch<React.SetStateAction<number>>;
  addWalletBalance: (amount: number) => void;
  hideSensitiveItems: boolean;
  setHideSensitiveItems: (value: boolean) => void;
  appearance: 'LIGHT' | 'DARK' | 'SYSTEM';
  setAppearance: (value: 'LIGHT' | 'DARK' | 'SYSTEM') => void;
  deliveryLocation: string;
  setDeliveryLocation: (location: string) => void;
  isLocationModalVisible: boolean;
  setLocationModalVisible: (visible: boolean) => void;
  isDistrictModalVisible: boolean;
  setDistrictModalVisible: (visible: boolean) => void;

  // Blinkit Cart
  blinkitCart: Record<string, BlinkitCartEntry>;
  blinkitCartList: BlinkitCartEntry[];
  blinkitCartCount: number;
  blinkitCartTotal: number;
  blinkitMrpTotal: number;
  updateBlinkitQty: (product: BlinkitProduct, delta: number, variantId?: string) => void;
  getBlinkitQty: (productId: string, variantId?: string) => number;
  clearBlinkitCart: () => void;
  appliedCoupon: string | null;
  couponDiscount: number;
  applyCoupon: (code: string) => boolean;
  removeCoupon: () => void;

  // Blinkit PDP product
  selectedBlinkitProduct: BlinkitProduct;
  setSelectedBlinkitProduct: (product: BlinkitProduct) => void;

  // Wishlist
  wishlist: BlinkitProduct[];
  toggleWishlist: (product: BlinkitProduct) => void;
  isInWishlist: (productId: string) => boolean;
  clearWishlist: () => void;

  // Delivery Area & Dark Store Resolution
  currentAreaId: string | null;
  currentAreaName: string | null;
  currentStoreId: string | null;
  currentStoreName: string | null;
  isServiceable: boolean | null;
  setIsServiceable: (serviceable: boolean | null) => void;
  deliveryEtaMinutes: number | null;
  setDeliveryEtaMinutes: (minutes: number | null) => void;
  setCurrentArea: (areaId: string, areaName: string) => void;
  setCurrentStore: (storeId: string | null, storeName: string | null) => void;
  catalogVersion: number;
  locationError: string | null;
  setLocationError: (error: string | null) => void;

  // Onboarding & Auth State
  isAuthenticated: boolean;
  handleOnboardingSkip: () => void;
  authVerificationId: string | null;
  setAuthVerificationId: (id: string | null) => void;
  tempRegistration: {
    firstName?: string;
    surname?: string;
    fullName: string;
    email: string;
    phone?: string;
    referralCode?: string;
    preferredCityId?: string;
    preferredCityName?: string;
    pincode?: string;
    city?: string;
    fullNameAsPerAadhaar?: string;
    sponsorCode?: string;
  };
  setTempRegistration: (data: {
    firstName?: string;
    surname?: string;
    fullName: string;
    email: string;
    phone?: string;
    referralCode?: string;
    preferredCityId?: string;
    preferredCityName?: string;
    pincode?: string;
    city?: string;
    fullNameAsPerAadhaar?: string;
    sponsorCode?: string;
  }) => void;
  logout: () => Promise<void>;

  // Delivery City
  currentCityName: string | null;
  setCurrentCityName: (name: string | null) => void;
  currentCityId: string | null;
  setCurrentCityId: (id: string | null) => void;

  // Real-time Cross-device Checkout Synchronization
  liveCheckoutState: {
    paymentMethod?: 'UPI' | 'COD' | 'CARD';
    tip?: number;
    deliveryInstruction?: string;
    useCoins?: boolean;
    selectedAddressType?: 'CURRENT_GPS' | 'SAVED';
    addressId?: string;
    recipientName?: string;
    phoneNumber?: string;
    houseFlat?: string;
    street?: string;
    areaLandmark?: string;
    pincode?: string;
    couponCode?: string;
  };
  emitCheckoutChange: (payload: any) => void;

  // Guest Activity Auth Guard Modal
  isAuthPromptVisible: boolean;
  authPromptMessage: string;
  authPromptActionName: string;
  openAuthPrompt: (message?: string, actionName?: string) => void;
  closeAuthPrompt: () => void;
  requestLocationPermissionAndDetect: () => Promise<void>;
}

const DEFAULT_FILTERS: FilterSortState = {
  sortBy: 'popularity',
  priceRange: [0, 2000],
  inStockOnly: false,
};

const TAB_SCREENS: ScreenId[] = [
  'Blinkit_Home',
  'Blinkit_OrderAgain',
  'Blinkit_Categories',
  'C12_Home',
  'C13_Category',
  'C19_Cart',
  'C25_OrderHistory',
  'C26_Account',
];

const ONBOARDING_PREVIOUS: Record<string, ScreenId> = {
  C03_Onboarding2: 'C02_Onboarding1',
  C04_Onboarding3: 'C03_Onboarding2',
  C05_Onboarding4: 'C04_Onboarding3',
  C06_MobileNumber: 'C05_Onboarding4',
  C07_OtpVerification: 'C06_MobileNumber',
  C08_CreateAccount: 'C07_OtpVerification',
  C09_ReferralCode: 'C08_CreateAccount',
  C10_LocationPermission: 'C09_ReferralCode',
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Navigation State
  const [activeScreen, setActiveScreenState] = useState<ScreenId>('C01_Splash');
  const [history, setHistory] = useState<ScreenId[]>(['C01_Splash']);

  // Onboarding & Auth State
  const [authVerificationId, setAuthVerificationIdState] = useState<string | null>(null);
  const setAuthVerificationId = useCallback((id: string | null) => {
    setAuthVerificationIdState(id);
    if (id) {
      StorageService.saveItem(StorageService.KEYS.AUTH_VERIFICATION_ID, id);
    } else {
      StorageService.removeItem(StorageService.KEYS.AUTH_VERIFICATION_ID);
    }
  }, []);
  const [tempRegistration, setTempRegistration] = useState<{
    firstName?: string;
    surname?: string;
    fullName: string;
    email: string;
    phone?: string;
    referralCode?: string;
    preferredCityId?: string;
    preferredCityName?: string;
    pincode?: string;
    city?: string;
    fullNameAsPerAadhaar?: string;
    sponsorCode?: string;
  }>({
    firstName: '',
    surname: '',
    fullName: '',
    email: '',
    phone: '',
    referralCode: '',
    preferredCityId: undefined,
    preferredCityName: 'Ahmedabad',
    pincode: '',
    city: 'Ahmedabad',
    fullNameAsPerAadhaar: '',
    sponsorCode: '',
  });

  // User Profile
  const [user, setUser] = useState<UserProfile>(INITIAL_USER);
  const [selectedAddress, setSelectedAddressState] = useState<Address>(INITIAL_ADDRESS);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [selectedAddressSource, setSelectedAddressSource] = useState<'SAVED' | 'GPS'>('SAVED');
  const selectedAddressSourceRef = useRef<'SAVED' | 'GPS'>('SAVED');
  const selectedAddressRef = useRef<Address>(INITIAL_ADDRESS);
  selectedAddressSourceRef.current = selectedAddressSource;
  selectedAddressRef.current = selectedAddress;
  const activeSelectionEpochRef = useRef<number>(0);

  const setSelectedAddress = useCallback((addr: Address) => {
    setSelectedAddressState(addr);
    const id = addr?.id || (addr as any)?._id || null;
    setSelectedAddressId(id);
    if (addr?.type === 'Current' && (!id || id.startsWith('current_'))) {
      setSelectedAddressSource('GPS');
    } else {
      setSelectedAddressSource('SAVED');
    }
    if (addr) {
      StorageService.saveItem(StorageService.KEYS.SELECTED_ADDRESS, addr);
      // Auto-resolve area & serviceability if this is a saved address with location data
      if (addr.type !== 'Current') {
        let targetLat = typeof addr.latitude === 'number' && !isNaN(addr.latitude) ? addr.latitude : undefined;
        let targetLng = typeof addr.longitude === 'number' && !isNaN(addr.longitude) ? addr.longitude : undefined;
        if (targetLat === undefined || targetLng === undefined) {
          const matched = matchAreaByName(addr.areaLandmark || addr.street || addr.houseFlat || addr.city);
          if (matched) {
            targetLat = matched.lat;
            targetLng = matched.lng;
          }
        }
        if (targetLat !== undefined && targetLng !== undefined) {
          LocationService.resolveArea(targetLat, targetLng, false).then((res) => {
            if (res && (res.serviceable || (res.areaId && res.storeId))) {
              ProductService.clearHomeCache(true);
              setCurrentAreaId(res.areaId);
              setCurrentAreaName(res.areaName);
              setCurrentCityName(res.city || 'Ahmedabad');
              setCurrentStoreId(res.storeId || null);
              setCurrentStoreName(res.storeName || null);
              setIsServiceable(true);
              if (res.deliveryMinutes) {
                setDeliveryEtaMinutes(res.deliveryMinutes);
              }
              setCatalogVersion((v) => v + 1);
            }
          }).catch(() => {});
        }
      }
    }
  }, []);

  const setActiveDeliveryAddress = useCallback(async (address: Address) => {
    const epoch = ++activeSelectionEpochRef.current;
    const addrId = address.id || (address as any)._id || null;

    // Ensure valid coordinates
    let targetLat = typeof address.latitude === 'number' && !isNaN(address.latitude) ? address.latitude : undefined;
    let targetLng = typeof address.longitude === 'number' && !isNaN(address.longitude) ? address.longitude : undefined;

    // Check if the address specifies a known area; only set IDs optimistically if they are real MongoDB ObjectIds
    const matchedArea = matchAreaByName(address.areaLandmark || address.street || address.houseFlat || address.city);
    if (matchedArea) {
      if (isValidMongoId(matchedArea.id)) {
        setCurrentAreaId(matchedArea.id!);
      }
      setCurrentAreaName(matchedArea.name);
      setCurrentCityName(matchedArea.city || 'Ahmedabad');
      if (isValidMongoId(matchedArea.storeId)) {
        setCurrentStoreId(matchedArea.storeId!);
      } else {
        setCurrentStoreId(null);
      }
      setCurrentStoreName(matchedArea.storeName || `Wom Up ${matchedArea.name} Dark Store`);
      setIsServiceable(true);
      setDeliveryEtaMinutes(9);

      if (targetLat === undefined || targetLng === undefined) {
        targetLat = matchedArea.lat;
        targetLng = matchedArea.lng;
      } else {
        const dLat = (targetLat - matchedArea.lat) * 111;
        const dLng = (targetLng - matchedArea.lng) * 111 * Math.cos((matchedArea.lat * Math.PI) / 180);
        const distKm = Math.sqrt(dLat * dLat + dLng * dLng);
        if (distKm > 6.0) {
          targetLat = matchedArea.lat;
          targetLng = matchedArea.lng;
        }
      }
    } else if (targetLat === undefined || targetLng === undefined) {
      const queryStr = `${address.houseFlat || ''} ${address.street || ''} ${address.areaLandmark || ''} ${address.city || ''}`;
      const matched = matchAreaByName(queryStr);
      if (matched) {
        if (isValidMongoId(matched.id)) {
          setCurrentAreaId(matched.id!);
        }
        setCurrentAreaName(matched.name);
        setCurrentCityName(matched.city || 'Ahmedabad');
        setCurrentStoreId(isValidMongoId(matched.storeId) ? matched.storeId! : null);
        setCurrentStoreName(matched.storeName || `Wom Up ${matched.name} Dark Store`);
        setIsServiceable(true);
        setDeliveryEtaMinutes(9);
        targetLat = matched.lat;
        targetLng = matched.lng;
      }
    }

    CartService.clearCache();
    ProductService.clearHomeCache(true);

    const normalized: Address = {
      ...address,
      id: addrId || `addr_${Date.now()}`,
      latitude: targetLat,
      longitude: targetLng,
    };

    const shortLabel = normalized.houseFlat || normalized.street || normalized.areaLandmark || normalized.city;
    const displayLabel = `${normalized.type || 'Home'} — ${shortLabel}`;

    // 1. Authoritative state transition
    setSelectedAddressState(normalized);
    setSelectedAddressId(addrId);
    setSelectedAddressSource('SAVED');
    setLocationError(null);
    setDeliveryLocation(displayLabel);

    await StorageService.saveItem(StorageService.KEYS.SELECTED_ADDRESS, {
      ...normalized,
      _selectedAddressId: addrId,
      _selectedSource: 'SAVED',
    });

    // 2. Resolve delivery area and eligible dark store
    if (targetLat !== undefined && targetLng !== undefined) {
      LocationService.clearCache();
      try {
        const area = await LocationService.resolveArea(targetLat, targetLng, true);
        if (epoch !== activeSelectionEpochRef.current) {
          console.warn(`[AppContext] Stale resolveArea dropped for epoch ${epoch} (current is ${activeSelectionEpochRef.current})`);
          return;
        }

        if (area) {
          ProductService.clearHomeCache(true);
          setCurrentAreaId(area.areaId);
          setCurrentAreaName(area.areaName);
          setCurrentCityName(area.city || user.preferredCityName || 'Ahmedabad');
          setCurrentStoreId(area.storeId || null);
          setCurrentStoreName(area.storeName || null);
          const isSrv = area.serviceable === true || Boolean(area.areaId && area.storeId);
          setIsServiceable(isSrv);
          setDeliveryEtaMinutes(area.deliveryMinutes || 9);
          setCatalogVersion((v) => v + 1);

          // Refresh products catalog for this new area and store
          try {
            const liveProducts = await ProductService.fetchProducts({
              areaId: area.areaId,
              storeId: area.storeId,
            });
            if (epoch === activeSelectionEpochRef.current && liveProducts && liveProducts.length > 0) {
              setSelectedProduct(liveProducts[0]);
              setSelectedBlinkitProduct(mapProductToBlinkit(liveProducts[0]));
            }
          } catch (pErr) {
            console.warn('[AppContext] Failed to refresh products for resolved area:', pErr);
          }
        }
      } catch (err) {
        console.error('[AppContext] Error resolving area for saved address:', err);
      }
    }
  }, [user.preferredCityName]);

  const setActiveGpsLocation = useCallback(async (loc: any) => {
    if (!loc) return;
    const epoch = ++activeSelectionEpochRef.current;

    const fullReadable = loc.readableAddress || loc.shortAddress || 'Current GPS Location';
    const shortLabel = loc.shortAddress || loc.readableAddress;
    const displayLabel = fullReadable;

    const addressObj: Address = {
      id: `current_${Date.now()}`,
      type: 'Current' as const,
      fullName: user.fullName || 'Customer',
      phoneNumber: user.phoneNumber || '',
      houseFlat: loc.street || loc.readableAddress || 'Current GPS Location',
      areaLandmark: loc.areaLandmark || loc.shortAddress || '',
      city: loc.city || '',
      pincode: loc.pincode || '',
      latitude: loc.latitude,
      longitude: loc.longitude,
      isDefault: true,
      readableAddress: fullReadable,
      shortAddress: shortLabel,
    };

    setSelectedAddressState(addressObj);
    setSelectedAddressId(addressObj.id);
    setSelectedAddressSource('GPS');
    setLocationError(null);
    setDeliveryLocation(displayLabel);

    await StorageService.saveItem(StorageService.KEYS.SELECTED_ADDRESS, {
      ...addressObj,
      _selectedAddressId: addressObj.id,
      _selectedSource: 'GPS',
    });

    LocationService.clearCache();
    ProductService.clearHomeCache(true);

    try {
      const area = await LocationService.resolveArea(loc.latitude, loc.longitude, true);
      if (epoch !== activeSelectionEpochRef.current) {
        console.warn(`[AppContext] Stale GPS resolveArea dropped for epoch ${epoch}`);
        return;
      }

      if (area) {
        ProductService.clearHomeCache(true);
        setCurrentAreaId(area.areaId || null);
        setCurrentAreaName(area.areaName || null);
        setCurrentCityName(area.city || null);
        setCurrentStoreId(area.storeId || null);
        setCurrentStoreName(area.storeName || null);
        const isSrv = area.serviceable === true;
        setIsServiceable(isSrv);
        setDeliveryEtaMinutes(isSrv ? (area.deliveryMinutes || null) : null);
        setCatalogVersion((v) => v + 1);

        try {
          const liveProducts = await ProductService.fetchProducts({
            areaId: area.areaId,
            storeId: area.storeId,
          });
          if (epoch === activeSelectionEpochRef.current && liveProducts && liveProducts.length > 0) {
            setSelectedProduct(liveProducts[0]);
            setSelectedBlinkitProduct(mapProductToBlinkit(liveProducts[0]));
          }
        } catch (pErr) {
          console.warn('[AppContext] Failed to refresh products for GPS area:', pErr);
        }
      } else {
        setCurrentAreaId(null);
        setCurrentAreaName(null);
        setCurrentStoreId(null);
        setCurrentStoreName(null);
        setIsServiceable(false);
        setDeliveryEtaMinutes(null);
      }
    } catch (err) {
      console.error('[AppContext] Error resolving area for GPS:', err);
      setIsServiceable(false);
      setDeliveryEtaMinutes(null);
    }
  }, [user.fullName, user.phoneNumber, user.preferredCityName]);

  // Delivery Area, City & Dark Store Resolution
  const [currentAreaId, setCurrentAreaId] = useState<string | null>(null);
  const [currentAreaName, setCurrentAreaName] = useState<string | null>(null);
  const [currentCityName, setCurrentCityName] = useState<string | null>(null);
  const [currentCityId, setCurrentCityId] = useState<string | null>(null);
  const [currentStoreId, setCurrentStoreId] = useState<string | null>(null);
  const [currentStoreName, setCurrentStoreName] = useState<string | null>(null);
  const [isServiceable, setIsServiceable] = useState<boolean | null>(null);
  const [deliveryEtaMinutes, setDeliveryEtaMinutes] = useState<number | null>(null);
  const [catalogVersion, setCatalogVersion] = useState<number>(0);
  const [locationError, setLocationError] = useState<string | null>(
    'Device location is unavailable. Please check system location services.'
  );

  // Cross-device live checkout synchronization
  const [liveCheckoutState, setLiveCheckoutState] = useState<{
    paymentMethod?: 'UPI' | 'COD' | 'CARD';
    tip?: number;
    deliveryInstruction?: string;
    useCoins?: boolean;
    selectedAddressType?: 'CURRENT_GPS' | 'SAVED';
    addressId?: string;
    recipientName?: string;
    phoneNumber?: string;
    houseFlat?: string;
    street?: string;
    areaLandmark?: string;
    pincode?: string;
    couponCode?: string;
  }>({});

  const emitCheckoutChange = useCallback((payload: any) => {
    if (syncSocketRef.current) {
      syncSocketRef.current.emit('checkout_changed', payload);
    }
  }, []);

  const isValidMongoId = (id: string | null | undefined): boolean => {
    if (!id) return false;
    return /^[a-f\d]{24}$/i.test(id);
  };

  const setCurrentArea = (areaId: string, areaName: string) => {
    activeSelectionEpochRef.current += 1;
    if (areaId && !isValidMongoId(areaId)) {
      // Preserve the user's selected areaName (e.g. slug/GPS area) instead of reverting to another zone
      setCurrentAreaId(areaId);
      if (areaName) {
        setCurrentAreaName(areaName);
      }
      setCatalogVersion((v) => v + 1);
      return;
    }

    ProductService.clearHomeCache(true);
    setCurrentAreaId(areaId);
    setCurrentAreaName(areaName);
    setCatalogVersion((v) => v + 1);

    if (syncSocketRef.current?.connected) {
      syncSocketRef.current.emit('location_changed', {
        areaId,
        areaName,
        storeId: currentStoreId,
        storeName: currentStoreName,
        city: currentCityName || 'Ahmedabad',
        deliveryMinutes: deliveryEtaMinutes || 9,
      });
    }
  };

  const setCurrentStore = (storeId: string | null, storeName: string | null) => {
    if (storeId && !isValidMongoId(storeId)) {
      console.warn(`[AppContext Guard] Skipping invalid non-MongoDB storeId "${storeId}" without overwriting selected area.`);
      return;
    }

    ProductService.clearHomeCache(true);
    setCurrentStoreId(storeId);
    setCurrentStoreName(storeName);
    setCatalogVersion((v) => v + 1);

    if (syncSocketRef.current?.connected) {
      syncSocketRef.current.emit('location_changed', {
        areaId: currentAreaId,
        areaName: currentAreaName,
        storeId,
        storeName,
        city: currentCityName || 'Ahmedabad',
        deliveryMinutes: deliveryEtaMinutes || 9,
      });
    }
  };

  // Blinkit Extensions
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [hideSensitiveItems, setHideSensitiveItems] = useState<boolean>(false);
  const [appearance, setAppearance] = useState<'LIGHT' | 'DARK' | 'SYSTEM'>('LIGHT');
  const [deliveryLocation, setDeliveryLocation] = useState<string>('Set Delivery Location');
  const [isLocationModalVisible, setLocationModalVisible] = useState<boolean>(false);
  const [isDistrictModalVisible, setDistrictModalVisible] = useState<boolean>(false);
  const [selectedBlinkitProduct, setSelectedBlinkitProduct] = useState<BlinkitProduct>(
    mapProductToBlinkit(DEFAULT_FALLBACK_PRODUCT)
  );

  // Live real cart with instant local persistence hydration
  const [blinkitCart, setBlinkitCart] = useState<Record<string, BlinkitCartEntry>>(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(StorageService.KEYS.BLINKIT_CART);
        if (raw) return JSON.parse(raw);
        const legacy = window.localStorage.getItem(StorageService.KEYS.CART);
        if (legacy) {
          const parsed = JSON.parse(legacy);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const res: Record<string, BlinkitCartEntry> = {};
            parsed.forEach((item: any) => {
              if (item?.product?.id) {
                res[item.product.id] = {
                  product: mapProductToBlinkit(item.product),
                  quantity: item.quantity,
                };
              }
            });
            return res;
          }
        }
      } catch {}
    }
    return {};
  });
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);

  // Guard against out-of-order or stale server/socket responses overwriting newer optimistic cart state
  const pendingCartMutationsRef = useRef<Map<string, { expectedQty: number; timestamp: number }>>(new Map());

  // Synchronous latest cart mirror to eliminate React render closure stale-state on rapid clicks
  const latestBlinkitCartRef = useRef<Record<string, BlinkitCartEntry>>(blinkitCart);
  latestBlinkitCartRef.current = blinkitCart;

  // Monotonic sequence number per cart item to reject stale responses and prevent out-of-order rollbacks
  const mutationSeqRef = useRef<Map<string, number>>(new Map());

  // Per-item action queue to serialize quantity updates and coalesce rapid clicks
  const cartActionQueueRef = useRef<Map<string, Promise<any>>>(new Map());
  const pendingDesiredQtyRef = useRef<Map<string, number>>(new Map());

  const isAuthenticated = !!(
    api.getToken() &&
    user &&
    (user.email || user.phoneNumber) &&
    (user.email.length > 0 || user.phoneNumber.length > 0)
  );

  // Guest Activity Auth Guard Modal State
  const [isAuthPromptVisible, setIsAuthPromptVisible] = useState<boolean>(false);
  const [authPromptMessage, setAuthPromptMessage] = useState<string>('');
  const [authPromptActionName, setAuthPromptActionName] = useState<string>('');

  const openAuthPrompt = useCallback((message?: string, actionName?: string) => {
    setAuthPromptMessage(message || 'Please sign in or register to continue.');
    setAuthPromptActionName(actionName || 'Login or Register');
    setIsAuthPromptVisible(true);
  }, []);

  const closeAuthPrompt = useCallback(() => {
    setIsAuthPromptVisible(false);
  }, []);

  const isDetectingGpsRef = useRef(false);
  const hasDetectedGpsOnceRef = useRef(false);

  const requestLocationPermissionAndDetect = useCallback(async (force = false) => {
    if (isDetectingGpsRef.current) return;
    if (!force && hasDetectedGpsOnceRef.current) return;

    // If user has already selected a saved address, DO NOT override with device GPS!
    if (
      selectedAddressSourceRef.current === 'SAVED' &&
      selectedAddressRef.current &&
      selectedAddressRef.current.type !== 'Current' &&
      !selectedAddressRef.current.id?.startsWith('current_')
    ) {
      return;
    }

    isDetectingGpsRef.current = true;
    try {
      const loc = await LocationService.getCurrentLocation();
      if (loc) {
        hasDetectedGpsOnceRef.current = true;
        if (
          selectedAddressSourceRef.current === 'SAVED' &&
          selectedAddressRef.current &&
          selectedAddressRef.current.type !== 'Current' &&
          !selectedAddressRef.current.id?.startsWith('current_')
        ) {
          return;
        }
        await setActiveGpsLocation(loc);
      }
    } catch (err) {
      // non-fatal: location permission denied or GPS unavailable
    } finally {
      isDetectingGpsRef.current = false;
    }
  }, [setActiveGpsLocation]);

  const handleOnboardingSkip = () => {
    StorageService.saveItem(StorageService.KEYS.ONBOARDING_DONE, true);
    navigateTo('Blinkit_Home');
  };

  // Auto-sync User Profile changes to storage
  useEffect(() => {
    if (user && (user.email || user.phoneNumber)) {
      StorageService.saveItem(StorageService.KEYS.USER, user);
    }
  }, [user]);

  const navigateTo = (screen: ScreenId) => {
    // Automatically redirect legacy C12_Home to modern Blinkit_Home
    const targetScreen = screen === 'C12_Home' ? 'Blinkit_Home' : screen;
    setActiveScreenState(targetScreen);
    // Never persist navigation route to storage so reloads always reset to Home
    setHistory((prev) => {
      if (TAB_SCREENS.includes(targetScreen)) {
        if (targetScreen === 'Blinkit_Home') {
          return ['Blinkit_Home'];
        }
        // For non-home tabs (like Categories, Order Again, Cart), keep previous tabs so back button returns smoothly
        if (prev[prev.length - 1] === targetScreen) return prev;
        return [...prev.filter((s) => s !== targetScreen), targetScreen];
      }
      if (prev[prev.length - 1] === targetScreen) {
        return prev;
      }
      return [...prev, targetScreen];
    });
  };

  const goBack = () => {
    if (activeScreen === 'Blinkit_Home' || activeScreen === 'C12_Home') {
      return;
    }

    if (ONBOARDING_PREVIOUS[activeScreen]) {
      const prev = ONBOARDING_PREVIOUS[activeScreen];
      setActiveScreenState(prev);
      setHistory((h) => h.slice(0, -1));
      return;
    }

    if (history.length > 1) {
      const newHistory = [...history];
      newHistory.pop();
      const prevScreen = newHistory[newHistory.length - 1];
      const safeTarget =
        prevScreen === 'C01_Splash' ? 'Blinkit_Home' : prevScreen || 'Blinkit_Home';
      setActiveScreenState(safeTarget);
      setHistory(newHistory.filter((s) => s !== 'C01_Splash'));
    } else {
      setActiveScreenState('Blinkit_Home');
      setHistory(['Blinkit_Home']);
    }
  };

  const canGoBack =
    activeScreen !== 'Blinkit_Home' &&
    activeScreen !== 'C01_Splash' &&
    activeScreen !== 'C02_Onboarding1' &&
    activeScreen !== 'C06_MobileNumber' &&
    activeScreen !== 'C12_Home';

  // Hardware Back Button Handler for Android
  const backActionRef = useRef<() => boolean>(() => false);
  backActionRef.current = () => {
    // 1. If location modal is open, close modal
    if (isLocationModalVisible) {
      setLocationModalVisible(false);
      return true;
    }

    // 2. If district modal is open, close modal
    if (isDistrictModalVisible) {
      setDistrictModalVisible(false);
      return true;
    }

    // 3. If auth prompt modal is open, close modal
    if (isAuthPromptVisible) {
      closeAuthPrompt();
      return true;
    }

    // 4. If jumper menu is visible, close jumper
    if (isJumperVisible) {
      setJumperVisible(false);
      return true;
    }

    // 5. If canGoBack is true, goBack and prevent app exit
    if (canGoBack) {
      goBack();
      return true;
    }

    // 6. On Home or Splash, let Android OS handle back (exit app)
    return false;
  };

  useEffect(() => {
    const handleHardwareBack = () => backActionRef.current();
    const sub = BackHandler.addEventListener('hardwareBackPress', handleHardwareBack);
    return () => {
      if (typeof (sub as any)?.remove === 'function') {
        sub.remove();
      } else {
        (BackHandler as any).removeEventListener?.('hardwareBackPress', handleHardwareBack);
      }
    };
  }, []);

  // Live cart state with instant local persistence hydration
  const [cart, setCart] = useState<CartItem[]>(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(StorageService.KEYS.CART);
        if (raw) return JSON.parse(raw);
      } catch {}
    }
    return [];
  });
  const isCartHydratedRef = useRef(false);
  const [appliedCoins, setAppliedCoins] = useState<number>(0);
  const [orders, setOrders] = useState<Order[]>([]);
  const [currentOrder, setCurrentOrder] = useState<Order | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product>(DEFAULT_FALLBACK_PRODUCT);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('cooking');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [selectedCategoryName, setSelectedCategoryName] = useState<string>('Cooking Essentials');

  const navigateToProductListing = (title: string, categoryIds: string[]) => {
    setSelectedCategoryName(title);
    setSelectedCategoryIds(categoryIds);
    setSelectedCategoryId(categoryIds[0] || '');
    navigateTo('C15_ProductListing');
  };
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isVoiceSearchActive, setIsVoiceSearchActive] = useState<boolean>(false);
  const [filters, setFilters] = useState<FilterSortState>(DEFAULT_FILTERS);
  const [isJumperVisible, setJumperVisible] = useState<boolean>(false);

  // Wishlist state (user-specific, persisted)
  const [wishlist, setWishlist] = useState<BlinkitProduct[]>([]);

  const isInWishlist = (productId: string): boolean => {
    return wishlist.some((item) => item.id === productId);
  };

  const toggleWishlist = (product: BlinkitProduct) => {
    if (!isAuthenticated) {
      openAuthPrompt(
        'Please login or register to save items to your wishlist.',
        'Wishlist'
      );
      return;
    }
    setWishlist((prev) => {
      const exists = prev.some((item) => item.id === product.id);
      const updated = exists ? prev.filter((item) => item.id !== product.id) : [product, ...prev];
      StorageService.saveItem(StorageService.KEYS.WISHLIST, updated);
      return updated;
    });

    // Cross-platform sync to MongoDB backend
    api.post('/wishlist/toggle', { productId: product.id }).catch((e) => {
      console.warn('[AppContext] toggleWishlist backend warning:', e);
    });
  };

  const clearWishlist = () => {
    setWishlist([]);
    StorageService.removeItem(StorageService.KEYS.WISHLIST);
    api.delete('/wishlist').catch(() => {});
  };

  // Synchronize local cart state directly from server cart summary (re-prices items per area)
  // Protected against race conditions and stale socket/API payloads restoring deleted items
  const syncCartFromSummary = useCallback((cartSummary: any) => {
    if (!cartSummary) return;

    // Sync applied coins / useCoins preference authoritative from backend
    if (typeof cartSummary.useCoins === 'boolean') {
      const coins = cartSummary.useCoins ? (cartSummary.coinsUsed ?? cartSummary.appliedCoins ?? 0) : 0;
      setAppliedCoins(coins);
    } else if (typeof cartSummary.coinsUsed === 'number' || typeof cartSummary.appliedCoins === 'number') {
      setAppliedCoins(cartSummary.coinsUsed ?? cartSummary.appliedCoins ?? 0);
    }

    if (Array.isArray(cartSummary.items)) {
      const now = Date.now();

      // Log raw server items before transformation
      const rawAudit = cartSummary.items.map((it: any) => {
        const prod = it.product || it;
        const pId = String(prod.id || prod._id || prod.productId || it.productId || it.id || '').trim();
        const vId = it.variantId || it.variant?.id || it.variant?._id || prod.selectedVariantId;
        const vPrice = it.variant?.price ?? prod.sellingPrice ?? prod.price ?? 0;
        const vMrp = it.variant?.mrp ?? prod.mrp ?? vPrice;
        return {
          productId: pId,
          variantId: vId ? String(vId).trim() : undefined,
          productName: prod.name || it.name || 'Raw Item',
          quantity: it.quantity,
          sellingPrice: Number(vPrice),
          mrp: Number(vMrp),
          canonicalCartKey: getCartKey(pId, vId),
        };
      });
      formatCartAuditLog('RAW_SERVER_RESPONSE', rawAudit);

      // If server returned empty array and user has no pending additions
      if (cartSummary.items.length === 0) {
        let hasPendingAdditions = false;
        pendingCartMutationsRef.current.forEach((val) => {
          if (val.expectedQty > 0 && now - val.timestamp < 3500) {
            hasPendingAdditions = true;
          }
        });

        if (!hasPendingAdditions) {
          setCart([]);
          setBlinkitCart({});
          latestBlinkitCartRef.current = {};
          StorageService.removeItem(StorageService.KEYS.BLINKIT_CART);
          formatCartAuditLog('SYNCED_CART_RESULT (EMPTY)', []);
          return;
        }
      }

      setBlinkitCart((prevBlinkit) => {
        const newBlinkitCart: Record<string, { product: BlinkitProduct; quantity: number }> = {};
        const processedCanonicalKeys = new Set<string>();

        // 1. Process server items, respecting optimistic quantities
        cartSummary.items.forEach((it: any) => {
          const prod = it.product || it;
          const resolvedPId = String(prod.id || prod._id || prod.productId || it.productId || it.id || '').trim();
          if (!resolvedPId) return;

          const resolvedVId = it.variantId || it.variant?.id || it.variant?._id || prod.selectedVariantId;
          const cartKey = getCartKey(resolvedPId, resolvedVId);
          const localSeq = mutationSeqRef.current.get(cartKey) || 0;

          // Robust local entry lookup
          let localEntry = latestBlinkitCartRef.current[cartKey];
          if (!localEntry && resolvedVId) {
            localEntry = latestBlinkitCartRef.current[resolvedPId];
          }
          if (!localEntry) {
            for (const [k, v] of Object.entries(latestBlinkitCartRef.current)) {
              if (!v || v.quantity <= 0) continue;
              const pId = String(v.product?.id || (v.product as any)?._id || '').trim();
              const vId = (v.product as any)?.selectedVariantId;
              if (pId === resolvedPId && (!resolvedVId || vId === resolvedVId)) {
                localEntry = v;
                break;
              }
            }
          }

          let effectiveQty = it.quantity;
          // Protect user's local optimistic mutation against stale server responses
          if (localSeq > 0) {
            const pendingQty = pendingDesiredQtyRef.current.get(cartKey) ?? pendingDesiredQtyRef.current.get(resolvedPId);
            if (pendingQty !== undefined) {
              if (pendingQty === 0) return; // Item was explicitly removed locally: do not let server restore it
              effectiveQty = pendingQty;
            } else if (localEntry !== undefined && localEntry.quantity > 0) {
              effectiveQty = localEntry.quantity;
            }
          }

          if (effectiveQty <= 0) return;

          let vPrice =
            it.variant?.price !== undefined
              ? Number(it.variant.price)
              : Number(prod.sellingPrice ?? prod.price ?? (it.subtotal && it.quantity ? it.subtotal / it.quantity : 0));
          if (!vPrice || vPrice <= 0) {
            vPrice = Number(prod.mrp || 1);
          }

          let vMrp =
            it.variant?.mrp !== undefined
              ? Number(it.variant.mrp)
              : Number(prod.mrp ?? (it.totalMrp && it.quantity ? it.totalMrp / it.quantity : vPrice));
          vMrp = Math.max(vMrp, vPrice);
          const vLabel = it.variant?.label || prod.quantityLabel || prod.packSize || '1 unit';

          const bp = mapProductToBlinkit({
            ...prod,
            id: resolvedPId,
            sellingPrice: vPrice,
            mrp: vMrp,
            quantityLabel: vLabel,
          });
          bp.packSize = vLabel;
          (bp as any).selectedVariantId = resolvedVId;

          // If upgrading from a variant-less entry, remove the variant-less entry
          if (resolvedVId && newBlinkitCart[resolvedPId]) {
            delete newBlinkitCart[resolvedPId];
          }

          newBlinkitCart[cartKey] = {
            product: bp,
            quantity: effectiveQty,
          };
          processedCanonicalKeys.add(cartKey);
          if (resolvedPId) processedCanonicalKeys.add(resolvedPId);
        });

        // 2. Preserve any local optimistic items that the server response hasn't captured yet
        // Never discard an item that the user has in their local cart unless explicitly removed (desiredQty === 0)
        Object.entries(latestBlinkitCartRef.current).forEach(([k, v]) => {
          if (!v || v.quantity <= 0) return;
          const pId = String(v.product?.id || (v.product as any)?._id || '').trim();
          if (!pId) return;
          const vId = (v.product as any)?.selectedVariantId;
          const canonicalKey = getCartKey(pId, vId);

          if (newBlinkitCart[canonicalKey] || newBlinkitCart[pId] || newBlinkitCart[k]) return;

          const desiredQty = pendingDesiredQtyRef.current.get(canonicalKey) ?? pendingDesiredQtyRef.current.get(pId) ?? pendingDesiredQtyRef.current.get(k);
          if (desiredQty === 0) return; // User explicitly deleted

          newBlinkitCart[canonicalKey] = {
            ...v,
            product: {
              ...v.product,
              selectedVariantId: vId || undefined,
            },
          };
        });

        // 3. Build unified legacy cart from newBlinkitCart (strictly 1:1)
        const newCart: CartItem[] = Object.values(newBlinkitCart).map((entry) => ({
          product: mapBlinkitToProduct(entry.product),
          quantity: entry.quantity,
        }));

        latestBlinkitCartRef.current = newBlinkitCart;
        setCart(newCart);
        if (Object.keys(newBlinkitCart).length === 0) {
          StorageService.removeItem(StorageService.KEYS.BLINKIT_CART);
        } else {
          StorageService.saveItem(StorageService.KEYS.BLINKIT_CART, newBlinkitCart);
        }

        const resultAudit = Object.entries(newBlinkitCart).map(([key, entry]) => ({
          productId: entry.product?.id,
          variantId: (entry.product as any)?.selectedVariantId,
          productName: entry.product?.name,
          quantity: entry.quantity,
          sellingPrice: entry.product?.sellingPrice,
          mrp: entry.product?.mrp,
          canonicalCartKey: key,
        }));
        formatCartAuditLog('SYNCED_CART_RESULT', resultAudit);

        return newBlinkitCart;
      });
    }
  }, []);

  // Real-time WebSockets synchronization across Web & Mobile App
  const syncSocketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const currentUserId = user?.id || (user as any)?._id || 'guest_user';

    const wsUrl =
      (process.env.EXPO_PUBLIC_API_URL
        ? process.env.EXPO_PUBLIC_API_URL.replace(/\/api\/v1\/?$/, '')
        : 'https://womup-app-uquz.onrender.com') + '/tracking';

    const socket = io(wsUrl, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
    });
    syncSocketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('join_user', { userId: currentUserId });
    });

    // Real-time Active Location & Store synchronization (Web <-> Mobile App)
    socket.on('location_updated', (payload: any) => {
      if (!payload) return;
      if (payload.areaId && isValidMongoId(payload.areaId) && payload.areaName) {
        setCurrentAreaId(payload.areaId);
        setCurrentAreaName(payload.areaName);
      }
      if (payload.storeId && isValidMongoId(payload.storeId)) {
        setCurrentStoreId(payload.storeId);
        setCurrentStoreName(payload.storeName || null);
      }
      if (payload.city) {
        setCurrentCityName(payload.city);
      }
      if (payload.deliveryMinutes) {
        setDeliveryEtaMinutes(payload.deliveryMinutes);
      }
      if (payload.serviceable !== undefined) {
        setIsServiceable(payload.serviceable);
      }
      if (payload.deliveryLocation || payload.addressString) {
        setDeliveryLocation(payload.deliveryLocation || payload.addressString);
      }
      if (payload.selectedAddress) {
        setSelectedAddress(payload.selectedAddress);
      }
    });

    // Real-time Checkout configuration synchronization (Web <-> Mobile App)
    socket.on('checkout_updated', (payload: any) => {
      if (!payload) return;
      setLiveCheckoutState((prev) => ({
        ...prev,
        ...payload,
      }));
    });

    // Real-time Catalog & Price synchronization from Admin
    socket.on('catalog:updated', (payload: any) => {
      console.log('[AppContext] Real-time catalog update received from Admin:', payload);
      ProductService.clearHomeCache(true);
      setCatalogVersion((v) => v + 1);
    });

    socket.on('catalog:price-updated', (payload: any) => {
      console.log('[AppContext] Real-time price update received from Admin:', payload);
      ProductService.clearHomeCache(true);
      setCatalogVersion((v) => v + 1);
    });

    socket.on('inventory_update', (payload: any) => {
      console.log('[AppContext] Real-time inventory update received:', payload);
      ProductService.clearHomeCache(true);
      setCatalogVersion((v) => v + 1);
    });

    // Real-time KYC & Profile synchronization (no app restart required)
    const syncFreshUserProfile = () => {
      AuthService.getProfile()
        .then((profile) => {
          if (profile && (profile.email || profile.phoneNumber || profile.fullName)) {
            setUser((prev) => {
              const merged = {
                ...prev,
                ...profile,
                savedAddresses:
                  prev.savedAddresses && prev.savedAddresses.length > 0
                    ? prev.savedAddresses
                    : profile.savedAddresses,
              };
              StorageService.saveItem(StorageService.KEYS.USER, merged);
              return merged;
            });
          }
        })
        .catch(() => {});
    };

    socket.on('customer_kyc_approved', syncFreshUserProfile);
    socket.on('kyc_approved', syncFreshUserProfile);
    socket.on('kyc_rejected', syncFreshUserProfile);
    socket.on('profile_updated', syncFreshUserProfile);
    socket.on('user_updated', syncFreshUserProfile);

    // Real-time Wishlist synchronization
    socket.on('wishlist_updated', (payload: any) => {
      if (!payload) return;
      if (payload.userId && payload.userId !== currentUserId) return;
      const serverItems = payload.wishlist || payload.data || [];
      if (Array.isArray(serverItems)) {
        const mapped: BlinkitProduct[] = serverItems.map((p: any) =>
          mapProductToBlinkit({
            id: p._id ? p._id.toString() : (p.id || ''),
            name: p.name,
            brand: p.brand || 'Farm Fresh',
            categoryId: p.categoryId || 'Groceries',
            sellingPrice: p.sellingPrice || p.price || 0,
            mrp: p.mrp || p.sellingPrice || p.price || 0,
            discountPercent: p.discountPercent || 0,
            shoppingCoins: p.shoppingCoins || 0,
            rating: p.rating || 4.8,
            reviewCount: p.reviewCount || 40,
            stock: p.stock || 100,
            deliveryMinutes: 9,
            imageUrl: p.imageUrl || p.image || '',
            quantityLabel: p.quantityLabel || '1 unit',
          } as any)
        );
        setWishlist(mapped);
        StorageService.saveItem(StorageService.KEYS.WISHLIST, mapped);
      }
    });

    // Real-time Cart synchronization
    socket.on('cart_updated', (payload: any) => {
      if (!payload) return;
      if (payload.userId && payload.userId !== currentUserId) return;

      // Ignore socket event if local cart mutation is still pending
      if (pendingCartMutationsRef.current.size > 0) {
        console.log('[Cart] Ignoring socket cart_updated due to local mutation');
        return;
      }

      syncCartFromSummary(payload.cart);
    });

    // Real-time Orders synchronization (When order placed from Website or Mobile)
    const handleOrderCreated = (payload: any) => {
      if (!payload) return;
      if (payload.userId && payload.userId !== currentUserId) return;
      const raw = payload.order || payload;
      if (raw && (raw._id || raw.id || raw.orderNumber)) {
        const livePartner = raw.deliveryPartner || raw.deliveryPartnerId;
        const mappedOrder: Order = {
          id: raw._id || raw.id || `ord_${Date.now()}`,
          _id: raw._id,
          orderNumber: raw.orderNumber || `#WUP-${Date.now().toString().slice(-6)}`,
          date: 'Just now',
          status: raw.status || 'PLACED',
          itemCount: raw.items?.length || 0,
          items: (raw.items || []).map((it: any) => ({
            productId: it.productId?._id || it.productId || '',
            name: it.name || it.title || 'Item',
            quantity: it.quantity || 1,
            price: it.price || 0,
            image: it.image || it.imageUrl,
            imageUrl: it.imageUrl || it.image,
          })),
          subtotal: raw.itemSubtotal || raw.pricing?.subtotal || raw.subtotal || 0,
          discount: raw.discount || raw.pricing?.discount || 0,
          couponDiscount: raw.couponDiscount || 0,
          shoppingCoinsUsed: raw.coinsUsed || raw.pricing?.coinsUsed || raw.shoppingCoinsUsed || 0,
          coinsDiscount: raw.coinsDiscount || raw.pricing?.coinsUsed || 0,
          deliveryFee: raw.deliveryFee || raw.pricing?.deliveryFee || 0,
          handlingFee: raw.handlingFee || 5,
          tip: raw.tip || 0,
          totalAmount: raw.totalAmount || raw.pricing?.total || 0,
          deliveryAddress: raw.deliveryAddress || selectedAddress,
          deliverySlot: raw.deliverySlot || 'Standard Delivery',
          paymentMethod: raw.paymentMethod || 'COD',
          estimatedArrival: raw.estimatedArrival || 'On Schedule',
          deliveryOtp: raw.deliveryOtp || '4821',
          deliveryPartner: livePartner && livePartner.fullName ? {
            name: livePartner.fullName || livePartner.name,
            phone: livePartner.phoneNumber || livePartner.phone,
            vehicleNumber: livePartner.vehicleNumber,
          } : undefined,
        };
        setOrders((prev) => [mappedOrder, ...(prev || []).filter((o) => o.id !== mappedOrder.id && o.orderNumber !== mappedOrder.orderNumber)]);
        setCurrentOrder(mappedOrder);
        StorageService.saveItem(StorageService.KEYS.ORDERS, [mappedOrder, ...(orders || []).filter((o) => o.id !== mappedOrder.id)]);
        // Instantly clear local cart when order is placed anywhere
        setCart([]);
        setBlinkitCart({});
        StorageService.removeItem(StorageService.KEYS.BLINKIT_CART);
      }
      OrderService.fetchOrders().then((latest) => {
        if (latest && latest.length > 0) setOrders(latest);
      });
    };

    socket.on('order_created', handleOrderCreated);
    socket.on('order_placed', handleOrderCreated);

    // Real-time Order Status updates (Store accept, Rider out for delivery, Delivered, Cancelled)
    const handleOrderStatus = (payload: any) => {
      if (!payload) return;
      const targetId = payload.orderId?.toString();
      const targetNum = payload.orderNumber?.toString();
      const newStatus = payload.status;
      if (!newStatus) return;

      setOrders((prev) => {
        const updated = (prev || []).map((o) => {
          if ((targetId && (o.id === targetId || o._id === targetId)) || (targetNum && o.orderNumber === targetNum)) {
            return { ...o, status: newStatus as any };
          }
          return o;
        });
        StorageService.saveItem(StorageService.KEYS.ORDERS, updated);
        return updated;
      });

      setCurrentOrder((prev) => {
        if (!prev) return null;
        if ((targetId && (prev.id === targetId || prev._id === targetId)) || (targetNum && prev.orderNumber === targetNum)) {
          return { ...prev, status: newStatus as any };
        }
        return prev;
      });
    };

    socket.on('order_status_updated', handleOrderStatus);
    socket.on('order_status', handleOrderStatus);

    // Real-time Shopping Coins & Wallet updates
    const handleWalletUpdated = (payload: any) => {
      if (!payload) return;
      if (payload.userId && payload.userId !== currentUserId) return;
      if (typeof payload.shoppingCoins === 'number') {
        setUser((prev) => {
          const upd = { ...prev, shoppingCoins: payload.shoppingCoins };
          StorageService.saveItem(StorageService.KEYS.USER, upd);
          return upd;
        });
      }
      if (typeof payload.walletBalance === 'number') {
        setWalletBalance(payload.walletBalance);
      }
    };

    socket.on('wallet_updated', handleWalletUpdated);
    socket.on('coins_updated', handleWalletUpdated);

    // Reconnection State Sync
    socket.on('reconnect', () => {
      socket.emit('join_user', { userId: currentUserId });
      OrderService.fetchOrders().then((latest) => {
        if (latest && latest.length > 0) setOrders(latest);
      });
      CartService.getServerCart(currentAreaId || undefined, currentStoreId || undefined).then((serverCart) => {
        if (serverCart) {
          syncCartFromSummary(serverCart);
        }
      }).catch(() => {});
    });

    // Real-time Settings synchronization (Privacy, Notifications, Sensitive items)
    socket.on('settings_updated', (payload: any) => {
      if (!payload) return;
      const s = payload.settings || payload;
      if (s.hideSensitiveItems !== undefined) {
        setHideSensitiveItems(!!s.hideSensitiveItems);
      }
    });

    // Real-time Wallet balance synchronization
    socket.on('wallet_updated', (payload: any) => {
      if (!payload) return;
      if (typeof payload.walletBalance === 'number') {
        setWalletBalance(payload.walletBalance);
      }
      if (typeof payload.shoppingCoins === 'number') {
        setUser((prev) => ({ ...prev, shoppingCoins: payload.shoppingCoins }));
      }
    });

    // Real-time Gift Card redeemed
    socket.on('gift_card_redeemed', (payload: any) => {
      if (!payload) return;
      if (typeof payload.newWalletBalance === 'number') {
        setWalletBalance(payload.newWalletBalance);
      }
    });

    // Real-time Lucky Scratch Result
    socket.on('scratch_result', (payload: any) => {
      if (!payload) return;
      if (typeof payload.newTotal === 'number') {
        setUser((prev) => ({ ...prev, shoppingCoins: payload.newTotal }));
      }
    });

    // Real-time Profile updated
    socket.on('profile_updated', (payload: any) => {
      if (!payload) return;
      setUser((prev) => ({
        ...prev,
        ...(payload.birthday ? { birthday: payload.birthday } : {}),
        ...(typeof payload.shoppingCoins === 'number' ? { shoppingCoins: payload.shoppingCoins } : {}),
      }));
    });

    return () => {
      socket.emit('leave_user', { userId: currentUserId });
      socket.disconnect();
      syncSocketRef.current = null;
    };
  }, [user?.id, (user as any)?._id]);

  const logout = async () => {
    await AuthService.logout();
    await StorageService.removeItem(StorageService.KEYS.ACTIVE_SCREEN);
    await StorageService.removeItem(StorageService.KEYS.USER);
    await StorageService.removeItem(StorageService.KEYS.ORDERS);
    await StorageService.removeItem(StorageService.KEYS.BLINKIT_CART);
    await StorageService.removeItem(StorageService.KEYS.WISHLIST);
    setUser(INITIAL_USER);
    setSelectedAddress(INITIAL_ADDRESS);
    setBlinkitCart({});
    setCart([]);
    setOrders([]);
    setCurrentOrder(null);
    setWalletBalance(0);
    setWishlist([]);
    setAuthVerificationId(null);
    setHistory([]);
    setActiveScreenState('C06_MobileNumber');
  };

  // Restore stored state on mount & fetch live API resources
  useEffect(() => {
    (async () => {
      // 1. Saved Token & User Profile
      try {
        const token = await StorageService.getItem<string | null>(
          StorageService.KEYS.AUTH_TOKEN,
          null
        );
        const savedUser = await StorageService.getItem<UserProfile | null>(
          StorageService.KEYS.USER,
          null
        );
        if (savedUser) {
          setUser(savedUser);
          if (typeof savedUser.walletBalance === 'number' || typeof savedUser.availableIncome === 'number') {
            setWalletBalance(Number(savedUser.walletBalance ?? savedUser.availableIncome ?? 0));
          }
        }

        const savedVerificationId = await StorageService.getItem<string | null>(
          StorageService.KEYS.AUTH_VERIFICATION_ID,
          null
        );
        if (savedVerificationId) setAuthVerificationId(savedVerificationId);

        if (!token) {
          const cachedRef = await getCachedReferralCode().catch(() => null);
          const freshRef = await getAndCacheInstallReferrer().catch(() => null);
          const refCode = freshRef || cachedRef;
          if (refCode) {
            setUser((prev) => ({ ...prev, sponsorCode: refCode }));
            setTempRegistration((prev) => ({ ...prev, sponsorCode: refCode }));
          }
        }

        if (token) {
          api.setToken(token);
          let isTokenValid = true;
          try {
            const profile = await AuthService.getProfile();
            if (profile && (profile.email || profile.phoneNumber || profile.fullName)) {
              // Live database user profile
              setUser(profile);
              if (typeof profile.walletBalance === 'number' || typeof profile.availableIncome === 'number') {
                setWalletBalance(Number(profile.walletBalance ?? profile.availableIncome ?? 0));
              }
              StorageService.saveItem(StorageService.KEYS.USER, profile);
            } else {
              // Token was invalid or expired (401)
              api.setToken(null);
              await StorageService.removeItem(StorageService.KEYS.AUTH_TOKEN);
              await StorageService.removeItem(StorageService.KEYS.REFRESH_TOKEN);
              isTokenValid = false;
            }
          } catch (e: any) {
            console.warn('Profile fetch error on init:', e);
            const status = e?.response?.status || e?.status;
            if (status === 401) {
              api.setToken(null);
              await StorageService.removeItem(StorageService.KEYS.AUTH_TOKEN);
              await StorageService.removeItem(StorageService.KEYS.REFRESH_TOKEN);
              isTokenValid = false;
            } else {
              // Network offline / timeout: preserve session and token
              isTokenValid = true;
            }
          }

          if (isTokenValid) {

            // Fetch Live Addresses for Authenticated User from MongoDB
            try {
              const liveAddresses = await AddressService.getAddresses();
              if (liveAddresses && liveAddresses.length > 0) {
                setUser((prev) => ({ ...prev, savedAddresses: liveAddresses }));
                const defaultAddr = liveAddresses.find((a) => a.isDefault) || liveAddresses[0];
                setSelectedAddress(defaultAddr);
                setDeliveryLocation(`${defaultAddr.type} — ${defaultAddr.houseFlat}, ${defaultAddr.city}`);
              }
            } catch (e) {
              console.warn('Error fetching live addresses:', e);
            }

            // Fetch Live Orders for Authenticated User from MongoDB
            try {
              const liveOrders = await OrderService.fetchOrders();
              if (liveOrders && liveOrders.length > 0) {
                setOrders(liveOrders);
                setCurrentOrder(liveOrders[0]);
                StorageService.saveItem(StorageService.KEYS.ORDERS, liveOrders);
              } else {
                const saved = await StorageService.getItem<Order[] | null>(StorageService.KEYS.ORDERS, null);
                if (saved && saved.length > 0) {
                  setOrders(saved);
                  setCurrentOrder(saved[0]);
                }
              }
            } catch (e) {
              console.warn('Error fetching live orders from backend:', e);
            }

            // Fetch Live Wallet Balance for Authenticated User from MongoDB
            try {
              const walletRes = await api.get<any>('/wallet');
              const bal = walletRes?.data?.balance ?? (walletRes as any)?.balance ?? (walletRes?.data as any)?.data?.balance;
              if (typeof bal === 'number') {
                setWalletBalance(bal);
              }
            } catch (e) {}

            // Fetch Live Wishlist for Authenticated User from MongoDB
            try {
              const wishlistRes = await api.get<any>('/wishlist');
              if (wishlistRes.success && Array.isArray(wishlistRes.data)) {
                const mapped: BlinkitProduct[] = wishlistRes.data.map((p: any) =>
                  mapProductToBlinkit({
                    id: p._id ? p._id.toString() : (p.id || ''),
                    name: p.name,
                    brand: p.brand || 'Farm Fresh',
                    categoryId: p.categoryId || 'Groceries',
                    sellingPrice: p.sellingPrice || p.price || 0,
                    mrp: p.mrp || p.sellingPrice || p.price || 0,
                    discountPercent: p.discountPercent || 0,
                    shoppingCoins: p.shoppingCoins || 0,
                    rating: p.rating || 4.8,
                    reviewCount: p.reviewCount || 40,
                    stock: p.stock || 100,
                    deliveryMinutes: 9,
                    imageUrl: p.imageUrl || p.image || '',
                    quantityLabel: p.quantityLabel || '1 unit',
                  } as any)
                );
                setWishlist(mapped);
                StorageService.saveItem(StorageService.KEYS.WISHLIST, mapped);
              }
            } catch (e) {
              console.warn('[AppContext] Live wishlist fetch notice:', e);
            }
          }
        }

        // Clear any persisted active screen to ensure reloads always open Home
        await StorageService.removeItem(StorageService.KEYS.ACTIVE_SCREEN);
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          try {
            window.history.replaceState(null, '', '/');
          } catch (e) {}
        }
      } catch (e) {
        console.warn('Session restoration error:', e);
      }

      // 2. Saved Cart & Blinkit Cart with Bidirectional Hydration & Server Sync
      try {
        const [savedCart, savedBlinkitCart] = await Promise.all([
          StorageService.getItem<CartItem[] | null>(StorageService.KEYS.CART, null),
          StorageService.getItem<Record<string, BlinkitCartEntry> | null>(
            StorageService.KEYS.BLINKIT_CART,
            null
          ),
        ]);

        const mergedBlinkit: Record<string, BlinkitCartEntry> = {};
        const mergedCart: CartItem[] = [];

        if (savedBlinkitCart && Object.keys(savedBlinkitCart).length > 0) {
          Object.entries(savedBlinkitCart).forEach(([pid, entry]) => {
            if (entry && entry.quantity > 0) {
              const pId = String(entry.product?.id || (entry.product as any)?._id || pid).trim();
              const vId = (entry.product as any)?.selectedVariantId;
              const cartKey = getCartKey(pId, vId);
              mergedBlinkit[cartKey] = entry;
              mergedCart.push({
                product: mapBlinkitToProduct(entry.product),
                quantity: entry.quantity,
              });
            }
          });
        }

        if (savedCart && savedCart.length > 0) {
          savedCart.forEach((item) => {
            const pId = String(item?.product?.id || (item?.product as any)?._id || '').trim();
            if (!pId) return;
            const vId = (item?.product as any)?.selectedVariantId || (item?.product as any)?.variantId;
            const cartKey = getCartKey(pId, vId);
            const exists = mergedBlinkit[cartKey] || Object.values(mergedBlinkit).some(e => String(e.product?.id || (e.product as any)?._id) === pId);
            if (!exists) {
              mergedBlinkit[cartKey] = {
                product: mapProductToBlinkit(item.product),
                quantity: item.quantity,
              };
              mergedCart.push(item);
            }
          });
        }

        // 3. If authenticated, sync authoritative Cart from backend MongoDB
        const token = await StorageService.getItem<string | null>(StorageService.KEYS.AUTH_TOKEN, null);
        if (token) {
          try {
            const serverCart = await CartService.getServerCart(currentAreaId || undefined, currentStoreId || undefined);
            if (serverCart && Array.isArray(serverCart.items) && serverCart.items.length > 0) {
              serverCart.items.forEach((item: any) => {
                const prod = item.product || {};
                const pId = (prod.id || prod._id || item.productId || '').toString();
                if (pId) {
                  const qty = Number(item.quantity || 1);
                  const vPrice = item.variant?.price !== undefined
                    ? Number(item.variant.price)
                    : Number(prod.sellingPrice ?? (item.subtotal && qty ? item.subtotal / qty : 0));
                  const vMrp = item.variant?.mrp !== undefined
                    ? Number(item.variant.mrp)
                    : Number(prod.mrp ?? (item.totalMrp && qty ? item.totalMrp / qty : vPrice));
                  const vLabel = item.variant?.label || item.variant?.weightOrVolume || prod.quantityLabel || '1 unit';
                  const resolvedVId = item.variantId || item.variant?.id || item.variant?._id;
                  const bp = mapProductToBlinkit({
                    ...prod,
                    sellingPrice: vPrice,
                    mrp: vMrp,
                    quantityLabel: vLabel,
                  });
                  bp.packSize = vLabel;
                  (bp as any).selectedVariantId = resolvedVId;
                  const cartKey = resolvedVId ? `${pId}_${resolvedVId}` : pId;
                  mergedBlinkit[cartKey] = {
                    product: bp,
                    quantity: qty,
                  };
                  if (resolvedVId && mergedBlinkit[pId]) {
                    delete mergedBlinkit[pId];
                  }
                  const exIdx = mergedCart.findIndex(
                    (i) => i.product.id === pId && ((i.product as any).selectedVariantId === resolvedVId || !resolvedVId)
                  );
                  if (exIdx >= 0) {
                    mergedCart[exIdx].quantity = qty;
                    mergedCart[exIdx].product.sellingPrice = vPrice;
                    mergedCart[exIdx].product.mrp = vMrp;
                  } else {
                    mergedCart.push({
                      product: mapBlinkitToProduct(bp),
                      quantity: qty,
                    });
                  }
                }
              });
            }
          } catch (e) {
            console.warn('[AppContext] Notice syncing server cart on bootstrap:', e);
          }
        }

        if (mergedCart.length > 0) {
          setCart(mergedCart);
          setBlinkitCart(mergedBlinkit);
        }
      } catch (e) {
        console.warn('Cart restoration error:', e);
      } finally {
        isCartHydratedRef.current = true;
      }

      // Saved Wishlist
      try {
        const savedWishlist = await StorageService.getItem<BlinkitProduct[] | null>(
          StorageService.KEYS.WISHLIST,
          null
        );
        if (savedWishlist && savedWishlist.length > 0) {
          setWishlist(savedWishlist);
        }
      } catch (e) {}

      // Saved Orders fallback
      try {
        const savedOrders = await StorageService.getItem<Order[] | null>(
          StorageService.KEYS.ORDERS,
          null
        );
        if (savedOrders && savedOrders.length > 0) {
          setOrders((prev) => (prev && prev.length > 0 ? prev : savedOrders));
          setCurrentOrder((prev) => prev || savedOrders[0]);
        }
      } catch (e) {}

      // 0. Sync live dynamic areas & dark stores from MongoDB
      syncAreasFromBackend().catch(() => {});

      // 3. Resolve Real Delivery Area & Dark Store from GPS / Saved Address
      try {
        const cached = await StorageService.getItem<{ area: any; ts: number } | null>(
          '@wormup_resolved_area',
          null
        );
        if (cached?.ts && Date.now() - cached.ts > 5 * 60 * 1000) {
          LocationService.clearCache();
        }
      } catch (_) {}

      // 3a. Restore manually selected area/zone from previous session (highest priority over GPS)
      let initialLat: number | undefined = undefined;
      let initialLng: number | undefined = undefined;
      let hasRestoredSavedAddress = false;

      try {
        const manualArea = await StorageService.getItem<any>(StorageService.KEYS.MANUAL_AREA, null);
        if (manualArea && manualArea.areaName) {
          hasRestoredSavedAddress = true;
          if (manualArea.areaId) setCurrentAreaId(manualArea.areaId);
          setCurrentAreaName(manualArea.areaName);
          if (manualArea.cityName) setCurrentCityName(manualArea.cityName);
          if (manualArea.hubStoreId && isValidMongoId(manualArea.hubStoreId)) {
            setCurrentStoreId(manualArea.hubStoreId);
            setCurrentStoreName(manualArea.darkStoreName || null);
          }
          setDeliveryLocation(`${manualArea.areaName}, ${manualArea.cityName || 'Ahmedabad'}`);
          setDeliveryEtaMinutes(manualArea.deliveryMinutes || 9);
          setIsServiceable(true);
          if (typeof manualArea.latitude === 'number' && typeof manualArea.longitude === 'number') {
            initialLat = manualArea.latitude;
            initialLng = manualArea.longitude;
          }
        }
      } catch (_) {}

      if (!hasRestoredSavedAddress) try {
        const savedAddress = await StorageService.getItem<any>(
          StorageService.KEYS.SELECTED_ADDRESS,
          null
        );
        if (savedAddress && (savedAddress.latitude || savedAddress.houseFlat)) {
          const isGps = savedAddress._selectedSource === 'GPS' || savedAddress.type === 'Current' || String(savedAddress.id).startsWith('current_');
          // Only restore permanent saved addresses from address book!
          // NEVER restore previous session's temporary GPS cache.
          if (!isGps && savedAddress.id && !savedAddress.id.startsWith('current_')) {
            const addrId = savedAddress._selectedAddressId || savedAddress.id || savedAddress._id || null;
            setSelectedAddressState(savedAddress);
            setSelectedAddressId(addrId);
            setSelectedAddressSource('SAVED');
            setLocationError(null);

            const shortLabel = savedAddress.readableAddress || savedAddress.houseFlat || savedAddress.areaLandmark || savedAddress.city;
            setDeliveryLocation(`${savedAddress.type || 'Home'} — ${shortLabel}`);
            const matched = matchAreaByName(savedAddress.areaLandmark || savedAddress.street || savedAddress.houseFlat || savedAddress.city);
            if (matched) {
              initialLat = matched.lat;
              initialLng = matched.lng;
              setCurrentAreaId(matched.id || 'thaltej_area');
              setCurrentAreaName(matched.name);
              setCurrentCityName(matched.city || 'Ahmedabad');
              setCurrentStoreId(matched.storeId || 'store_thaltej');
              setCurrentStoreName(matched.storeName || `Wom Up ${matched.name} Dark Store`);
              setIsServiceable(true);
              setDeliveryEtaMinutes(9);
            } else if (savedAddress.latitude && savedAddress.longitude) {
              initialLat = Number(savedAddress.latitude);
              initialLng = Number(savedAddress.longitude);
            }
            hasRestoredSavedAddress = true;
          } else {
            // Wipe stale temporary GPS marker from previous sessions so stale Surat is removed
            await StorageService.removeItem(StorageService.KEYS.SELECTED_ADDRESS);
          }
        }
      } catch (e) {
        console.warn('Error restoring saved address:', e);
      }

      // 3b. Restore default saved address immediately if no SELECTED_ADDRESS was cached, before GPS fallback
      if (!hasRestoredSavedAddress) {
        try {
          const cachedUser = await StorageService.getItem<any>(StorageService.KEYS.USER, null);
          const fallbackSaved =
            cachedUser?.savedAddresses?.find((a: any) => a.isDefault) ||
            cachedUser?.savedAddresses?.[0];
          if (fallbackSaved && (fallbackSaved.latitude || fallbackSaved.houseFlat)) {
            const addrId = fallbackSaved.id || fallbackSaved._id || null;
            setSelectedAddressState(fallbackSaved);
            setSelectedAddressId(addrId);
            setSelectedAddressSource('SAVED');
            setLocationError(null);
            const shortLabel = fallbackSaved.readableAddress || fallbackSaved.houseFlat || fallbackSaved.areaLandmark || fallbackSaved.city;
            setDeliveryLocation(`${fallbackSaved.type || 'Home'} — ${shortLabel}`);
            if (fallbackSaved.latitude && fallbackSaved.longitude) {
              initialLat = Number(fallbackSaved.latitude);
              initialLng = Number(fallbackSaved.longitude);
            }
            const matched = matchAreaByName(fallbackSaved.areaLandmark || fallbackSaved.street || fallbackSaved.houseFlat || fallbackSaved.city);
            if (matched) {
              initialLat = initialLat ?? matched.lat;
              initialLng = initialLng ?? matched.lng;
              setCurrentAreaId(matched.id || 'thaltej_area');
              setCurrentAreaName(matched.name);
              setCurrentCityName(matched.city || 'Ahmedabad');
              setCurrentStoreId(matched.storeId || 'store_thaltej');
              setCurrentStoreName(matched.storeName || `Wom Up ${matched.name} Dark Store`);
              setIsServiceable(true);
              setDeliveryEtaMinutes(9);
            }
            hasRestoredSavedAddress = true;
          }
        } catch (_) {}
      }

      // 3c. Auto-detect real-time device GPS immediately on boot ONLY IF NO SAVED ADDRESS WAS RESTORED
      if (!hasRestoredSavedAddress) {
        try {
          const detected = await LocationService.getCurrentLocation();
          if (detected) {
            setLocationError(null);
            initialLat = detected.latitude;
            initialLng = detected.longitude;
            const fullAddress = detected.readableAddress || detected.shortAddress || 'Current GPS Location';
            const shortLabel = detected.shortAddress || detected.readableAddress;
            setDeliveryLocation(fullAddress);
            const addressObj: Address = {
              id: `current_${Date.now()}`,
              type: 'Current' as const,
              fullName: user?.fullName || 'Customer',
              phoneNumber: user?.phoneNumber || '',
              houseFlat: detected.street || detected.readableAddress || 'Current GPS Location',
              areaLandmark: detected.areaLandmark || detected.shortAddress || '',
              city: detected.city || '',
              pincode: detected.pincode || '',
              latitude: detected.latitude,
              longitude: detected.longitude,
              isDefault: true,
              readableAddress: fullAddress,
              shortAddress: shortLabel,
            };
            setSelectedAddressState(addressObj);
            setSelectedAddressId(addressObj.id);
            setSelectedAddressSource('GPS');
            hasRestoredSavedAddress = true;
          } else {
            const cachedUser = await StorageService.getItem<any>(StorageService.KEYS.USER, null);
            const fallbackSaved =
              cachedUser?.savedAddresses?.find((a: any) => a.isDefault) ||
              cachedUser?.savedAddresses?.[0];
            if (fallbackSaved && (fallbackSaved.latitude || fallbackSaved.houseFlat)) {
              const addrId = fallbackSaved.id || fallbackSaved._id || null;
              setSelectedAddressState(fallbackSaved);
              setSelectedAddressId(addrId);
              setSelectedAddressSource('SAVED');
              setLocationError(null);
              const shortLabel = fallbackSaved.readableAddress || fallbackSaved.houseFlat || fallbackSaved.areaLandmark || fallbackSaved.city;
              setDeliveryLocation(`${fallbackSaved.type || 'Home'} — ${shortLabel}`);
              if (fallbackSaved.latitude && fallbackSaved.longitude) {
                initialLat = Number(fallbackSaved.latitude);
                initialLng = Number(fallbackSaved.longitude);
              }
              const matched = matchAreaByName(fallbackSaved.areaLandmark || fallbackSaved.street || fallbackSaved.houseFlat || fallbackSaved.city);
              if (matched) {
                initialLat = initialLat ?? matched.lat;
                initialLng = initialLng ?? matched.lng;
                setCurrentAreaId(matched.id || 'thaltej_area');
                setCurrentAreaName(matched.name);
                setCurrentCityName(matched.city || 'Ahmedabad');
                setCurrentStoreId(matched.storeId || 'store_thaltej');
                setCurrentStoreName(matched.storeName || `Wom Up ${matched.name} Dark Store`);
                setIsServiceable(true);
                setDeliveryEtaMinutes(9);
              }
              hasRestoredSavedAddress = true;
            } else {
              setLocationError('Device location is unavailable. Please check system location services.');
              setIsServiceable(false);
              setCurrentStoreName(null);
              setDeliveryEtaMinutes(null);
            }
          }
        } catch (err: any) {
          console.warn('[AppContext] GPS boot detection failed:', err);
          const cachedUser = await StorageService.getItem<any>(StorageService.KEYS.USER, null).catch(() => null);
          const fallbackSaved =
            cachedUser?.savedAddresses?.find((a: any) => a.isDefault) ||
            cachedUser?.savedAddresses?.[0];
          if (fallbackSaved && (fallbackSaved.latitude || fallbackSaved.houseFlat)) {
            const addrId = fallbackSaved.id || fallbackSaved._id || null;
            setSelectedAddressState(fallbackSaved);
            setSelectedAddressId(addrId);
            setSelectedAddressSource('SAVED');
            setLocationError(null);
            const shortLabel = fallbackSaved.readableAddress || fallbackSaved.houseFlat || fallbackSaved.areaLandmark || fallbackSaved.city;
            setDeliveryLocation(`${fallbackSaved.type || 'Home'} — ${shortLabel}`);
            if (fallbackSaved.latitude && fallbackSaved.longitude) {
              initialLat = Number(fallbackSaved.latitude);
              initialLng = Number(fallbackSaved.longitude);
            }
            const matched = matchAreaByName(fallbackSaved.areaLandmark || fallbackSaved.street || fallbackSaved.houseFlat || fallbackSaved.city);
            if (matched) {
              initialLat = initialLat ?? matched.lat;
              initialLng = initialLng ?? matched.lng;
              setCurrentAreaId(matched.id || 'thaltej_area');
              setCurrentAreaName(matched.name);
              setCurrentCityName(matched.city || 'Ahmedabad');
              setCurrentStoreId(matched.storeId || 'store_thaltej');
              setCurrentStoreName(matched.storeName || `Wom Up ${matched.name} Dark Store`);
              setIsServiceable(true);
              setDeliveryEtaMinutes(9);
            }
            hasRestoredSavedAddress = true;
          } else {
            setLocationError('Device location is unavailable. Please check system location services.');
            setIsServiceable(false);
            setCurrentStoreName(null);
            setDeliveryEtaMinutes(null);
            setSelectedAddressState(null as any);
            setSelectedAddressId(null);
            setDeliveryLocation('');
          }
        }
      }

      // 3c. Listen for browser geolocation permission changes (only switch if no saved address was active)
      if (typeof navigator !== 'undefined' && (navigator as any).permissions) {
        try {
          (navigator as any).permissions.query({ name: 'geolocation' }).then((status: any) => {
            status.onchange = async () => {
              if (status.state === 'granted' && !hasRestoredSavedAddress && selectedAddressSource !== 'SAVED') {
                try {
                  const loc = await LocationService.getCurrentLocation();
                  if (loc) {
                    const fullAddress = loc.readableAddress || loc.shortAddress || 'Current GPS Location';
                    const shortLabel = loc.shortAddress || loc.readableAddress;
                    setDeliveryLocation(fullAddress);
                    const addrObj: Address = {
                      id: `current_${Date.now()}`,
                      type: 'Current' as const,
                      fullName: 'Customer',
                      phoneNumber: '',
                      houseFlat: loc.street || loc.readableAddress || 'Current GPS Location',
                      areaLandmark: loc.areaLandmark || loc.shortAddress || '',
                      city: loc.city || 'Ahmedabad',
                      pincode: loc.pincode || '380015',
                      latitude: loc.latitude,
                      longitude: loc.longitude,
                      isDefault: true,
                      readableAddress: fullAddress,
                      shortAddress: shortLabel,
                    };
                    setSelectedAddressState(addrObj);
                    setSelectedAddressId(addrObj.id);
                    setSelectedAddressSource('GPS');
                    StorageService.saveItem(StorageService.KEYS.SELECTED_ADDRESS, {
                      ...addrObj,
                      _selectedAddressId: addrObj.id,
                      _selectedSource: 'GPS',
                    });
                    const area = await LocationService.resolveArea(loc.latitude, loc.longitude, true);
                    if (area) {
                      setCurrentAreaId(area.areaId);
                      setCurrentAreaName(area.areaName);
                      setCurrentCityName(area.city || user.preferredCityName || 'Ahmedabad');
                      setCurrentStoreId(area.storeId || null);
                      setCurrentStoreName(area.storeName || null);
                      const isSrv = area.serviceable === true || Boolean(area.areaId && area.storeId);
          setIsServiceable(isSrv);
                      setDeliveryEtaMinutes(area.deliveryMinutes || 9);
                    }
                  }
                } catch (_) {}
              }
            };
          }).catch(() => {});
        } catch (_) {}
      }

      let initialAreaId: string | undefined = undefined;
      let initialStoreId: string | undefined = undefined;

      if (initialLat && initialLng) {
        try {
          const areaRes = await LocationService.resolveArea(initialLat, initialLng, true);
          if (areaRes) {
            setCurrentAreaId(areaRes.areaId);
            setCurrentAreaName(areaRes.areaName);
            setCurrentCityName(areaRes.city || user.preferredCityName || 'Ahmedabad');
            setCurrentStoreId(areaRes.storeId || null);
            setCurrentStoreName(areaRes.storeName || null);
            const isSrv = areaRes.serviceable === true || Boolean(areaRes.areaId && areaRes.storeId);
            setIsServiceable(isSrv);
            setDeliveryEtaMinutes(areaRes.deliveryMinutes || 9);
            initialAreaId = areaRes.areaId;
            initialStoreId = areaRes.storeId;
          }
        } catch (e) {
          console.warn('Error resolving initial delivery area & dark store:', e);
        }
      }

      try {
        const liveProducts = await ProductService.fetchProducts({
          areaId: initialAreaId,
          storeId: initialStoreId,
        });
        if (liveProducts && liveProducts.length > 0) {
          setSelectedProduct(liveProducts[0]);
          setSelectedBlinkitProduct(mapProductToBlinkit(liveProducts[0]));
        }
      } catch (e) {
        console.warn('Error fetching live products from backend:', e);
      }

      // 4. Fetch Live Categories from MongoDB Atlas
      try {
        const liveCats = await ProductService.fetchCategories();
        if (liveCats && liveCats.length > 0) {
          setSelectedCategoryId(liveCats[0].id);
          setSelectedCategoryName(liveCats[0].name);
        }
      } catch (e) {
        console.warn('Error fetching live categories from backend:', e);
      }
    })();
  }, []);



  // When currentAreaId or currentStoreId or currentAreaName updates, re-fetch products with store-specific stock and area prices
  useEffect(() => {
    if (!currentAreaId && !currentStoreId && !currentAreaName) return;

    let isMounted = true;
    ProductService.fetchProducts({
      areaId: currentAreaId || undefined,
      storeId: currentStoreId || undefined,
    }).then((liveProducts) => {
      if (isMounted && liveProducts && liveProducts.length > 0) {
        setSelectedProduct((prev) => {
          if (!prev) return liveProducts[0];
          const matched = liveProducts.find(
            (p) => p.id === prev.id || (p as any)._id === prev.id
          );
          return matched || prev;
        });
        setSelectedBlinkitProduct((prev) => {
          if (!prev) return mapProductToBlinkit(liveProducts[0]);
          const matched = liveProducts.find(
            (p) => p.id === prev.id || (p as any)._id === prev.id
          );
          return matched ? mapProductToBlinkit(matched) : prev;
        });

        // Dynamically sync existing blinkitCart item prices without triggering server cart fetch
        setBlinkitCart((prev) => {
          const updated = { ...prev };
          let hasChanged = false;
          Object.keys(updated).forEach((cartKey) => {
            const item = updated[cartKey];
            const rawProdId = item.product.id;
            const matched = liveProducts.find(
              (p) =>
                p.id === rawProdId ||
                (p as any)._id === rawProdId ||
                p.name.toLowerCase().trim() === item.product.name.toLowerCase().trim()
            );

            let targetPrice = matched ? matched.sellingPrice : item.product.sellingPrice;
            let targetMrp = matched ? matched.mrp : item.product.mrp;
            let targetStock = matched ? (matched.stock ?? item.product.stock) : item.product.stock;

            if (matched?.variants && matched.variants.length > 0) {
              const matchedVariant = matched.variants.find((v: any) =>
                (v.id && (item.product as any).selectedVariantId === v.id) ||
                (v.label && item.product.packSize && v.label.toLowerCase().trim() === item.product.packSize.toLowerCase().trim()) ||
                (v.weightOrVolume && item.product.packSize && v.weightOrVolume.toLowerCase().trim() === item.product.packSize.toLowerCase().trim()) ||
                (v.label && (item.product as any).quantityLabel && v.label.toLowerCase().trim() === (item.product as any).quantityLabel.toLowerCase().trim())
              );
              if (matchedVariant) {
                targetPrice = matchedVariant.price ?? targetPrice;
                targetMrp = matchedVariant.mrp ?? targetMrp;
                targetStock = matchedVariant.stock ?? targetStock;
              }
            }

            if (
              item.product.sellingPrice !== targetPrice ||
              item.product.mrp !== targetMrp ||
              item.product.stock !== targetStock
            ) {
              hasChanged = true;
              updated[cartKey] = {
                ...item,
                product: {
                  ...item.product,
                  sellingPrice: targetPrice,
                  mrp: targetMrp,
                  stock: targetStock,
                },
              };
            }
          });
          if (hasChanged) {
            StorageService.saveItem(StorageService.KEYS.BLINKIT_CART, updated);
            return updated;
          }
          return prev;
        });
      }
    });

    return () => {
      isMounted = false;
    };
  }, [currentAreaId, currentStoreId, currentAreaName, catalogVersion]);

  // Re-reconcile cart whenever user navigates to Cart Screen or returns to Home Screen
  useEffect(() => {
    if ((activeScreen === 'Blinkit_Cart' || activeScreen === 'Blinkit_Home') && (currentAreaId || currentStoreId)) {
      let isCurrent = true;
      (async () => {
        // Log local cart audit before navigation reconciliation
        const localAudit = Object.entries(latestBlinkitCartRef.current).map(([key, entry]) => ({
          productId: entry.product?.id,
          variantId: (entry.product as any)?.selectedVariantId,
          productName: entry.product?.name,
          quantity: entry.quantity,
          sellingPrice: entry.product?.sellingPrice,
          mrp: entry.product?.mrp,
          canonicalCartKey: key,
        }));
        formatCartAuditLog(`BEFORE_NAV_${activeScreen}`, localAudit);

        // Await any in-flight queue mutations to prevent race conditions
        const inFlight = Array.from(cartActionQueueRef.current.values());
        if (inFlight.length > 0) {
          await Promise.allSettled(inFlight);
        }

        if (!isCurrent) return;

        const serverCart = await CartService.getServerCart(currentAreaId || undefined, currentStoreId || undefined).catch(() => null);
        if (isCurrent && serverCart) {
          syncCartFromSummary(serverCart);
        }
      })();

      return () => {
        isCurrent = false;
      };
    }
  }, [activeScreen, currentAreaId, currentStoreId, syncCartFromSummary]);

  // Save cart changes (only after hydration is complete to prevent wiping on refresh)
  useEffect(() => { 
    if (!isCartHydratedRef.current) return;
    StorageService.saveItem(StorageService.KEYS.CART, cart);
  }, [cart]);

  // Save Blinkit cart changes (only after hydration is complete to prevent wiping on refresh)
  useEffect(() => {
    if (!isCartHydratedRef.current) return;
    StorageService.saveItem(StorageService.KEYS.BLINKIT_CART, blinkitCart);
  }, [blinkitCart]);

  const cartCount = useMemo(() => cart.reduce((total, item) => total + item.quantity, 0), [cart]);
  const cartSummary = useMemo(() => CartService.calculateSummary(cart, appliedCoins, 40), [cart, appliedCoins]);

  const addToCart = (product: Product, variantId?: string) => {
    if (!isAuthenticated) {
      openAuthPrompt(
        'Please login or register with your email or mobile to add items to your cart.',
        'Add to Cart'
      );
      return;
    }
    const resolvedVariantId = variantId || (product as any).selectedVariantId;
    const bp = mapProductToBlinkit({
      ...product,
      selectedVariantId: resolvedVariantId,
    });
    updateBlinkitQty(bp, 1, resolvedVariantId);
  };

  const updateQuantity = (productId: string, delta: number, variantId?: string) => {
    const cleanId = String(productId);
    const cartKey = getCartKey(cleanId, variantId);
    const entry = blinkitCart[cartKey] || (variantId ? undefined : blinkitCart[cleanId]);
    if (entry) {
      updateBlinkitQty(entry.product, delta, variantId || (entry.product as any).selectedVariantId);
      return;
    }
    const legacyItem = cart.find((i) => {
      const pId = String(i.product.id || (i.product as any)._id);
      const vId = (i.product as any).selectedVariantId || (i.product as any).variantId;
      return pId === cleanId && (variantId ? vId === variantId : !vId);
    });
    if (legacyItem) {
      updateBlinkitQty(mapProductToBlinkit(legacyItem.product), delta, variantId);
    }
  };

  const removeFromCart = (productId: string, variantId?: string) => {
    const cleanId = String(productId);
    const cartKey = getCartKey(cleanId, variantId);
    const entry = blinkitCart[cartKey] || (variantId ? undefined : blinkitCart[cleanId]);
    if (entry) {
      updateBlinkitQty(entry.product, -entry.quantity, variantId || (entry.product as any).selectedVariantId);
      return;
    }
    const legacyItem = cart.find((i) => {
      const pId = String(i.product.id || (i.product as any)._id);
      const vId = (i.product as any).selectedVariantId || (i.product as any).variantId;
      return pId === cleanId && (variantId ? vId === variantId : !vId);
    });
    if (legacyItem) {
      updateBlinkitQty(mapProductToBlinkit(legacyItem.product), -legacyItem.quantity, variantId);
    }
  };

  const clearCart = () => {
    clearBlinkitCart();
  };

  const addAddress = (address: Address) => {
    setSelectedAddress(address);
    if (address.type === 'Current') {
      return;
    }
    setUser((prev) => { 
      const existingList = prev.savedAddresses || [];
      const isDuplicate = existingList.some((addr) => {
        if (addr.id && address.id && addr.id === address.id) return true;
        if (addr._id && address._id && addr._id === address._id) return true;
        const sameCoords =
          typeof addr.latitude === 'number' &&
          typeof address.latitude === 'number' &&
          typeof addr.longitude === 'number' &&
          typeof address.longitude === 'number' &&
          Math.abs(addr.latitude - address.latitude) < 0.0001 &&
          Math.abs(addr.longitude - address.longitude) < 0.0001;
        const sameText =
          Boolean(addr.houseFlat && address.houseFlat) &&
          addr.houseFlat?.trim().toLowerCase() === address.houseFlat?.trim().toLowerCase() &&
          addr.areaLandmark?.trim().toLowerCase() === address.areaLandmark?.trim().toLowerCase();
        return Boolean(sameCoords || sameText);
      });

      if (isDuplicate) {
        return {
          ...prev,
          savedAddresses: existingList.map((addr) =>
            (addr.id && addr.id === address.id) || (addr._id && addr._id === address._id)
              ? { ...addr, ...address }
              : addr
          ),
        };
      }

      return {
        ...prev,
        savedAddresses: [...existingList, address],
      };
    });
  };

  const placeOrder = async (
    paymentMethod: string,
    options?: { tip?: number; deliveryInstructions?: string; walletDeduction?: number; deliveryFee?: number; coinsDeduction?: number },
  ): Promise<Order> => {
    const isBlinkit = blinkitCartCount > 0;
    const activeList = isBlinkit ? blinkitCartList : cart;
    const activeCount = isBlinkit ? blinkitCartCount : cartCount;

    const orderItems = activeList.map((i: any) => ({
      productId: i.product.id,
      variantId: (i.product as any).selectedVariantId || (i.product as any).variantId || i.variantId,
      name: `${i.product.name} ${i.product.quantityLabel || i.product.packSize || ''}`.trim(),
      quantity: i.quantity,
      price: i.product.sellingPrice,
      mrp: i.product.mrp,
      imageUrl: i.product.imageUrl || '',
      quantityLabel: i.product.quantityLabel || i.product.packSize || '1 unit',
    }));

    const initialCoins = user.shoppingCoins;
    const initialWallet = walletBalance;

    // Deduct coins if redeemed (strictly NO coins earned on order placement)
    const coinsToDeduct = typeof options?.coinsDeduction === 'number'
      ? options.coinsDeduction
      : (!isBlinkit ? cartSummary.shoppingCoinDiscount : appliedCoins);

    if (coinsToDeduct > 0) {
      setUser((prev) => ({
        ...prev,
        shoppingCoins: Math.max(0, prev.shoppingCoins - coinsToDeduct),
      }));
    }

    let liveOrder: Order | null = null;
    try {
      const matchedAddrArea = matchAreaByName(
        selectedAddress.areaLandmark || (selectedAddress as any).area || currentAreaName || deliveryLocation
      );
      const resolvedLat = Number(selectedAddress.latitude) || matchedAddrArea?.lat || 23.0125;
      const resolvedLng = Number(selectedAddress.longitude) || matchedAddrArea?.lng || 72.5082;
      const resolvedAreaName = matchedAddrArea?.name || selectedAddress.areaLandmark || currentAreaName || 'Prahlad Nagar';

      // Authoritative backend creation in MongoDB Atlas
      const res = await OrderService.createOrder({
        addressId: selectedAddress.id?.startsWith('current_') || selectedAddress.id === 'default_addr' ? undefined : selectedAddress.id,
        storeId: currentStoreId || undefined,
        areaId: currentAreaId || undefined,
        paymentMethod,
        items: orderItems,
        mrpSubtotal: isBlinkit ? blinkitMrpTotal : cartSummary.subtotalMrp,
        itemSubtotal: isBlinkit ? blinkitCartTotal : cartSummary.subtotalSelling,
        productDiscount: isBlinkit ? Math.max(0, blinkitMrpTotal - blinkitCartTotal) : cartSummary.productDiscount,
        tip: options?.tip || 0,
        deliveryFee: typeof options?.deliveryFee === 'number' ? options.deliveryFee : (isBlinkit ? 25 : cartSummary.deliveryFee),
        handlingFee: isBlinkit ? 5 : cartSummary.handlingFee,
        deliveryInstructions: options?.deliveryInstructions || 'Ring bell & leave at door',
        coinsUsed: coinsToDeduct > 0 ? coinsToDeduct : undefined,
        coinsDiscount: coinsToDeduct > 0 ? coinsToDeduct : undefined,
        walletDeduction: options?.walletDeduction && options.walletDeduction > 0 ? options.walletDeduction : undefined,
        address: {
          houseFlat: selectedAddress.houseFlat || resolvedAreaName,
          areaLandmark: selectedAddress.areaLandmark || resolvedAreaName,
          city: selectedAddress.city || currentCityName || 'Ahmedabad',
          pincode: selectedAddress.pincode || matchedAddrArea?.pincode || '380015',
          latitude: resolvedLat,
          longitude: resolvedLng,
          label: selectedAddress.type || 'Home',
        },
      });

      // Deduct wallet balance only after backend successfully creates order
      if (options?.walletDeduction && options.walletDeduction > 0) {
        setWalletBalance((prev) => Math.max(0, prev - options.walletDeduction!));
      }

      const anyRes = res as any;
      if (anyRes && anyRes.success === false) {
        throw new Error(anyRes.message || 'Delivery is currently not available in your area');
      }
      const liveData = (anyRes?.success && anyRes?.data) ? anyRes.data : (anyRes?._id || anyRes?.orderNumber) ? anyRes : null;
      if (!liveData) {
        throw new Error(anyRes?.message || 'Failed to create order on server');
      }

      const livePartner = liveData.deliveryPartner || liveData.deliveryPartnerId;
      const liveItems = Array.isArray(liveData.items) && liveData.items.length > 0 ? liveData.items : orderItems;
      const liveItemSellingSubtotal = liveData.itemSubtotal ?? (isBlinkit ? blinkitCartTotal : cartSummary.subtotalSelling);
      const liveMrpSubtotal = liveData.mrpSubtotal ?? (isBlinkit ? blinkitMrpTotal : cartSummary.subtotalMrp);
      const liveProductDiscount = liveData.productDiscount ?? liveData.discount ?? (isBlinkit ? Math.max(0, blinkitMrpTotal - blinkitCartTotal) : cartSummary.productDiscount);

      liveOrder = {
        id: liveData._id || liveData.id || `ord_${Date.now()}`,
        _id: liveData._id,
        orderNumber: liveData.orderNumber || `#WUP-${Date.now().toString().slice(-6)}`,
        date: 'Just now',
        status: liveData.status || 'PLACED',
        itemCount: liveItems.length,
        items: liveItems,
        subtotal: liveItemSellingSubtotal,
        itemSubtotal: liveItemSellingSubtotal,
        mrpSubtotal: liveMrpSubtotal,
        discount: liveProductDiscount,
        productDiscount: liveProductDiscount,
        couponDiscount: liveData.couponDiscount ?? (isBlinkit ? couponDiscount : 0),
        shoppingCoinsUsed: liveData.coinsUsed ?? (isBlinkit ? (coinsToDeduct || appliedCoins) : cartSummary.shoppingCoinDiscount),
        coinsDiscount: liveData.coinsDiscount ?? (isBlinkit ? (coinsToDeduct || appliedCoins) : cartSummary.shoppingCoinDiscount),
        walletDeduction: liveData.walletDeduction ?? (options?.walletDeduction || 0),
        deliveryFee: liveData.deliveryFee ?? (typeof options?.deliveryFee === 'number' ? options.deliveryFee : (isBlinkit ? 39 : cartSummary.deliveryFee)),
        handlingFee: liveData.handlingFee ?? (isBlinkit ? 5 : cartSummary.handlingFee),
        tip: liveData.tip ?? (options?.tip || 0),
        totalAmount: liveData.totalAmount || (isBlinkit ? Math.max(0, blinkitCartTotal + (typeof options?.deliveryFee === 'number' ? options.deliveryFee : 39) + 5 - couponDiscount - (coinsToDeduct || appliedCoins) + (options?.tip || 0)) : cartSummary.totalPayable),
        deliveryAddress: selectedAddress,
        deliverySlot: 'Standard Delivery',
        paymentMethod,
        estimatedArrival: 'On Schedule',
        deliveryOtp: liveData.deliveryOtp || '4821',
        deliveryPartner: livePartner && livePartner.fullName ? {
          name: livePartner.fullName || livePartner.name,
          phone: livePartner.phoneNumber || livePartner.phone,
          vehicleNumber: livePartner.vehicleNumber,
        } : undefined,
      };
    } catch (err: any) {
      console.warn('Backend order creation error:', err);
      // Rollback optimistic balances
      if (options?.walletDeduction && options.walletDeduction > 0) {
        setWalletBalance(initialWallet);
      }
      const restoredUser = {
        ...user,
        shoppingCoins: initialCoins,
      };
      setUser(restoredUser);
      StorageService.saveItem(StorageService.KEYS.USER, restoredUser);
      setAppliedCoins(0);
      throw err;
    }

    if (!liveOrder) {
      throw new Error('Order could not be verified by backend');
    }

    const orderToSave: Order = liveOrder;

    setOrders((prev) => {
      const updated = [orderToSave, ...prev.filter((o) => o.id !== orderToSave.id && o.orderNumber !== orderToSave.orderNumber)];
      StorageService.saveItem(StorageService.KEYS.ORDERS, updated);
      return updated;
    });
    setCurrentOrder(orderToSave);
    clearCart();
    clearBlinkitCart();
    return orderToSave;
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
  };

  // --- Blinkit Cart Operations (Memoized & Strictly Deduplicated) ---
  const blinkitCartList = useMemo(() => {
    const raw = Object.values(blinkitCart).filter(
      (e) => e && Number(e.quantity) > 0 && e.product && (e.product.id || (e.product as any)?._id)
    );
    const dedupedMap = new Map<string, BlinkitCartEntry>();

    raw.forEach((entry) => {
      const pId = String(entry.product?.id || (entry.product as any)?._id || '').trim();
      if (!pId) return;
      const vId = String((entry.product as any)?.selectedVariantId || (entry.product as any)?.variantId || '').trim();
      const uniqueKey = vId ? `${pId}_${vId}` : pId;

      const price = typeof entry.product.sellingPrice === 'number' && entry.product.sellingPrice > 0
        ? entry.product.sellingPrice
        : typeof entry.product.mrp === 'number' && entry.product.mrp > 0
        ? entry.product.mrp
        : 0;

      // If an entry for this product already exists:
      // If one entry has a variant and another is variant-less, keep the variant entry.
      if (vId && dedupedMap.has(pId)) {
        dedupedMap.delete(pId);
      } else if (!vId) {
        const hasVariantEntry = Array.from(dedupedMap.keys()).some((k) => k.startsWith(`${pId}_`));
        if (hasVariantEntry) return;
      }

      dedupedMap.set(uniqueKey, {
        ...entry,
        product: {
          ...entry.product,
          sellingPrice: price,
        },
      });
    });

    return Array.from(dedupedMap.values());
  }, [blinkitCart]);

  const blinkitCartCount = useMemo(
    () => blinkitCartList.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0),
    [blinkitCartList]
  );

  const blinkitCartTotal = useMemo(
    () =>
      blinkitCartList.reduce((sum, item) => {
        const price = typeof item.product.sellingPrice === 'number' ? item.product.sellingPrice : 0;
        return sum + price * (Number(item.quantity) || 0);
      }, 0),
    [blinkitCartList]
  );

  const blinkitMrpTotal = useMemo(
    () =>
      blinkitCartList.reduce((sum, item) => {
        const mrp =
          typeof item.product.mrp === 'number'
            ? item.product.mrp
            : typeof item.product.sellingPrice === 'number'
            ? item.product.sellingPrice
            : 0;
        return sum + mrp * (Number(item.quantity) || 0);
      }, 0),
    [blinkitCartList]
  );

  const getBlinkitQty = useCallback((productId: string, variantId?: string): number => {
    if (!productId) return 0;
    const cleanPId = String(productId).trim();
    const sourceCart = latestBlinkitCartRef.current || blinkitCart;

    // 1. Direct exact variant match
    if (variantId) {
      const cleanVId = String(variantId).trim();
      const varKey = `${cleanPId}_${cleanVId}`;
      if (sourceCart[varKey]?.quantity !== undefined && sourceCart[varKey].quantity > 0) {
        return sourceCart[varKey].quantity;
      }
      if (
        sourceCart[cleanPId]?.quantity !== undefined &&
        sourceCart[cleanPId].quantity > 0 &&
        ((sourceCart[cleanPId]?.product as any)?.selectedVariantId === cleanVId ||
         (sourceCart[cleanPId]?.product as any)?.variantId === cleanVId)
      ) {
        return sourceCart[cleanPId].quantity;
      }
      // If a specific variant was requested, but not in cart, return 0 (do not fall back to other variants)
      return 0;
    }

    // 2. Direct lookup by cleanPId
    if (sourceCart[cleanPId]?.quantity !== undefined && sourceCart[cleanPId].quantity > 0) {
      return sourceCart[cleanPId].quantity;
    }

    // 3. Match across any variant or key for this product (handles multiple home sections sharing the same product)
    for (const [k, v] of Object.entries(sourceCart)) {
      if (!v || v.quantity <= 0) continue;
      const itemPId = String(v.product?.id || (v.product as any)?._id || '').trim();
      if (k === cleanPId || k.startsWith(`${cleanPId}_`) || itemPId === cleanPId) {
        return v.quantity;
      }
    }

    // 4. Legacy cart fallback only if not yet hydrated from storage
    if (!isCartHydratedRef.current) {
      const legacyItem = cart.find((i) => {
        const itemPId = String(i.product.id || (i.product as any)?._id);
        const itemVId = (i.product as any)?.selectedVariantId;
        if (itemPId !== cleanPId) return false;
        if (variantId) return itemVId === variantId;
        return true;
      });
      return legacyItem?.quantity || 0;
    }

    return 0;
  }, [blinkitCart, cart]);

  const updateBlinkitQty = (product: BlinkitProduct, delta: number, variantId?: string) => {
    if (delta > 0 && !isAuthenticated) {
      openAuthPrompt(
        'Please login or register with your email or mobile to add items to your cart.',
        'Add to Cart'
      );
      return;
    }
    const targetProdId = String(product.id || (product as any)._id || '').trim();
    if (!targetProdId) return;

    // Check if this product is ALREADY in the cart under ANY key
    let resolvedVariantId =
      variantId ||
      (product as any).selectedVariantId ||
      (product.variants && product.variants.find((v) => v.isDefault)?.id);

    let activeCartKey = getCartKey(targetProdId, resolvedVariantId);
    let existingEntry = latestBlinkitCartRef.current[activeCartKey];

    // If not found with activeCartKey and no specific variant was passed, check for un-suffixed key
    if (!existingEntry && !variantId) {
      for (const [k, v] of Object.entries(latestBlinkitCartRef.current)) {
        if (!v || v.quantity <= 0) continue;
        const pId = String(v.product?.id || (v.product as any)?._id || '').trim();
        if (k === targetProdId || pId === targetProdId) {
          activeCartKey = k;
          existingEntry = v;
          resolvedVariantId = (v.product as any)?.selectedVariantId || resolvedVariantId;
          break;
        }
      }
    }

    const currentQty = existingEntry ? existingEntry.quantity : 0;
    let finalQty: number;
    if (delta > 0) {
      const matchedVariant =
        resolvedVariantId && Array.isArray(product.variants)
          ? product.variants.find((v: any) => v.id === resolvedVariantId)
          : undefined;
      const rawVarStock =
        matchedVariant && typeof matchedVariant.stock === 'number'
          ? matchedVariant.stock
          : undefined;
      const maxStock =
        rawVarStock !== undefined
          ? Math.max(0, rawVarStock)
          : typeof product.stock === 'number'
          ? Math.max(0, product.stock)
          : 999;
      if (maxStock <= 0) return;
      finalQty = Math.min(currentQty + delta, maxStock);
    } else {
      finalQty = Math.max(0, currentQty + delta);
    }

    const effectiveProd: BlinkitProduct = {
      ...product,
      id: targetProdId,
      selectedVariantId: resolvedVariantId,
    };

    // Synchronously mutate latestBlinkitCartRef immediately
    if (finalQty <= 0) {
      delete latestBlinkitCartRef.current[activeCartKey];
      delete latestBlinkitCartRef.current[targetProdId];
    } else {
      latestBlinkitCartRef.current[activeCartKey] = {
        product: effectiveProd,
        quantity: finalQty,
      };
      // Clean up legacy un-suffixed key if variant is present
      if (resolvedVariantId && latestBlinkitCartRef.current[targetProdId]) {
        delete latestBlinkitCartRef.current[targetProdId];
      }
    }

    // Monotonic mutation sequence number per item for strict stale-response rejection
    const mutationSeq = (mutationSeqRef.current.get(activeCartKey) || 0) + 1;
    mutationSeqRef.current.set(activeCartKey, mutationSeq);
    pendingDesiredQtyRef.current.set(activeCartKey, finalQty);

    // Snapshot current state for rollback if server request fails and no newer mutation has occurred
    const prevBlinkitSnapshot = { ...blinkitCart };
    const prevCartSnapshot = [...cart];

    // Update React state immediately
    setBlinkitCart((prev) => {
      const copy = { ...prev };
      if (finalQty <= 0) {
        delete copy[activeCartKey];
        delete copy[targetProdId];
      } else {
        copy[activeCartKey] = {
          product: effectiveProd,
          quantity: finalQty,
        };
        if (resolvedVariantId && copy[targetProdId]) {
          delete copy[targetProdId];
        }
      }

      if (Object.keys(copy).length === 0) {
        StorageService.removeItem(StorageService.KEYS.BLINKIT_CART);
      } else {
        StorageService.saveItem(StorageService.KEYS.BLINKIT_CART, copy);
      }
      return copy;
    });

    setCart((prev) => {
      const cleanPrev = prev.filter((item) => {
        const itemPId = String(item.product.id || (item.product as any)._id || '');
        return itemPId !== targetProdId;
      });

      if (finalQty > 0) {
        return [...cleanPrev, { product: mapBlinkitToProduct(effectiveProd), quantity: finalQty }];
      } else {
        return cleanPrev;
      }
    });

    // Per-Product Queue: serialize network requests per unique activeCartKey and coalesce rapid clicks
    if (isAuthenticated) {
      const currentQueue = cartActionQueueRef.current.get(activeCartKey) || Promise.resolve();
      const nextQueue = currentQueue
        .then(async () => {
          const targetQty = pendingDesiredQtyRef.current.get(activeCartKey);
          if (targetQty === undefined || targetQty !== finalQty) {
            return;
          }

          const serverCart = finalQty > 0
            ? await CartService.setExactQuantityOnServer(
                targetProdId,
                finalQty,
                resolvedVariantId,
                currentAreaId || undefined,
                currentStoreId || undefined
              )
            : await CartService.removeItemFromServer(targetProdId, resolvedVariantId);

          if (mutationSeqRef.current.get(activeCartKey) === mutationSeq) {
            pendingDesiredQtyRef.current.delete(activeCartKey);
            pendingDesiredQtyRef.current.delete(targetProdId);
            if (serverCart && Array.isArray(serverCart.items)) {
              syncCartFromSummary(serverCart);
            }
          }
        })
        .catch((err) => {
          console.warn(`[CartQueue] Sync failed for ${activeCartKey}:`, err);
          if (mutationSeqRef.current.get(activeCartKey) === mutationSeq) {
            pendingDesiredQtyRef.current.delete(activeCartKey);
            pendingDesiredQtyRef.current.delete(targetProdId);
            setBlinkitCart((curr) => {
              const reverted = { ...curr };
              if (prevBlinkitSnapshot[activeCartKey]) {
                reverted[activeCartKey] = prevBlinkitSnapshot[activeCartKey];
              } else {
                delete reverted[activeCartKey];
              }
              latestBlinkitCartRef.current = reverted;
              StorageService.saveItem(StorageService.KEYS.BLINKIT_CART, reverted);
              return reverted;
            });
            setCart((curr) => {
              const filtered = curr.filter((i) => String(i.product.id || (i.product as any)._id) !== targetProdId);
              const prevItem = prevCartSnapshot.find((i) => String(i.product.id || (i.product as any)._id) === targetProdId);
              return prevItem ? [...filtered, prevItem] : filtered;
            });
          }
        });

      cartActionQueueRef.current.set(activeCartKey, nextQueue);
    }
  };

  const clearBlinkitCart = () => {
    setBlinkitCart({});
    setCart([]);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(StorageService.KEYS.BLINKIT_CART);
        window.localStorage.removeItem(StorageService.KEYS.CART);
      } catch {}
    }
    CartService.clearServerCart().catch(() => {});
  };

  const addWalletBalance = (amount: number) => {
    setWalletBalance((prev) => prev + amount);
    api.post<any>('/wallet/topup', { amount, paymentMethod: 'UPI' }).then((res) => {
      if (res.success && res.data?.balance !== undefined) {
        setWalletBalance(res.data.balance);
      }
    }).catch(() => {});
  };

  const couponDiscount =
    appliedCoupon === 'AUCC30' ? 16 :
    appliedCoupon === 'BLINKIT50' || appliedCoupon === 'WORMUP50' || appliedCoupon === 'WELCOME50' ? 50 :
    appliedCoupon === 'WORM100' || appliedCoupon === 'FIRST100' ? 100 :
    appliedCoupon === 'SAVE20' || appliedCoupon === 'FESTIVE20' ? 20 : 0;

  const applyCoupon = (code: string): boolean => {
    const clean = code.trim().toUpperCase();
    if (
      clean === 'AUCC30' ||
      clean === 'BLINKIT50' ||
      clean === 'WORMUP50' ||
      clean === 'WELCOME50' ||
      clean === 'WORM100' ||
      clean === 'FIRST100' ||
      clean === 'SAVE20' ||
      clean === 'FESTIVE20'
    ) {
      setAppliedCoupon(clean);
      return true;
    }
    return false;
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
  };

  // Memoised context value — prevents every useApp() consumer from re-rendering
  // when an unrelated piece of AppProvider state changes.
  const contextValue = useMemo(() => ({
    activeScreen,
    setActiveScreen: navigateTo,
    goBack,
    canGoBack,
    user,
    setUser,
    selectedAddress,
    selectedAddressId,
    selectedAddressSource,
    setSelectedAddress,
    setActiveDeliveryAddress,
    setActiveGpsLocation,
    addAddress,
    cart,
    cartCount,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    cartSummary,
    syncCartFromSummary,
    appliedCoins,
    setAppliedCoins,
    orders,
    currentOrder,
    setCurrentOrder,
    placeOrder,
    selectedProduct,
    setSelectedProduct,
    selectedCategoryId,
    setSelectedCategoryId,
    selectedCategoryIds,
    setSelectedCategoryIds,
    selectedCategoryName,
    setSelectedCategoryName,
    navigateToProductListing,
    searchQuery,
    setSearchQuery,
    isVoiceSearchActive,
    setIsVoiceSearchActive,
    filters,
    setFilters,
    resetFilters,
    isJumperVisible,
    setJumperVisible,
    // Blinkit extensions
    walletBalance,
    setWalletBalance,
    addWalletBalance,
    hideSensitiveItems,
    setHideSensitiveItems,
    appearance,
    setAppearance,
    deliveryLocation,
    setDeliveryLocation,
    isLocationModalVisible,
    setLocationModalVisible,
    isDistrictModalVisible,
    setDistrictModalVisible,
    blinkitCart,
    blinkitCartList,
    blinkitCartCount,
    blinkitCartTotal,
    blinkitMrpTotal,
    updateBlinkitQty,
    getBlinkitQty,
    clearBlinkitCart,
    appliedCoupon,
    couponDiscount,
    applyCoupon,
    removeCoupon,
    selectedBlinkitProduct,
    setSelectedBlinkitProduct,
    wishlist,
    toggleWishlist,
    isInWishlist,
    clearWishlist,
    currentAreaId,
    currentAreaName,
    currentCityName,
    setCurrentCityName,
    currentCityId,
    setCurrentCityId,
    currentStoreId,
    currentStoreName,
    isServiceable,
    setIsServiceable,
    deliveryEtaMinutes,
    setDeliveryEtaMinutes,
    setCurrentArea,
    setCurrentStore,
    catalogVersion,
    locationError,
    setLocationError,
    authVerificationId,
    setAuthVerificationId,
    tempRegistration,
    setTempRegistration,
    isAuthenticated,
    handleOnboardingSkip,
    logout,
    liveCheckoutState,
    emitCheckoutChange,
    isAuthPromptVisible,
    authPromptMessage,
    authPromptActionName,
    openAuthPrompt,
    closeAuthPrompt,
    requestLocationPermissionAndDetect,
  }), [
    activeScreen, navigateTo, goBack, canGoBack,
    user, selectedAddress, selectedAddressId, selectedAddressSource,
    setSelectedAddress, setActiveDeliveryAddress, setActiveGpsLocation, addAddress,
    cart, cartCount, addToCart, removeFromCart, updateQuantity, clearCart, cartSummary, syncCartFromSummary,
    appliedCoins, orders, currentOrder, placeOrder,
    selectedProduct, selectedCategoryId, selectedCategoryIds, selectedCategoryName,
    navigateToProductListing, searchQuery, isVoiceSearchActive, filters, isJumperVisible,
    walletBalance, addWalletBalance, hideSensitiveItems, appearance,
    deliveryLocation, isLocationModalVisible, isDistrictModalVisible,
    blinkitCart, blinkitCartList, blinkitCartCount, blinkitCartTotal, blinkitMrpTotal,
    updateBlinkitQty, getBlinkitQty, clearBlinkitCart,
    appliedCoupon, couponDiscount, applyCoupon, removeCoupon,
    selectedBlinkitProduct, wishlist, toggleWishlist, isInWishlist, clearWishlist,
    currentAreaId, currentAreaName, currentCityName, currentCityId,
    currentStoreId, currentStoreName, isServiceable, deliveryEtaMinutes,
    setCurrentArea, setCurrentStore, catalogVersion, locationError,
    authVerificationId, tempRegistration, isAuthenticated,
    handleOnboardingSkip, logout,
    liveCheckoutState, emitCheckoutChange,
    isAuthPromptVisible, authPromptMessage, authPromptActionName,
    openAuthPrompt, closeAuthPrompt, requestLocationPermissionAndDetect,
  ]);

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
