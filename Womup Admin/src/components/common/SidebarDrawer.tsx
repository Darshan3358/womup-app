import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  ScrollView,
  Modal,
  Image,
  Platform,
  StatusBar,
  Animated,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  X,
  LayoutDashboard,
  Users,
  Tag,
  Package,
  ShoppingBag,
  UserCheck,
  Megaphone,
  Coins,
  ShieldCheck,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Home,
  LogOut,
  Store,
  MapPin,
  Layers,
  FolderTree,
  Wallet,
  LifeBuoy,
} from 'lucide-react-native';
import { COLORS, GRADIENTS, RADIUS, SPACING } from '../../theme';
import { useAdminState, ActiveTab, ActiveSubView } from '../../context/AdminStateContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DRAWER_WIDTH = Math.min(Math.round(SCREEN_WIDTH * 0.82), 340);

const DASHBOARD_DROPDOWN_ITEMS: { tab: ActiveTab; label: string }[] = [
  { tab: 'GeneralDashboardPage', label: 'General Dashboard' },
  { tab: 'FinancialReportPage', label: 'Financial Report' },
  { tab: 'PointPurchaseReportPage', label: 'Point Purchase Report' },
  { tab: 'TargetReportPage', label: 'Target Report' },
  { tab: 'TransactionPage', label: 'Transaction' },
  { tab: 'ReferralTreeNewPage', label: 'Referral Tree New' },
  { tab: 'VendorDashboardsPage', label: 'Vendor Dashboards' },
  { tab: 'CustomerDashboardsPage', label: 'Customer Dashboards' },
  { tab: 'PurchaseDashboardsPage', label: 'Purchase Dashboards' },
];

