import React, { useState, useEffect } from 'react';
import { StyleSheet, View, StatusBar, Platform } from 'react-native';
import * as Updates from 'expo-updates';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AdminStateProvider, useAdminState } from './src/context/AdminStateContext';
import { Header } from './src/components/common/Header';
import { BottomNav } from './src/components/common/BottomNav';
import { SidebarDrawer } from './src/components/common/SidebarDrawer';
import { SplashScreen } from './src/components/common/SplashScreen';
import { COLORS } from './src/theme';

// Primary Screens
import { DashboardScreen } from './src/screens/DashboardScreen';
import { CustomersScreen } from './src/screens/CustomersScreen';
import { AreaPricingScreen } from './src/screens/AreaPricingScreen';
import { InventoryScreen } from './src/screens/InventoryScreen';
import { OrdersScreen } from './src/screens/OrdersScreen';
import { StaffScreen } from './src/screens/StaffScreen';
import { MarketingScreen } from './src/screens/MarketingScreen';
import { StoresManagementScreen } from './src/screens/StoresManagementScreen';
import { VendorsManagementScreen } from './src/screens/VendorsManagementScreen';
import { VendorRequestsScreen } from './src/screens/VendorRequestsScreen';
import { DarkStoreRequestsScreen } from './src/screens/DarkStoreRequestsScreen';
import { LocalStoreTransactionsScreen } from './src/screens/LocalStoreTransactionsScreen';
import { MasterCitiesScreen } from './src/screens/MasterCitiesScreen';
import { LocationManagementScreen } from './src/screens/LocationManagementScreen';
import { CategoryManagementScreen } from './src/screens/CategoryManagementScreen';
import { PayoutRatesScreen } from './src/screens/PayoutRatesScreen';
import { WalletsRevenueScreen } from './src/screens/WalletsRevenueScreen';
import { ApprovalHubScreen } from './src/screens/ApprovalHubScreen';
import { GpsLocationRequestsScreen } from './src/screens/GpsLocationRequestsScreen';
import { BannerPromotionScreen } from './src/screens/BannerPromotionScreen';
import { PointsPurchaseReportScreen } from './src/screens/PointsPurchaseReportScreen';
import { SupportRequestsScreen } from './src/screens/SupportRequestsScreen';
import { RoleSupportTicketsScreen } from './src/screens/RoleSupportTicketsScreen';
import { ReferralTreeScreen } from './src/screens/ReferralTreeScreen';
import { VendorCollectionsScreen } from './src/screens/VendorCollectionsScreen';
import { OfflinePurchaseHistoryScreen } from './src/screens/OfflinePurchaseHistoryScreen';
import { BlueTickScreen } from './src/screens/BlueTickScreen';
import { TransactionReportScreen } from './src/screens/TransactionReportScreen';
import { PendingKycScreen } from './src/screens/PendingKycScreen';
import { PlatformSettingsScreen } from './src/screens/PlatformSettingsScreen';
import { DesignThemeScreen } from './src/screens/DesignThemeScreen';
import { BusinessCategoryScreen } from './src/screens/BusinessCategoryScreen';
import { CategorySectionsScreen } from './src/screens/CategorySectionsScreen';

// Dashboards Dropdown Pages
import { GeneralDashboardPage } from './src/screens/dashboards/GeneralDashboardPage';
import { FinancialReportPage } from './src/screens/dashboards/FinancialReportPage';
import { PointPurchaseReportPage } from './src/screens/dashboards/PointPurchaseReportPage';
import { TargetReportPage } from './src/screens/dashboards/TargetReportPage';
import { TransactionPage } from './src/screens/dashboards/TransactionPage';
import { ReferralTreeNewPage } from './src/screens/dashboards/ReferralTreeNewPage';
import { AgentDashboardsPage } from './src/screens/dashboards/AgentDashboardsPage';
import { VendorDashboardsPage } from './src/screens/dashboards/VendorDashboardsPage';
import { CustomerDashboardsPage } from './src/screens/dashboards/CustomerDashboardsPage';
import { PurchaseDashboardsPage } from './src/screens/dashboards/PurchaseDashboardsPage';

// Sub Views
import { CustomerProfileScreen } from './src/screens/sub/CustomerProfileScreen';
import { SingleZonePricingScreen } from './src/screens/sub/SingleZonePricingScreen';
import { OrderInspectorScreen } from './src/screens/sub/OrderInspectorScreen';
import { ShoppingCoinScreen } from './src/screens/sub/ShoppingCoinScreen';
import { AuditLogsScreen } from './src/screens/sub/AuditLogsScreen';

