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
  { tab: 'AgentDashboardsPage', label: 'Agent Dashboards' },
  { tab: 'VendorDashboardsPage', label: 'Vendor Dashboards' },
  { tab: 'CustomerDashboardsPage', label: 'Customer Dashboards' },
  { tab: 'PurchaseDashboardsPage', label: 'Purchase Dashboards' },
];

interface ModuleSubItem {
  key: string;
  label: string;
  tab?: ActiveTab;
  subView?: ActiveSubView;
  locationSubTab?: 'Cities' | 'Pincodes';
}

interface ModuleGroup {
  id: string;
  label: string;
  icon: any;
  iconColor: string;
  items: ModuleSubItem[];
}

const MODULE_GROUPS: ModuleGroup[] = [
  {
    id: 'users_approvals',
    label: 'Users & Approvals',
    icon: Users,
    iconColor: '#7C3AED',
    items: [
      { key: 'Approvals', label: 'Pending Approvals', tab: 'Approvals' },
      { key: 'Users', label: 'Customer Management', tab: 'Users' },
      { key: 'BlueTick', label: 'Blue Tick', tab: 'BlueTick' },
    ],
  },
  {
    id: 'stores_vendors',
    label: 'Stores & Vendors',
    icon: Store,
    iconColor: '#EC4899',
    items: [
      { key: 'Stores', label: 'Dark Stores & Hubs', tab: 'Stores' },
      { key: 'DarkStoreRequests', label: 'Dark Store Requests', tab: 'DarkStoreRequests' },
      { key: 'Vendors', label: 'Local Store Vendors', tab: 'Vendors' },
      { key: 'VendorRequests', label: 'Vendor Requests', tab: 'VendorRequests' },
      { key: 'VendorCollections', label: 'Vendor Collections & Payouts', tab: 'VendorCollections' },
      { key: 'LocalStoreTransactions', label: 'Local Store Transactions', tab: 'LocalStoreTransactions' },
      { key: 'OfflinePurchaseHistory', label: 'Offline Purchase History', tab: 'OfflinePurchaseHistory' },
      { key: 'Inventory', label: 'Dark Store Inventory', tab: 'Inventory' },
    ],
  },
  {
    id: 'orders_dispatch',
    label: 'Orders & Dispatch',
    icon: ShoppingBag,
    iconColor: '#4F46E5',
    items: [
      { key: 'Orders', label: 'Live Orders & 11 Stages', tab: 'Orders' },
      { key: 'Staff', label: 'Staff & Fleet Dispatch', tab: 'Staff' },
    ],
  },
  {
    id: 'locations_pricing',
    label: 'Locations & Pricing',
    icon: MapPin,
    iconColor: '#10B981',
    items: [
      { key: 'Locations_Cities', label: 'Cities & Operational Areas', tab: 'Locations', locationSubTab: 'Cities' },
      { key: 'MasterCities', label: 'Cities, States & Countries', tab: 'MasterCities' },
      { key: 'Locations_Pincodes', label: 'GeoJSON Pincodes & Serviceability', tab: 'Locations', locationSubTab: 'Pincodes' },
      { key: 'Prices', label: 'Area Dynamic Pricing', tab: 'Prices' },
      { key: 'GpsRequests', label: 'GPS & Pincode Requests', tab: 'GpsRequests' },
    ],
  },
  {
    id: 'riders_payouts',
    label: 'Riders & Payouts',
    icon: UserCheck,
    iconColor: '#059669',
    items: [
      { key: 'PayoutRates', label: 'Rider Payout Rates (Per-KM)', tab: 'PayoutRates' },
    ],
  },
  {
    id: 'catalog_marketing',
    label: 'Catalog & Marketing',
    icon: Megaphone,
    iconColor: '#DB2777',
    items: [
      { key: 'Categories', label: 'Dark Store Categories', tab: 'Categories' },
      { key: 'CategorySections', label: 'Category Page Sections', tab: 'CategorySections' },
      { key: 'BusinessCategories', label: 'Local Store Categories', tab: 'BusinessCategories' },
      { key: 'Marketing', label: 'Marketing & Campaigns', tab: 'Marketing' },
      { key: 'Banners', label: 'App Banners & Promotions', tab: 'Banners' },
    ],
  },
  {
    id: 'finance_wallets',
    label: 'Finance & Wallets',
    icon: Wallet,
    iconColor: '#8B5CF6',
    items: [
      { key: 'Wallets', label: 'Wallets & Revenue (3-Way)', tab: 'Wallets' },
      { key: 'ShoppingCoin', label: 'Shopping Coin Ledger', subView: 'ShoppingCoin' },
      { key: 'TransactionReport', label: 'Transaction Report', tab: 'TransactionReport' },
      { key: 'PointsReport', label: 'Points Purchase Report', tab: 'PointsReport' },
    ],
  },
  {
    id: 'support_system',
    label: 'Support & System',
    icon: LifeBuoy,
    iconColor: '#0284C7',
    items: [
      { key: 'Support', label: 'Customer Support Requests', tab: 'Support' },
      { key: 'VendorSupport', label: 'Vendor & Dark Store Support', tab: 'VendorSupport' },
      { key: 'RiderSupport', label: 'Rider Support', tab: 'RiderSupport' },
      { key: 'AuditLogs', label: 'Security & Audit Logs', subView: 'AuditLogs' },
      { key: 'Dashboard', label: 'Dashboard & Telemetry', tab: 'Dashboard' },
      { key: 'PlatformSettings', label: 'Settings', tab: 'PlatformSettingsPage' },
      { key: 'Design', label: 'Design', tab: 'DesignPage' },
    ],
  },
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
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const isItemActive = (item: ModuleSubItem) => {
    if (item.subView) return subView === item.subView;
    if (item.tab === 'Locations') {
      if (activeTab !== 'Locations' || subView !== 'none') return false;
      return item.locationSubTab === 'Pincodes'
        ? locationSubTab === 'Pincodes'
        : locationSubTab !== 'Pincodes';
    }
    return activeTab === item.tab && subView === 'none';
  };

  // Auto-expand the group containing the active route
  useEffect(() => {
    const activeGroup = MODULE_GROUPS.find((g) => g.items.some(isItemActive));
    if (activeGroup) {
      setOpenGroups((prev) => ({ ...prev, [activeGroup.id]: true }));
    }
  }, [activeTab, subView, locationSubTab]);

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };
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

              <Text style={[styles.menuSectionTitle, { marginTop: 12 }]}>MODULES</Text>

              {MODULE_GROUPS.map((group) => {
                const IconComp = group.icon;
                const hasActiveChild = group.items.some(isItemActive);
                const isOpen = Boolean(openGroups[group.id]);

                return (
                  <View key={group.id}>
                    <TouchableOpacity
                      style={[styles.menuItem, hasActiveChild && styles.menuItemActive]}
                      onPress={() => toggleGroup(group.id)}
                      activeOpacity={0.75}
                    >
                      <View style={[styles.iconContainer, hasActiveChild && styles.iconActive]}>
                        <IconComp
                          size={18}
                          color={hasActiveChild ? COLORS.white : group.iconColor}
                        />
                      </View>
                      <Text
                        style={[styles.menuLabel, hasActiveChild && styles.menuLabelActive]}
                        numberOfLines={1}
                      >
                        {group.label}
                      </Text>
                      {isOpen ? (
                        <ChevronUp size={16} color={COLORS.secondaryText} />
                      ) : (
                        <ChevronDown size={16} color={COLORS.secondaryText} />
                      )}
                    </TouchableOpacity>

                    {isOpen && (
                      <View style={styles.subMenuContainer}>
                        {group.items.map((item) => {
                          const isActive = isItemActive(item);
                          return (
                            <TouchableOpacity
                              key={item.key}
                              style={[styles.subMenuItem, isActive && styles.subMenuItemActive]}
                              onPress={() => {
                                if (item.subView) {
                                  handleNavigateSubView(item.subView);
                                } else if (item.tab) {
                                  if (item.locationSubTab) {
                                    setLocationSubTab(item.locationSubTab);
                                  }
                                  handleNavigateTab(item.tab);
                                }
                              }}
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
                  </View>
                );
              })}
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