export const SidebarDrawer: React.FC = () => {
  const {
    isSidebarOpen,
    setIsSidebarOpen,
    activeTab,
    setActiveTab,
    subView,
    setSubView,
    locationSubTab,
    setLocationSubTab,
    adminUser,
    adminSponsorId,
    logoutAdmin,
  } = useAdminState();

  const insets = useSafeAreaInsets();
  const [isDashboardsOpen, setIsDashboardsOpen] = useState(true);
  const slideAnim = useRef(new Animated.Value(DRAWER_WIDTH)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isSidebarOpen) {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 240,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 240,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: DRAWER_WIDTH,
          duration: 180,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 180,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    }
  }, [isSidebarOpen]);

  const handleClose = () => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: DRAWER_WIDTH,
        duration: 180,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start(() => {
      setIsSidebarOpen(false);
    });
  };

  const handleNavigateTab = (tab: ActiveTab) => {
    setSubView('none');
    setActiveTab(tab);
    handleClose();
  };

  const handleNavigateSubView = (sub: ActiveSubView) => {
    setSubView(sub);
    handleClose();
  };

  if (!isSidebarOpen) {
    return null;
  }

  return (
    <Modal
      visible={isSidebarOpen}
      transparent
      animationType="none"
      onRequestClose={handleClose}
      statusBarTranslucent={true}
      hardwareAccelerated={true}
    >
      <View style={styles.modalRoot}>
        {/* Visual backdrop only. It must never intercept scroll gestures. */}
        <Animated.View
          pointerEvents="none"
          style={[styles.backdropOverlay, { opacity: fadeAnim }]}
        />

        {/* Dismiss touches are limited to the area OUTSIDE the drawer. */}
        <Pressable
          style={[styles.dismissArea, { right: DRAWER_WIDTH }]}
          onPress={handleClose}
          accessibilityLabel="Close Drawer"
        />

        {/* The drawer is above the dismiss area and owns all touches inside it. */}
        <Animated.View
          pointerEvents="auto"
          style={[
            styles.drawerPanel,
            {
              width: DRAWER_WIDTH,
              transform: [{ translateX: slideAnim }],
            },
          ]}
        >
            {/* One scroll container for the complete sidebar: header, menu and footer. */}
            <ScrollView
              style={styles.sidebarScroll}
              contentContainerStyle={[
                styles.sidebarScrollContent,
                { paddingBottom: Math.max(insets.bottom, 16) + 16 },
              ]}
              showsVerticalScrollIndicator={true}
              persistentScrollbar={true}
              scrollEnabled={true}
              nestedScrollEnabled={false}
              keyboardShouldPersistTaps="handled"
              bounces={false}
              overScrollMode="auto"
              directionalLockEnabled={true}
              removeClippedSubviews={false}
              scrollEventThrottle={16}
            >
              {/* Top Branding Header */}
              <LinearGradient
              colors={GRADIENTS.navyHeader}
              style={[
                styles.drawerHeader,
                {
                  paddingTop: Math.max(
                    insets.top + (Platform.OS === 'android' ? 10 : 6),
                    Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 8 : 40,
                  ),
                },
              ]}
            >
              <View style={styles.headerTop}>
                <View style={styles.brandRow}>
                  <Image
                    source={require('../../../assets/womup_logo.png')}
                    style={styles.logoBadge}
                    resizeMode="contain"
                  />
                  <Text style={styles.brandName}>Womup Admin</Text>
                </View>

                <TouchableOpacity
                  style={styles.closeBtn}
                  onPress={handleClose}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  activeOpacity={0.7}
                >
                  <X size={20} color={COLORS.white} />
                </TouchableOpacity>
              </View>

              {/* Admin User Profile Card */}
              <View style={styles.adminProfileCard}>
                <Image
                  source={require('../../../assets/womup_logo.png')}
                  style={styles.adminAvatar}
                  resizeMode="contain"
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.adminName} numberOfLines={1}>
                    {adminUser?.name || 'SuperAdmin'}
                  </Text>
                  <Text style={styles.adminRole} numberOfLines={1}>
                    Sponsor: {adminSponsorId || 'WORMUP001'}
                  </Text>
                </View>
                <View style={styles.statusBadge}>
                  <Text style={styles.statusBadgeText}>ROOT</Text>
                </View>
              </View>
            </LinearGradient>

            {/* All menu items remain in the same main sidebar scroll view. */}
            <View style={styles.menuContent}>
              <Text style={styles.menuSectionTitle}>DASHBOARDS</Text>

              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => setIsDashboardsOpen((prev) => !prev)}
                activeOpacity={0.75}
              >
                <View style={styles.iconContainer}>
                  <Home size={18} color="#3B82F6" />
                </View>
                <Text style={styles.menuLabel}>Dashboards</Text>
                {isDashboardsOpen ? (
                  <ChevronUp size={16} color={COLORS.secondaryText} />
                ) : (
                  <ChevronDown size={16} color={COLORS.secondaryText} />
                )}
              </TouchableOpacity>

              {isDashboardsOpen && (
                <View style={styles.subMenuContainer}>
                  {DASHBOARD_DROPDOWN_ITEMS.map((item) => {
                    const isActive = activeTab === item.tab && subView === 'none';
                    return (
                      <TouchableOpacity
                        key={item.tab}
                        style={[styles.subMenuItem, isActive && styles.subMenuItemActive]}
                        onPress={() => handleNavigateTab(item.tab)}
                        activeOpacity={0.75}
                      >
                        <View
                          style={[
                            styles.subMenuBullet,
                            isActive && styles.subMenuBulletActive,
                          ]}
                        />
                        <Text
                          style={[
                            styles.subMenuLabel,
                            isActive && styles.subMenuLabelActive,
                          ]}
                          numberOfLines={1}
                        >
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <Text style={[styles.menuSectionTitle, { marginTop: 12 }]}>PRIMARY MODULES</Text>

                {/* 1. Dashboard */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'Dashboard' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('Dashboard')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'Dashboard' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <LayoutDashboard
                      size={18}
                      color={
                        activeTab === 'Dashboard' && subView === 'none'
                          ? COLORS.white
                          : COLORS.purple
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'Dashboard' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Dashboard & Telemetry
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 2. Pending Approvals Hub */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'Approvals' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('Approvals')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'Approvals' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <ShieldCheck
                      size={18}
                      color={
                        activeTab === 'Approvals' && subView === 'none' ? COLORS.white : '#DC2626'
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'Approvals' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    🛡️ Pending Approvals
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 3. Customer Management */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'Users' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('Users')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'Users' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <Users
                      size={18}
                      color={
                        activeTab === 'Users' && subView === 'none' ? COLORS.white : COLORS.purple
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'Users' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Customer Management
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 3b. Customer Referral Tree */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'ReferralTree' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('ReferralTree')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'ReferralTree' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <FolderTree
                      size={18}
                      color={
                        activeTab === 'ReferralTree' && subView === 'none' ? COLORS.white : '#7C3AED'
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'ReferralTree' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Referral Tree Explorer
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 3c. GPS & Pincode Requests */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'GpsRequests' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('GpsRequests')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'GpsRequests' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <MapPin
                      size={18}
                      color={
                        activeTab === 'GpsRequests' && subView === 'none' ? COLORS.white : '#0284C7'
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'GpsRequests' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    📍 GPS & Pincode Requests
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 4. Area Dynamic Pricing */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'Prices' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('Prices')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'Prices' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <Tag
                      size={18}
                      color={
                        activeTab === 'Prices' && subView === 'none' ? COLORS.white : COLORS.purple
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'Prices' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Area Dynamic Pricing
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 5. Dark Store Inventory */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'Inventory' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('Inventory')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'Inventory' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <Package
                      size={18}
                      color={
                        activeTab === 'Inventory' && subView === 'none'
                          ? COLORS.white
                          : COLORS.purple
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'Inventory' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Dark Store Inventory
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 6. Live Orders */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'Orders' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('Orders')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'Orders' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <ShoppingBag
                      size={18}
                      color={
                        activeTab === 'Orders' && subView === 'none' ? COLORS.white : COLORS.purple
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'Orders' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Live Orders & 11 Stages
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 7. Staff Management */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'Staff' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('Staff')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'Staff' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <UserCheck
                      size={18}
                      color={
                        activeTab === 'Staff' && subView === 'none' ? COLORS.white : COLORS.purple
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'Staff' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Staff & Fleet Dispatch
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 8. Marketing */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'Marketing' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('Marketing')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'Marketing' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <Megaphone
                      size={18}
                      color={
                        activeTab === 'Marketing' && subView === 'none'
                          ? COLORS.white
                          : COLORS.purple
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'Marketing' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Marketing & Campaigns
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 8b. App Banners & Promotions */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'Banners' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('Banners')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'Banners' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <Megaphone
                      size={18}
                      color={
                        activeTab === 'Banners' && subView === 'none' ? COLORS.white : '#DB2777'
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'Banners' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    App Banners & Promotions
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 9. Dark Stores & Hubs */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'Stores' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('Stores')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'Stores' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <Store
                      size={18}
                      color={
                        activeTab === 'Stores' && subView === 'none' ? COLORS.white : COLORS.hotPink
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'Stores' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Dark Stores & Hubs
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 10. Local Store Vendors */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'Vendors' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('Vendors')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'Vendors' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <Coins
                      size={18}
                      color={
                        activeTab === 'Vendors' && subView === 'none' ? COLORS.white : '#D97706'
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'Vendors' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Local Store Vendors
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 10b. Vendor Collections & Settlements */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'VendorCollections' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('VendorCollections')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'VendorCollections' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <Coins
                      size={18}
                      color={
                        activeTab === 'VendorCollections' && subView === 'none'
                          ? COLORS.white
                          : '#059669'
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'VendorCollections' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Vendor Collections & Payouts
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'OfflinePurchaseHistory' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('OfflinePurchaseHistory')}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'OfflinePurchaseHistory' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <Store
                      size={18}
                      color={
                        activeTab === 'OfflinePurchaseHistory' && subView === 'none'
                          ? COLORS.white
                          : COLORS.secondary
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'OfflinePurchaseHistory' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Offline Purchase History
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'BlueTick' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('BlueTick')}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'BlueTick' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <Store
                      size={18}
                      color={
                        activeTab === 'BlueTick' && subView === 'none'
                          ? COLORS.white
                          : COLORS.secondary
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'BlueTick' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Blue Tick
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'TransactionReport' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('TransactionReport')}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'TransactionReport' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <Store
                      size={18}
                      color={
                        activeTab === 'TransactionReport' && subView === 'none'
                          ? COLORS.white
                          : COLORS.secondary
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'TransactionReport' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Transaction Report
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 11. Cities & Operational Areas */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'Locations' &&
                      locationSubTab !== 'Pincodes' &&
                      subView === 'none' &&
                      styles.menuItemActive,
                  ]}
                  onPress={() => {
                    setLocationSubTab('Cities');
                    handleNavigateTab('Locations');
                  }}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'Locations' &&
                        locationSubTab !== 'Pincodes' &&
                        subView === 'none' &&
                        styles.iconActive,
                    ]}
                  >
                    <MapPin
                      size={18}
                      color={
                        activeTab === 'Locations' &&
                        locationSubTab !== 'Pincodes' &&
                        subView === 'none'
                          ? COLORS.white
                          : COLORS.success
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'Locations' &&
                        locationSubTab !== 'Pincodes' &&
                        subView === 'none' &&
                        styles.menuLabelActive,
                    ]}
                  >
                    Cities & Operational Areas
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 12. GeoJSON Pincodes & Serviceability */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'Locations' &&
                      locationSubTab === 'Pincodes' &&
                      subView === 'none' &&
                      styles.menuItemActive,
                  ]}
                  onPress={() => {
                    setLocationSubTab('Pincodes');
                    handleNavigateTab('Locations');
                  }}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'Locations' &&
                        locationSubTab === 'Pincodes' &&
                        styles.iconActive,
                    ]}
                  >
                    <Layers
                      size={18}
                      color={
                        activeTab === 'Locations' && locationSubTab === 'Pincodes'
                          ? COLORS.white
                          : COLORS.purple
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'Locations' &&
                        locationSubTab === 'Pincodes' &&
                        styles.menuLabelActive,
                    ]}
                  >
                    GeoJSON Pincodes & Serviceability
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 13. Categories & Subcategories */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'Categories' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('Categories')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'Categories' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <FolderTree
                      size={18}
                      color={
                        activeTab === 'Categories' && subView === 'none'
                          ? COLORS.white
                          : COLORS.purple
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'Categories' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Categories & Sub-Cats
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 14. Rider Per-KM Payout Rates */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'PayoutRates' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('PayoutRates')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'PayoutRates' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <Coins
                      size={18}
                      color={
                        activeTab === 'PayoutRates' && subView === 'none' ? COLORS.white : '#10B981'
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'PayoutRates' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Rider Payout Rates (Per-KM)
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 15. Wallets & Payment Revenue */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'Wallets' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('Wallets')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'Wallets' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <Wallet
                      size={18}
                      color={
                        activeTab === 'Wallets' && subView === 'none' ? COLORS.white : '#8B5CF6'
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'Wallets' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Wallets & Revenue (3-Way)
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                <Text style={[styles.menuSectionTitle, { marginTop: SPACING.md }]}>
                  EXTENDED SYSTEMS
                </Text>

                {/* 16. Shopping Coin Ledger */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    subView === 'ShoppingCoin' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateSubView('ShoppingCoin')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      subView === 'ShoppingCoin' && styles.iconActive,
                    ]}
                  >
                    <Coins
                      size={18}
                      color={subView === 'ShoppingCoin' ? COLORS.white : COLORS.hotPink}
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      subView === 'ShoppingCoin' && styles.menuLabelActive,
                    ]}
                  >
                    Shopping Coin Ledger
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 17. Security Audit Logs */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    subView === 'AuditLogs' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateSubView('AuditLogs')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[styles.iconContainer, subView === 'AuditLogs' && styles.iconActive]}
                  >
                    <ShieldCheck
                      size={18}
                      color={subView === 'AuditLogs' ? COLORS.white : COLORS.blue}
                    />
                  </View>
                  <Text
                    style={[styles.menuLabel, subView === 'AuditLogs' && styles.menuLabelActive]}
                  >
                    Security & Audit Logs
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 18. Points Purchase Report */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'PointsReport' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('PointsReport')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'PointsReport' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <Coins
                      size={18}
                      color={
                        activeTab === 'PointsReport' && subView === 'none' ? COLORS.white : '#DB2777'
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'PointsReport' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Points Purchase Report
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>

                {/* 19. Customer Support Requests */}
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    activeTab === 'Support' && subView === 'none' && styles.menuItemActive,
                  ]}
                  onPress={() => handleNavigateTab('Support')}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      activeTab === 'Support' && subView === 'none' && styles.iconActive,
                    ]}
                  >
                    <LifeBuoy
                      size={18}
                      color={
                        activeTab === 'Support' && subView === 'none' ? COLORS.white : '#7C3AED'
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.menuLabel,
                      activeTab === 'Support' && subView === 'none' && styles.menuLabelActive,
                    ]}
                  >
                    Customer Support Requests
                  </Text>
                  <ChevronRight size={16} color={COLORS.secondaryText} />
                </TouchableOpacity>
            </View>

            {/* Sign-out stays in the same scroll area so it is reachable on short screens. */}
            <View
              style={[
                styles.drawerFooter,
                { paddingBottom: Math.max(insets.bottom, 12) + (Platform.OS === 'android' ? 6 : 0) },
              ]}
            >
              <TouchableOpacity
                style={styles.logoutBtn}
                onPress={() => {
                  logoutAdmin();
                  handleClose();
                }}
                activeOpacity={0.8}
              >
                <LogOut size={16} color={COLORS.error} style={{ marginRight: 8 }} />
                <Text style={styles.logoutText}>Admin Sign Out</Text>
              </TouchableOpacity>
            </View>
            </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  backdropOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  dismissArea: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    zIndex: 1,
  },
  drawerPanel: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: DRAWER_WIDTH,
    minWidth: DRAWER_WIDTH,
    maxWidth: DRAWER_WIDTH,
    backgroundColor: COLORS.white,
    flexDirection: 'column',
    zIndex: 2,
    elevation: 24,
    shadowColor: '#000',
    shadowOffset: { width: -4, height: 0 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
  },
  drawerHeader: {
    paddingBottom: SPACING.md,
    paddingHorizontal: SPACING.md,
    borderBottomLeftRadius: RADIUS.card,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoBadge: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.pill,
    marginRight: 8,
  },
  brandName: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  adminProfileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: RADIUS.card,
    padding: SPACING.sm,
  },
  adminAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginRight: 10,
  },
  adminName: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '700',
  },
  adminRole: {
    color: COLORS.lightPink,
    fontSize: 11,
    marginTop: 1,
  },
  statusBadge: {
    backgroundColor: 'rgba(34, 168, 107, 0.35)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  statusBadgeText: {
    color: COLORS.success,
    fontSize: 9,
    fontWeight: '800',
  },
  sidebarScroll: {
    flex: 1,
    width: '100%',
    minHeight: 0,
    alignSelf: 'stretch',
  },
  sidebarScrollContent: {
    flexGrow: 1,
    flexDirection: 'column',
  },
  menuContent: {
    paddingHorizontal: 10,
    paddingTop: 12,
    paddingBottom: 12,
  },
  menuSectionTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 0.8,
    marginBottom: SPACING.sm,
    paddingHorizontal: 4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: RADIUS.card,
    marginBottom: 4,
  },
  menuItemActive: {
    backgroundColor: COLORS.lightPink,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.cardBackground,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    flexShrink: 0,
  },
  iconActive: {
    backgroundColor: COLORS.hotPink,
  },
  menuLabel: {
    flex: 1,
    minWidth: 0,
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  menuLabelActive: {
    fontWeight: '700',
    color: COLORS.hotPink,
  },
  subMenuContainer: {
    paddingLeft: 20,
    marginBottom: 6,
  },
  subMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: RADIUS.input,
    marginBottom: 2,
  },
  subMenuItemActive: {
    backgroundColor: COLORS.lightPink,
  },
  subMenuBullet: {
    width: 7,
    height: 7,
    borderRadius: 4,
    borderWidth: 1.4,
    borderColor: '#94A3B8',
    marginRight: 12,
  },
  subMenuBulletActive: {
    borderColor: COLORS.hotPink,
    backgroundColor: COLORS.hotPink,
  },
  subMenuLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: '#475569',
  },
  subMenuLabelActive: {
    color: COLORS.hotPink,
    fontWeight: '700',
  },
  drawerFooter: {
    flexShrink: 0,
    padding: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FCECEE',
    paddingVertical: 10,
    borderRadius: RADIUS.input,
  },
  logoutText: {
    color: COLORS.error,
    fontWeight: '700',
    fontSize: 13,
  },
});