// Modals
import { EditCustomerModal } from './src/screens/modals/EditCustomerModal';
import { AddCustomerModal } from './src/screens/modals/AddCustomerModal';
import { CrossZoneMatrixModal } from './src/screens/modals/CrossZoneMatrixModal';
import { BulkPriceAdjustmentModal } from './src/screens/modals/BulkPriceAdjustmentModal';
import { StockDiscrepancyModal } from './src/screens/modals/StockDiscrepancyModal';
import { StaffReassignmentModal } from './src/screens/modals/StaffReassignmentModal';
import { OrderCancelRefundModal } from './src/screens/modals/OrderCancelRefundModal';
import { CampaignBuilderModal } from './src/screens/modals/CampaignBuilderModal';
import { PrintLabelModal } from './src/screens/modals/PrintLabelModal';
import { PrintOrderModal } from './src/screens/modals/PrintOrderModal';
import { AddProductModal } from './src/screens/modals/AddProductModal';
import { EditProductModal } from './src/screens/modals/EditProductModal';
import { PriceHistoryModal } from './src/screens/modals/PriceHistoryModal';
import { EditZonePriceModal } from './src/screens/modals/EditZonePriceModal';
import { AddZoneModal } from './src/screens/modals/AddZoneModal';
import { AdminLoginScreen } from './src/screens/AdminLoginScreen';

const MainApp: React.FC = () => {
  const { activeTab, subView, isAdminAuthenticated, activeModal } = useAdminState();
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    async function checkAutoOta() {
      try {
        if (!__DEV__ && Platform.OS !== 'web') {
          const check = await Updates.checkForUpdateAsync();
          if (check.isAvailable) {
            await Updates.fetchUpdateAsync();
            await Updates.reloadAsync();
          }
        }
      } catch (err) {
        console.log('[EAS Updates] Auto-update check:', err);
      }
    }
    checkAutoOta();
  }, []);

  if (showSplash) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.navy} />
        <SplashScreen onFinish={() => setShowSplash(false)} />
      </SafeAreaView>
    );
  }

  if (!isAdminAuthenticated) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.navy} />
        <AdminLoginScreen />
      </SafeAreaView>
    );
  }

  const renderContent = () => {
    // Render sub-views first if active
    if (subView === 'CustomerProfile') return <CustomerProfileScreen />;
    if (subView === 'SingleZonePricing') return <SingleZonePricingScreen />;
    if (subView === 'OrderInspector') return <OrderInspectorScreen />;
    if (subView === 'ShoppingCoin') return <ShoppingCoinScreen />;
    if (subView === 'AuditLogs') return <AuditLogsScreen />;

    // Otherwise render primary tab screens
    switch (activeTab) {
      case 'Dashboard':
        return <DashboardScreen />;
      case 'Approvals':
        return <ApprovalHubScreen />;
      case 'Users':
        return <CustomersScreen />;
      case 'Prices':
        return <AreaPricingScreen />;
      case 'Inventory':
        return <InventoryScreen />;
      case 'Orders':
        return <OrdersScreen />;
      case 'Staff':
        return <StaffScreen />;
      case 'Marketing':
        return <MarketingScreen />;
      case 'Stores':
        return <StoresManagementScreen />;
      case 'DarkStoreRequests':
        return <DarkStoreRequestsScreen />;
      case 'Vendors':
        return <VendorsManagementScreen />;
      case 'VendorRequests':
        return <VendorRequestsScreen />;
      case 'Locations':
        return <LocationManagementScreen />;
      case 'MasterCities':
        return <MasterCitiesScreen />;
      case 'Categories':
        return <CategoryManagementScreen />;
      case 'PayoutRates':
        return <PayoutRatesScreen />;
      case 'Wallets':
        return <WalletsRevenueScreen />;
      case 'GpsRequests':
        return <GpsLocationRequestsScreen />;
      case 'Banners':
        return <BannerPromotionScreen />;
      case 'PointsReport':
        return <PointsPurchaseReportScreen />;
      case 'Support':
        return <SupportRequestsScreen />;
      case 'VendorSupport':
        return <RoleSupportTicketsScreen mode="VENDOR_DARKSTORE" />;
      case 'RiderSupport':
        return <RoleSupportTicketsScreen mode="RIDER" />;
      case 'ReferralTree':
        return <ReferralTreeScreen />;
      case 'VendorCollections':
        return <VendorCollectionsScreen />;
      case 'LocalStoreTransactions':
        return <LocalStoreTransactionsScreen />;
      case 'OfflinePurchaseHistory':
        return <OfflinePurchaseHistoryScreen />;
      case 'BlueTick':
        return <BlueTickScreen />;
      case 'TransactionReport':
        return <TransactionReportScreen />;
      case 'PendingKyc':
        return <PendingKycScreen />;
      case 'PlatformSettingsPage':
        return <PlatformSettingsScreen />;
      case 'DesignPage':
        return <DesignThemeScreen />;
      case 'BusinessCategories':
        return <BusinessCategoryScreen />;
      case 'CategorySections':
        return <CategorySectionsScreen />;
      case 'GeneralDashboardPage':
        return <GeneralDashboardPage />;
      case 'FinancialReportPage':
        return <FinancialReportPage />;
      case 'PointPurchaseReportPage':
        return <PointPurchaseReportPage />;
      case 'TargetReportPage':
        return <TargetReportPage />;
      case 'TransactionPage':
        return <TransactionPage />;
      case 'ReferralTreeNewPage':
        return <ReferralTreeNewPage />;
      case 'AgentDashboardsPage':
        return <AgentDashboardsPage />;
      case 'VendorDashboardsPage':
        return <VendorDashboardsPage />;
      case 'CustomerDashboardsPage':
        return <CustomerDashboardsPage />;
      case 'PurchaseDashboardsPage':
        return <PurchaseDashboardsPage />;
      default:
        return <DashboardScreen />;
    }
  };

  const isDashboard = activeTab === 'Dashboard' && subView === 'none';

  return (
    <SafeAreaView
      style={[styles.safeArea, isDashboard && { backgroundColor: '#F8F4FF' }]}
      edges={['top']}
    >
      <StatusBar
        barStyle={isDashboard ? 'dark-content' : 'light-content'}
        backgroundColor={isDashboard ? '#F8F4FF' : COLORS.navy}
      />
      <View style={[styles.container, isDashboard && { backgroundColor: '#F8F4FF' }]}>
        <Header />
        <View style={styles.body}>{renderContent()}</View>
        <BottomNav />
      </View>

      {/* Global Sidebar Drawer & Modal Layer (Only mounted when modal is triggered) */}
      <SidebarDrawer />
      {activeModal === 'EditCustomer' && <EditCustomerModal />}
      {activeModal === 'AddCustomer' && <AddCustomerModal />}
      {activeModal === 'CrossZoneMatrix' && <CrossZoneMatrixModal />}
      {activeModal === 'BulkPriceAdjustment' && <BulkPriceAdjustmentModal />}
      {activeModal === 'StockDiscrepancy' && <StockDiscrepancyModal />}
      {activeModal === 'StaffReassignment' && <StaffReassignmentModal />}
      {activeModal === 'OrderCancelRefund' && <OrderCancelRefundModal />}
      {activeModal === 'CampaignBuilder' && <CampaignBuilderModal />}
      {activeModal === 'PrintLabel' && <PrintLabelModal />}
      {activeModal === 'PrintOrderDetails' && <PrintOrderModal />}
      {activeModal === 'AddProduct' && <AddProductModal />}
      {activeModal === 'EditProduct' && <EditProductModal />}
      {activeModal === 'PriceHistory' && <PriceHistoryModal />}
      {activeModal === 'EditZonePrice' && <EditZonePriceModal />}
      {activeModal === 'AddZone' && <AddZoneModal />}
    </SafeAreaView>
  );
};

export default function App() {
  React.useEffect(() => {
    if (typeof window !== 'undefined' && window.history) {
      try {
        window.history.replaceState(null, '', '/');
      } catch (e) {}
    }
  }, []);

  return (
    <SafeAreaProvider>
      <AdminStateProvider>
        <MainApp />
      </AdminStateProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    height: (Platform.OS === 'web' ? '100vh' : '100%') as any,
    backgroundColor: COLORS.navy,
  },
  container: {
    flex: 1,
    height: '100%',
    backgroundColor: COLORS.background,
    overflow: 'hidden',
  },
  body: {
    flex: 1,
    overflow: 'hidden',
  },
});
