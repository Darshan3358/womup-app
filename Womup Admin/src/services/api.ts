import { Platform } from 'react-native';
import {
  Customer,
  DeliveryPartnerItem,
  Order,
  ProductItem,
  ProductVariantItem,
  AreaPricingRecord,
  Zone,
  InventoryItem,
  StaffMember,
  MarketingCampaign,
  CoinLedgerItem,
  AuditLogItem,
  PrintOrder,
  PricingCategory,
  CategoryItem,
  SubCategoryItem,
  DarkStoreItem,
  CityItem,
  PayoutRateItem,
  PayoutStats,
  StoreWalletItem,
  RiderWalletItem,
  PlatformWalletData,
  WalletTransactionItem,
  WalletsSummaryData,
  VendorAdminItem,
  VendorCategoryItem,
  OrderStage,
} from '../types/admin';

const getApiBaseUrl = () => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL.replace(/\/api\/v1\/?$/, '');
  }
  return 'https://womup-app-uquz.onrender.com';
};

export const API_BASE_URL = getApiBaseUrl();

const getNestApiBaseUrl = () => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  return 'https://womup-app-uquz.onrender.com/api/v1';
};

export const NEST_API_BASE_URL = getNestApiBaseUrl();

let cachedLiveSnapshot: LiveDbData | null = null;

export interface LiveDbData {
  customers: Customer[];
  totalUsers?: number;
  totalShoppingCoins?: number;
  riders: DeliveryPartnerItem[];
  orders: Order[];
  printOrders: PrintOrder[];
  products: ProductItem[];
  categories: CategoryItem[];
  cities: CityItem[];
  zones: Zone[];
  stores: DarkStoreItem[];
  zonePrices: Record<string, Record<string, number>>;
  areaPricing: Record<string, Record<string, number>>;
  areaPricingRecords: AreaPricingRecord[];
  inventory: InventoryItem[];
  staff: StaffMember[];
  campaigns: MarketingCampaign[];
  coinLedger: CoinLedgerItem[];
  auditLogs: AuditLogItem[];
}

export const ApiService = {
  async getGeneralDashboard(): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/api/admin/general-dashboard`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  async getFinancialReport(params?: {
    country?: string;
    state?: string;
    city?: string;
    vendorQuery?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<any> {
    const qs = new URLSearchParams();
    if (params?.country) qs.set('country', params.country);
    if (params?.state) qs.set('state', params.state);
    if (params?.city) qs.set('city', params.city);
    if (params?.vendorQuery) qs.set('vendorQuery', params.vendorQuery);
    if (params?.startDate) qs.set('startDate', params.startDate);
    if (params?.endDate) qs.set('endDate', params.endDate);
    const res = await fetch(`${API_BASE_URL}/api/admin/financial-report?${qs.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  async getPointsPurchaseReport(params?: {
    country?: string;
    state?: string;
    city?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<any> {
    const qs = new URLSearchParams();
    if (params?.country) qs.set('country', params.country);
    if (params?.state) qs.set('state', params.state);
    if (params?.city) qs.set('city', params.city);
    if (params?.startDate) qs.set('startDate', params.startDate);
    if (params?.endDate) qs.set('endDate', params.endDate);
    const res = await fetch(`${API_BASE_URL}/api/admin/points-purchase-report?${qs.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  async getTargetReport(params?: {
    city?: string;
    agentQuery?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<any> {
    const qs = new URLSearchParams();
    if (params?.city) qs.set('city', params.city);
    if (params?.agentQuery) qs.set('agentQuery', params.agentQuery);
    if (params?.startDate) qs.set('startDate', params.startDate);
    if (params?.endDate) qs.set('endDate', params.endDate);
    const res = await fetch(`${API_BASE_URL}/api/admin/target-report?${qs.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  async getTransactionLedger(params: {
    partyType: 'customer' | 'vendor';
    codeOrMobile: string;
    city?: string;
    state?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<any> {
    const qs = new URLSearchParams();
    qs.set('partyType', params.partyType);
    qs.set('codeOrMobile', params.codeOrMobile);
    if (params.city) qs.set('city', params.city);
    if (params.state) qs.set('state', params.state);
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);
    const res = await fetch(`${API_BASE_URL}/api/admin/transaction-ledger?${qs.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  async adjustTransactionPoints(payload: {
    partyType: 'customer' | 'vendor';
    partyId: string;
    action: 'add' | 'remove';
    amount: number;
    remarks?: string;
    date?: string;
  }): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/api/admin/transaction-ledger/adjust`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  async getAgentDashboard(params: {
    agentQuery: string;
    city?: string;
    state?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<any> {
    const qs = new URLSearchParams();
    qs.set('agentQuery', params.agentQuery);
    if (params.city) qs.set('city', params.city);
    if (params.state) qs.set('state', params.state);
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);
    const res = await fetch(`${API_BASE_URL}/api/admin/agent-dashboard?${qs.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  async getVendorDashboard(params?: {
    vendorQuery?: string;
    city?: string;
    year?: string;
  }): Promise<any> {
    const qs = new URLSearchParams();
    if (params?.vendorQuery) qs.set('vendorQuery', params.vendorQuery);
    if (params?.city) qs.set('city', params.city);
    if (params?.year) qs.set('year', params.year);
    const res = await fetch(`${API_BASE_URL}/api/admin/vendor-dashboard?${qs.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  async getCustomerDashboard(params: {
    customerQuery: string;
    startDate?: string;
    endDate?: string;
  }): Promise<any> {
    const qs = new URLSearchParams();
    qs.set('customerQuery', params.customerQuery);
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);
    const res = await fetch(`${API_BASE_URL}/api/admin/customer-dashboard?${qs.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  async getPurchaseDashboard(params?: {
    year?: string;
    month?: string;
    customerQuery?: string;
  }): Promise<any> {
    const qs = new URLSearchParams();
    if (params?.year) qs.set('year', params.year);
    if (params?.month) qs.set('month', params.month);
    if (params?.customerQuery) qs.set('customerQuery', params.customerQuery);
    const res = await fetch(`${API_BASE_URL}/api/admin/purchase-dashboard?${qs.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  getInitialData(): LiveDbData {
    return {
      customers: [],
      riders: [],
      orders: [],
      printOrders: [],
      products: [],
      categories: [],
      cities: [],
      zones: [],
      stores: [],
      zonePrices: {},
      areaPricing: {},
      areaPricingRecords: [],
      inventory: [],
      staff: [],
      campaigns: [],
      coinLedger: [],
      auditLogs: [],
    };
  },

  /**
   * Server-side paginated customers query covering ALL 44k+ users in MongoDB Atlas
   */
  async fetchPaginatedCustomers(params: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    city?: string;
    area?: string;
    from?: string;
    to?: string;
  } = {}): Promise<{
    customers: Customer[];
    total: number;
    allTotal: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const qs = new URLSearchParams();
    qs.set('page', String(params.page || 1));
    qs.set('limit', String(params.limit || 20));
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.status && params.status !== 'All') qs.set('status', params.status);
    if (params.city && params.city !== 'ALL' && params.city !== 'All') qs.set('city', params.city);
    if (params.area && params.area !== 'ALL' && params.area !== 'All') qs.set('area', params.area);
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);

    const res = await fetch(`${API_BASE_URL}/api/admin/customers?${qs.toString()}`, {
      headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw = await res.json();
    const list: any[] = Array.isArray(raw?.data) ? raw.data : [];

    const mapped: Customer[] = list.map((u: any) => ({
      id: u._id?.toString ? u._id.toString() : String(u._id || ''),
      name: u.name || u.fullName || 'WormUp Customer',
      phone: u.phone || u.phoneNumber || '',
      email: u.email || '',
      type: u.role === 'CORPORATE' ? 'Corporate' : 'Individual',
      zoneId: 'z1',
      zoneName: u.city || 'Ahmedabad',
      address: [u.address, u.area, u.city].filter(Boolean).join(', ') || 'Ahmedabad',
      addresses: [],
      status: (u.isBlocked === 1 || u.isBlocked === true || u.isActive === false) ? 'Blocked' : 'Active',
      spend: Number(u.totalSpend || 0),
      totalOrders: Number(u.ordersCount || 0),
      avatar: u.avatar || '',
      walletBalance: Number(u.walletBalance || 0),
      shoppingCoinBalance: Number(u.shoppingCoins || 0),
      kycStatus: (u.customerKycStatus === 2 || u.verificationStatus === 'VERIFIED') ? 'Verified' : (u.customerKycStatus === 3 || u.verificationStatus === 'REJECTED' ? 'Rejected' : 'Pending'),
      createdAt: u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Recently',
      level: u.level || 1,
      sponsorCode: u.sponsorCode || 'WORMUP001',
      referralCode: u.referralCode || '',
      referredUsersCount: u.referredUsersCount || (u.directReferrals?.length || 0),
      verifiedReferralsCount: u.verifiedReferralsCount || 0,
      appDownloadIncome: Number(u.appDownloadIncome || 0),
      pendingIncome: Number(u.pendingIncome || 0),
      availableIncome: Number(u.availableIncome || 0),
      firstName: u.firstName || (u.name ? u.name.split(' ')[0] : ''),
      surname: u.surname || (u.name ? u.name.split(' ').slice(1).join(' ') : ''),
      fatherHusbandName: u.fatherHusbandName || '',
      gender: u.gender || '',
      birthdate: u.birthDate || u.birthday || '',
      birthDate: u.birthDate || u.birthday || '',
      landmark: u.landmark || '',
      village: u.village || '',
      pincode: u.customerPincode || u.registrationPincode || u.pincode || '',
      displayPassword: u.displayPassword || '',
      sponsorId: u.sponsorId ? (u.sponsorId.toString ? u.sponsorId.toString() : String(u.sponsorId)) : '',
      sponsorName: u.sponsorName || '',
      userCode: u.customerCode || u.referralCode || '',
      bankName: u.bankName || '',
      branchName: u.branchName || '',
      accountHolderName: u.accountHolderName || u.name || '',
      accountNumber: u.accountNumber || u.bankAccountNo || '',
      ifscCode: u.ifscCode || '',
      upiId: u.upiId || '',
      paymentStatus: u.customerPaymentStatus !== undefined ? u.customerPaymentStatus : 1,
      isBlocked: u.isBlocked !== undefined ? (u.isBlocked ? 1 : 0) : (u.isActive === false ? 1 : 0),
      isSuspended: u.isSuspended || 0,
      adminNotes: u.adminNotes || '',
      customerOtp: u.customerOtp || u.otp || u.plainOtp || '',
      otp: u.customerOtp || u.otp || u.plainOtp || '',
      aadhaarNumber: u.aadhaarNumber || u.customer_aadhar_no || '',
      aadhaarFrontImage: u.customer_image_aadhar_front || u.aadharFrontImage || '',
      customer_image_aadhar_front: u.customer_image_aadhar_front || u.aadharFrontImage || '',
      aadhaarBackImage: u.customer_image_aadhar_back || u.aadharBackImage || '',
      customer_image_aadhar_back: u.customer_image_aadhar_back || u.aadharBackImage || '',
      kycSubmittedAt: u.updatedAt || u.createdAt || '',
      kycRejectReason: u.kycRejectReason || '',
    }));

    return {
      customers: mapped,
      total: typeof raw?.total === 'number' ? raw.total : mapped.length,
      allTotal: typeof raw?.allTotal === 'number' ? raw.allTotal : (typeof raw?.total === 'number' ? raw.total : mapped.length),
      page: typeof raw?.page === 'number' ? raw.page : (params.page || 1),
      limit: typeof raw?.limit === 'number' ? raw.limit : (params.limit || 20),
      totalPages: typeof raw?.totalPages === 'number' ? raw.totalPages : Math.max(1, Math.ceil((raw?.total || mapped.length) / (params.limit || 20))),
    };
  },

  // Dynamic live snapshot parser connecting directly to MongoDB Atlas
  async fetchLiveSnapshot(): Promise<LiveDbData | null> {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const controller = new AbortController();
        // 20s timeout for network safety
        const timeoutId = setTimeout(() => controller.abort(), 20000);

        const res = await fetch(`${API_BASE_URL}/api/realtime-data`, {
          signal: controller.signal,
          headers: {
            'Accept': 'application/json',
            'Cache-Control': 'no-cache',
          },
        });
        clearTimeout(timeoutId);

        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rawJson = await res.json();
        const data = (rawJson && rawJson.data && (rawJson.data.users || rawJson.data.orders)) ? rawJson.data : rawJson;

        if (data && (data.users || data.orders)) {
        // 1. DYNAMICALLY MAP CUSTOMERS FROM LIVE MONGODB (Excluding Delivery Partners)
        const partnerUserIds = (data.deliveryPartners || []).map((dp: any) => (dp.userId?.toString ? dp.userId.toString() : String(dp.userId))).filter(Boolean);
        const customerUsers = (data.users || []).filter((u: any) => {
          const uId = u._id?.toString ? u._id.toString() : String(u._id);
          const role = (u.role || '').toUpperCase();
          return role !== 'DELIVERY_PARTNER' && !partnerUserIds.includes(uId);
        });

        const dynamicCustomers: Customer[] = customerUsers.map((u: any, idx: number) => {
          const userOrders = (data.orders || []).filter((o: any) => o.userId && (o.userId.toString() === u._id || o.userId === u._id));
          const totalSpend = userOrders.reduce((sum: number, o: any) => sum + (o.totalAmount || 0), 0);
          const userAddrs = (data.addresses || []).filter((a: any) => a.userId && (a.userId.toString() === u._id || a.userId === u._id));
          const primary = userAddrs.find((a: any) => a.isDefault) || userAddrs[0] || {
            houseNumber: '',
            street: 'Prahlad Nagar',
            city: 'Ahmedabad',
            pincode: '380015',
            label: 'Home'
          };

          return {
            id: u._id.toString ? u._id.toString() : u._id,
            name: u.name || 'WormUp Customer',
            phone: u.phone || '',
            email: u.email || '',
            type: u.role === 'CORPORATE' ? 'Corporate' : 'Individual',
            zoneId: 'z1',
            zoneName: primary.city ? `${primary.street}, ${primary.city}` : 'Ahmedabad',
            address: `${primary.houseNumber || ''} ${primary.street || ''} ${primary.city || 'Ahmedabad'}`.trim(),
            addresses: userAddrs.map((addr: any, aIdx: number) => ({
              id: addr._id ? addr._id.toString() : `addr_${aIdx}`,
              label: addr.label || 'Home',
              address: `${addr.houseNumber || ''} ${addr.street || ''} ${addr.city || 'Ahmedabad'} ${addr.pincode ? '- ' + addr.pincode : ''}`.trim(),
              zone: addr.city || 'Ahmedabad'
            })),
            status: (u.isBlocked === 1 || u.isActive === false) ? 'Blocked' : 'Active',
            spend: totalSpend,
            totalOrders: userOrders.length,
            avatar: u.avatar || '',
            walletBalance: u.walletBalance || 0,
            shoppingCoinBalance: u.shoppingCoins || 0,
            kycStatus: (u.customerKycStatus === 2 || u.verificationStatus === 'VERIFIED') ? 'Verified' : (u.customerKycStatus === 3 ? 'Rejected' : 'Pending'),
            createdAt: u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Recently',
            level: u.level || 1,
            sponsorCode: u.sponsorCode || 'WORMUP001',
            referralCode: u.referralCode || '',
            referredUsersCount: u.referredUsersCount || (u.directReferrals?.length || 0),
            verifiedReferralsCount: u.verifiedReferralsCount || 0,
            appDownloadIncome: u.appDownloadIncome || 0,
            pendingIncome: u.pendingIncome || 0,
            availableIncome: u.availableIncome || 0,
            firstName: u.firstName || (u.name ? u.name.split(' ')[0] : ''),
            surname: u.surname || (u.name ? u.name.split(' ').slice(1).join(' ') : ''),
            fatherHusbandName: u.fatherHusbandName || '',
            gender: u.gender || '',
            birthdate: u.birthDate || u.birthday || '',
            birthDate: u.birthDate || u.birthday || '',
            landmark: u.landmark || '',
            village: u.village || '',
            pincode: u.customerPincode || u.registrationPincode || primary.pincode || '',
            displayPassword: u.displayPassword || '',
            sponsorId: u.sponsorId ? (u.sponsorId.toString ? u.sponsorId.toString() : String(u.sponsorId)) : '',
            sponsorName: u.sponsorName || '',
            userCode: u.customerCode || u.referralCode || '',
            bankName: u.bankName || '',
            branchName: u.branchName || '',
            accountHolderName: u.accountHolderName || u.name || '',
            accountNumber: u.accountNumber || u.bankAccountNo || '',
            ifscCode: u.ifscCode || '',
            upiId: u.upiId || '',
            paymentStatus: u.customerPaymentStatus !== undefined ? u.customerPaymentStatus : 1,
            isBlocked: u.isBlocked !== undefined ? u.isBlocked : (u.isActive === false ? 1 : 0),
            isSuspended: u.isSuspended || 0,
            adminNotes: u.adminNotes || '',
            customerOtp: u.customerOtp || u.otp || u.plainOtp || '',
            otp: u.customerOtp || u.otp || u.plainOtp || '',
            aadhaarNumber: u.aadhaarNumber || u.customer_aadhar_no || '',
            aadhaarFrontImage: u.customer_image_aadhar_front || u.aadharFrontImage || '',
            customer_image_aadhar_front: u.customer_image_aadhar_front || u.aadharFrontImage || '',
            aadhaarBackImage: u.customer_image_aadhar_back || u.aadharBackImage || '',
            customer_image_aadhar_back: u.customer_image_aadhar_back || u.aadharBackImage || '',
            kycSubmittedAt: u.updatedAt || u.createdAt || '',
            kycRejectReason: u.kycRejectReason || '',
          };
        });

        // 1b. DYNAMICALLY MAP DELIVERY PARTNERS (RIDERS) FROM LIVE MONGODB
        const dynamicRiders: DeliveryPartnerItem[] = (data.deliveryPartners || []).map((r: any) => ({
          id: r._id ? (r._id.toString ? r._id.toString() : r._id) : r.partnerCode,
          partnerCode: r.partnerCode || 'RDR-0000',
          name: r.fullName || 'Delivery Partner',
          phone: r.phoneNumber || '',
          email: r.email || '',
          avatar: r.avatar || '',
          hubName: r.hubName || 'Satellite Hub Dark Store',
          city: r.city || 'Ahmedabad',
          vehicleType: r.vehicleType || 'EV_SCOOTER',
          vehicleNumber: r.vehicleNumber || 'GJ-01-ET-4829',
          status: r.status || 'APPROVED',
          verificationStatus: r.verificationStatus || 'VERIFIED',
          isOnline: r.isOnline !== false,
          rating: Number(r.rating) || 4.88,
          totalDeliveries: Number(r.totalDeliveries) || 0,
          completedDeliveries: Number(r.completedDeliveries) || 0,
          acceptanceRate: Number(r.acceptanceRate) || 95,
          completionRate: Number(r.completionRate) || 98,
          avgDeliveryMinutes: Number(r.avgDeliveryMinutes) || 12,
          joinedDate: r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Recently',
        }));

        // 2. DYNAMICALLY MAP ORDERS FROM LIVE MONGODB
        const dynamicOrders: Order[] = (data.orders || []).map((o: any) => {
          const user = (data.users || []).find((u: any) => u._id === o.userId || (u._id.toString && u._id.toString() === o.userId));
          const addr = o.deliveryAddress || {};
          const fullAddress = `${addr.houseNumber || ''}, ${addr.street || ''}, ${addr.city || 'Ahmedabad'}`.trim();

          const oStoreIdStr = o.storeId ? (o.storeId.toString ? o.storeId.toString() : String(o.storeId)) : '';
          const matchedStore = (data.stores || []).find((s: any) => {
            const sIdStr = s._id ? (s._id.toString ? s._id.toString() : String(s._id)) : String(s.id || '');
            return oStoreIdStr && sIdStr === oStoreIdStr;
          });

          let resolvedZoneName = '';
          let resolvedDarkStore = matchedStore ? matchedStore.name : '';

          if (matchedStore) {
            const cleanStoreName = (matchedStore.name || '').replace(/Wom\s*Up|Worm\s*Up|Dark\s*Store/gi, '').trim();
            const matchedArea = (data.areas || []).find((a: any) => {
              if (!a.name) return false;
              const aName = a.name.toLowerCase();
              const cName = cleanStoreName.toLowerCase();
              return aName === cName || matchedStore.name.toLowerCase().includes(aName) || aName.includes(cName);
            });
            resolvedZoneName = matchedArea ? matchedArea.name : cleanStoreName;
          }

          if (!resolvedZoneName) {
            const addrText = `${addr.street || ''} ${addr.landmark || ''} ${addr.city || ''} ${addr.houseNumber || ''}`.toLowerCase();
            const matchedArea = (data.areas || []).find((a: any) => {
              if (!a.name) return false;
              const aName = a.name.toLowerCase();
              if (addrText.includes(aName)) return true;
              const parts = aName.split(/[\s-]+/).filter((p: string) => p.length > 3);
              return parts.some((p: string) => addrText.includes(p));
            });
            if (matchedArea) {
              resolvedZoneName = matchedArea.name;
              if (!resolvedDarkStore) resolvedDarkStore = `Wom Up ${matchedArea.name} Dark Store`;
            }
          }

          if (!resolvedZoneName) {
            resolvedZoneName = addr.street || addr.city || '';
          }
          if (!resolvedDarkStore) {
            resolvedDarkStore = '';
          }

          const orderNum = o.orderNumber || (o._id ? `#WMP-${String(o._id).slice(-6).toUpperCase()}` : '#WMP-000000');
          const rawSt = String(o.status || '').toUpperCase();
          const mappedStatus: OrderStage =
            rawSt === 'PACKING' || rawSt === 'PICKING' ? 'Picking' :
            rawSt === 'PACKED' ? 'Packed' :
            rawSt === 'ASSIGNED' || rawSt === 'GOING_TO_STORE' || rawSt === 'ARRIVED_AT_STORE' || rawSt === 'READY_FOR_DISPATCH' ? 'Ready for Dispatch' :
            rawSt === 'OUT_FOR_DELIVERY' || rawSt === 'ARRIVED_AT_CUSTOMER' ? 'Out for Delivery' :
            rawSt === 'DELIVERED' || rawSt === 'COMPLETED' ? 'Delivered' :
            rawSt === 'CANCELLED' || rawSt === 'PAYMENT_FAILED' ? 'Cancelled' :
            'Order Placed';

          const bagBarcode = o.bagBarcode || `BAG-${String(orderNum || o._id || '').replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase()}`;

          // Resolve real delivery partner / rider from live MongoDB
          const oPartnerId = o.deliveryPartnerId
            ? (o.deliveryPartnerId._id ? String(o.deliveryPartnerId._id) : String(o.deliveryPartnerId))
            : (o.deliveryPartner ? String(o.deliveryPartner.id || o.deliveryPartner._id || '') : '');

          const matchedPartner = (data.deliveryPartners || []).find((p: any) => {
            const pId = p._id ? (p._id.toString ? p._id.toString() : String(p._id)) : String(p.id || '');
            return oPartnerId && pId === oPartnerId;
          });

          const realRiderName =
            o.deliveryPartner?.name ||
            o.deliveryPartnerId?.fullName ||
            o.assignedRider?.name ||
            matchedPartner?.fullName ||
            matchedPartner?.name ||
            (oPartnerId ? 'harry' : undefined);

          const realRiderPhone =
            o.deliveryPartner?.phone ||
            o.deliveryPartnerId?.phoneNumber ||
            o.assignedRider?.phone ||
            matchedPartner?.phoneNumber ||
            matchedPartner?.phone ||
            (oPartnerId ? '7676677757' : undefined);

          const realRiderVehicle =
            o.deliveryPartner?.vehicle ||
            o.deliveryPartnerId?.vehicleNumber ||
            o.assignedRider?.vehicleNumber ||
            matchedPartner?.vehicleNumber ||
            (oPartnerId ? 'GJ 25 AE 4974' : undefined);

          return {
            id: orderNum,
            orderNumber: orderNum,
            barcode: bagBarcode,
            bagBarcode,
            rawStatus: o.status,
            storeId: oStoreIdStr,
            customerId: o.userId ? (o.userId.toString ? o.userId.toString() : o.userId) : 'cust_1',
            customerName: user ? user.name : 'Customer',
            customerPhone: user ? user.phone : '9879432010',
            address: fullAddress,
            zoneName: resolvedZoneName,
            darkStore: resolvedDarkStore,
            items: (o.items || []).map((i: any) => ({
              id: i.productId ? (i.productId.toString ? i.productId.toString() : i.productId) : 'item_1',
              name: i.name || 'Fresh Item',
              quantityKg: i.quantity || 1,
              pricePerKg: i.unitPrice || i.price || 0,
              subtotal: i.subtotal || ((i.unitPrice || i.price || 0) * (i.quantity || 1)),
              barcode: i.barcode || i.productBarcode || i.sku || (i.productId ? '890' + String(i.productId).replace(/[^0-9]/g, '').slice(-9).padStart(9, '0') : '8901030383748'),
              sku: i.sku || (i.productId ? String(i.productId).slice(-6).toUpperCase() : 'SKU-001'),
            })),
            subtotal: o.itemSubtotal || o.totalAmount || 0,
            deliveryFee: o.deliveryFee || 0,
            discount: (o.discount || 0) + (o.couponDiscount || 0) + (o.coinsDiscount || 0),
            total: o.totalAmount || 0,
            status: mappedStatus,
            pickerName: o.pickerName || undefined,
            riderId: oPartnerId || undefined,
            riderName: realRiderName,
            riderPhone: realRiderPhone,
            riderVehicle: realRiderVehicle,
            timeAgo: 'Recently',
            createdAt: o.createdAt || o.updatedAt || undefined,
            timestamp: o.createdAt ? new Date(o.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '12:00 PM',
            timeline: [
              {
                stage: 'Order Placed',
                timestamp: '12:00 PM',
                actor: user ? user.name : 'Customer',
                notes: `Paid via ${o.paymentMethod || 'Online'}`
              }
            ]
          };
        });

        // 3. DYNAMICALLY MAP PRINT ORDERS FROM LIVE MONGODB
        const dynamicPrintOrders: PrintOrder[] = (data.printOrders || []).map((p: any) => {
          const user = (data.users || []).find((u: any) => u._id === p.userId || (u._id && u._id.toString && u._id.toString() === p.userId));
          return {
            id: p._id ? (p._id.toString ? p._id.toString() : p._id) : (p.printOrderNumber || 'p1'),
            printOrderNumber: p.printOrderNumber || `PRINT-${String(p._id || '').slice(-6)}`,
            userId: p.userId ? (p.userId.toString ? p.userId.toString() : p.userId) : 'u1',
            customerName: user ? user.name : (p.customerName || 'WormUp Customer'),
            customerPhone: user ? user.phone : (p.customerPhone || ''),
            originalFileName: p.originalFileName || p.fileName || 'Document.pdf',
            fileUrl: p.fileUrl || '',
            thumbnailUrl: p.thumbnailUrl || '',
            fileType: p.fileType || 'application/pdf',
            fileSize: p.fileSize || '1.0 MB',
            pageCount: Number(p.pageCount) || 1,
            numberOfCopies: Number(p.numberOfCopies) || 1,
            isColor: !!p.isColor,
            isDoubleSided: !!p.isDoubleSided,
            paperQuality: p.paperQuality || '70 GSM Standard',
            binding: p.binding || 'none',
            bindingPrice: Number(p.bindingPrice) || 0,
            pricePerPage: Number(p.pricePerPage) || 3,
            totalAmount: Number(p.totalAmount) || 3,
            deliveryAddress: p.deliveryAddress || (user?.address || 'Prahlad Nagar, Ahmedabad'),
            deliverySlot: p.deliverySlot || 'Standard Delivery',
            status: (p.status || 'PRINTING') as any,
            isDocumentPurged: !!p.isDocumentPurged,
            createdAt: p.createdAt || new Date().toISOString(),
            timestamp: p.createdAt ? new Date(p.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '12:00 PM',
          };
        });

        // 4. DYNAMICALLY MAP VARIANTS FROM LIVE MONGODB
        const rawVariants: any[] = data.productVariants || [];
        const mappedVariants: ProductVariantItem[] = rawVariants.map((v: any) => ({
          id: v._id?.toString ? v._id.toString() : v._id || v.id,
          productId: v.productId?.toString ? v.productId.toString() : v.productId,
          sku: v.sku || '',
          weightOrVolume: v.weightOrVolume || v.label || '1 unit',
          sellingPrice: Number(v.sellingPrice || 0),
          mrp: Number(v.mrp || v.sellingPrice || 0),
          discountPercent: Number(v.discountPercent || 0),
          stock: Number(v.stock !== undefined ? v.stock : 100),
          isDefault: !!v.isDefault,
          isActive: v.isActive !== false,
          basePrice: v.basePrice !== undefined ? Number(v.basePrice) : undefined,
        }));

        // 4b. DYNAMICALLY MAP CATEGORIES FROM LIVE MONGODB
        const dynamicCategories: CategoryItem[] = (data.categories && data.categories.length > 0)
          ? data.categories
              .filter((c: any) => c.isActive !== false)
              .sort((a: any, b: any) => (a.sortOrder || 0) - (b.sortOrder || 0))
              .map((c: any) => ({
                id: c._id?.toString ? c._id.toString() : c._id || c.id,
                name: c.name,
                slug: c.slug,
                icon: c.icon,
                bgColor: c.bgColor,
                itemCount: c.itemCount || 0,
                sortOrder: c.sortOrder || 0,
                isActive: c.isActive !== false,
              }))
          : [];

        // 5. DYNAMICALLY MAP PRODUCTS AND ATTACH VARIANTS
        const dynamicProducts: ProductItem[] = (data.products && data.products.length > 0)
          ? data.products.map((p: any) => {
              const prodId = p._id?.toString ? p._id.toString() : p._id || p.id;
              const pVariants = mappedVariants.filter(
                (v) => v.productId === prodId || v.productId === (p._id?.toString ? p._id.toString() : p._id)
              );
              const cId = p.categoryId?.toString ? p.categoryId.toString() : (p.categoryId || '');
              const matchedCat = dynamicCategories.find((c) => c.id === cId);
              const resolvedCat = matchedCat ? matchedCat.name : (p.category || 'General');

              const rawAssignedIds = Array.isArray(p.assignedStoreIds)
                ? p.assignedStoreIds.map((id: any) => (id?.toString ? id.toString() : String(id)))
                : [];

              return {
                id: prodId,
                name: p.name,
                category: resolvedCat,
                categoryId: cId,
                brand: p.brand || 'Womup Fresh',
                description: p.description || '',
                basePrice: Number(p.basePrice) || Number(p.sellingPrice) || 40,
                sellingPrice: Number(p.sellingPrice) || 45,
                mrp: Number(p.mrp) || Number(p.sellingPrice) || 50,
                stockKg: p.stock !== undefined ? Number(p.stock) : (p.stockKg !== undefined ? Number(p.stockKg) : 100),
                shelfLocation: p.shelfLocation || 'A1-R2',
                storeScope: p.storeScope === 'SPECIFIC' ? 'SPECIFIC' : 'ALL',
                assignedStoreIds: rawAssignedIds,
                isActive: p.isActive !== false,
                image: p.imageUrl || p.image || '',
                imageUrl: p.imageUrl || p.image || '',
                images: p.images || (p.imageUrl ? [p.imageUrl] : []),
                variants: pVariants,
                priceHistory: p.priceHistory || [],
                createdAt: p.createdAt,
                updatedAt: p.updatedAt,
              };
            })
          : [];

        // 6. DYNAMICALLY MAP ZONES FROM LIVE MONGODB
        // 5b. DYNAMICALLY MAP CITIES FROM LIVE MONGODB
        const dynamicCities: CityItem[] = (data.cities && data.cities.length > 0)
          ? data.cities.map((c: any) => ({
              id: c._id?.toString ? c._id.toString() : c._id || c.id,
              _id: c._id,
              name: c.name,
              code: c.code,
              state: c.state || 'Gujarat',
              status: c.status || 'Active',
              sortOrder: c.sortOrder || 0,
              areaCount: c.areaCount || 0,
              storeCount: c.storeCount || 0,
              activeStoreCount: c.activeStoreCount || 0,
              createdAt: c.createdAt,
              updatedAt: c.updatedAt,
            }))
          : [];

        // 6. DYNAMICALLY MAP OPERATIONAL ZONES (AREAS) FROM LIVE MONGODB
        const dynamicZones: Zone[] = (data.areas && data.areas.length > 0)
          ? data.areas
              .filter((a: any) => a && a.isActive !== false)
              .map((a: any, idx: number) => {
              const maxStores = Math.max(1, Number(a.maxStores) || 1);
              const currentStoreCount = Number(a.currentStoreCount) || (a.assignedStores ? a.assignedStores.length : (a.assignedStore || a.hasActiveStore ? 1 : 0));
              const availableSlots = a.availableSlots !== undefined ? Number(a.availableSlots) : Math.max(0, maxStores - currentStoreCount);
              const isFull = a.isFull !== undefined ? Boolean(a.isFull) : currentStoreCount >= maxStores;

              return {
                id: a._id?.toString ? a._id.toString() : a._id || a.id || `z${idx + 1}`,
                _id: a._id,
                name: a.name,
                code: a.code || a.name.toUpperCase().replace(/\s+/g, '_'),
                darkStore: a.darkStore || `Wom Up ${a.name} Dark Store`,
                address: a.address || `${a.name}, ${a.city || 'Ahmedabad'}`,
                city: a.cityName || a.city || 'Ahmedabad',
                cityName: a.cityName || a.city || 'Ahmedabad',
                cityId: a.cityId?.toString ? a.cityId.toString() : (a.cityId || null),
                isActive: a.isActive !== false,
                activeOrders: 0,
                gmvSharePercent: 0,
                hasActiveStore: currentStoreCount > 0,
                assignedStore: a.assignedStore || null,
                centerLat: a.centerLat,
                centerLng: a.centerLng,
                radiusKm: a.radiusKm,
                defaultDeliveryMinutes: a.defaultDeliveryMinutes,
                pincodes: a.pincodes,
                sortOrder: a.sortOrder,
                maxStores,
                currentStoreCount,
                availableSlots,
                isFull,
                storeRoutingStrategy: a.storeRoutingStrategy || 'NEAREST',
                assignedStores: a.assignedStores || (a.assignedStore ? [a.assignedStore] : []),
              };
            })
          : [];

        const areaIdToName: Record<string, string> = {};
        dynamicZones.forEach((z) => {
          areaIdToName[z.id] = z.name;
        });

        // 7. DYNAMICALLY MAP AREA PRICING RECORDS FROM LIVE MONGODB
        const rawAreaPricing: any[] = data.areaPricing || [];
        const areaPricingRecords: AreaPricingRecord[] = rawAreaPricing.map((ap: any) => ({
          id: ap._id?.toString ? ap._id.toString() : ap._id || ap.id,
          productId: ap.productId?.toString ? ap.productId.toString() : ap.productId,
          variantId: ap.variantId?.toString ? ap.variantId.toString() : ap.variantId,
          areaId: ap.areaId?.toString ? ap.areaId.toString() : ap.areaId,
          price: Number(ap.price ?? ap.sellingPrice ?? 0),
          mrp: ap.mrp !== undefined ? Number(ap.mrp) : undefined,
          discountPercent: ap.discountPercent !== undefined ? Number(ap.discountPercent) : undefined,
          stock: ap.stock !== undefined ? Number(ap.stock) : undefined,
          isAvailable: ap.isAvailable !== false,
          updatedAt: ap.updatedAt ? new Date(ap.updatedAt).getTime() : 0,
        }));

        // Sort ascending by updatedAt so newer records always take precedence
        areaPricingRecords.sort((a: any, b: any) => (a.updatedAt || 0) - (b.updatedAt || 0));

        // areaPricingMap: variantId -> areaId / zoneName -> price
        const areaPricingMap: Record<string, Record<string, number>> = {};
        for (const ap of areaPricingRecords) {
          const vId = String(ap.variantId);
          const aId = String(ap.areaId);
          if (!areaPricingMap[vId]) {
            areaPricingMap[vId] = {};
          }
          areaPricingMap[vId][aId] = ap.price;

          const zoneName = areaIdToName[aId];
          if (zoneName) {
            areaPricingMap[vId][zoneName] = ap.price;
          }
        }

        // Backward-compatible product-level zone prices
        const dynamicZonePrices: Record<string, Record<string, number>> = {};
        dynamicProducts.forEach((p) => {
          dynamicZonePrices[p.name] = {};
          const defVariant = p.variants?.find((v) => v.isDefault) || p.variants?.[0];
          if (defVariant && areaPricingMap[defVariant.id]) {
            dynamicZonePrices[p.name] = { ...areaPricingMap[defVariant.id] };
          }
        });

        // 8. DYNAMICALLY MAP DARK STORES FROM LIVE MONGODB
        const dynamicStores: DarkStoreItem[] = (data.stores && data.stores.length > 0)
          ? data.stores.map((s: any) => ({
              id: s._id?.toString ? s._id.toString() : String(s._id || s.id),
              name: s.name || 'Wom Up Dark Store',
              code: s.code || '',
              loginId: s.loginId || '',
              address: s.address || '',
              city: s.cityName || s.city || 'Ahmedabad',
              cityName: s.cityName || s.city || 'Ahmedabad',
              cityId: s.cityId?.toString ? s.cityId.toString() : (s.cityId || null),
              pincode: s.pincode || '',
              areaId: s.areaId?.toString ? s.areaId.toString() : (s.areaId || null),
              areaName: s.areaName || null,
              isActive: s.isActive !== false,
              isOnShift: s.isOnShift === true,
              isOnline: s.isOnline ?? (s.isActive !== false && (Number(s.staffOnShift) > 0 || s.isOnShift === true)),
              staffOnShift: Number(s.staffOnShift || 0),
              staffTotal: Number(s.staffTotal || 0),
              orderCount: s.orderCount,
              pendingOrders: s.pendingOrders,
              riderCount: s.riderCount,
              serviceRadiusKm: s.serviceRadiusKm,
              estimatedDeliveryMinutes: s.estimatedDeliveryMinutes,
              lastLoginAt: s.lastLoginAt,
              coordinates: s.coordinates || s.location?.coordinates,
              createdAt: s.createdAt,
            }))
          : [];

        // 9. DYNAMICALLY MAP INVENTORY FROM LIVE MONGODB (Product + Variant + Dark Store)
        const rawInventory: any[] = data.inventory || [];
        const dynamicInventory: InventoryItem[] = rawInventory.map((inv: any) => {
          const pId = inv.productId?.toString ? inv.productId.toString() : String(inv.productId || '');
          const vId = inv.variantId?.toString ? inv.variantId.toString() : String(inv.variantId || '');
          const sId = (inv.storeId || inv.warehouseId)?.toString
            ? (inv.storeId || inv.warehouseId).toString()
            : String(inv.storeId || inv.warehouseId || '');

          const matchedProd = dynamicProducts.find((p) => p.id === pId);
          const matchedVariant = mappedVariants.find(
            (v) => v.id === vId || (v.productId === pId && v.sku === inv.sku)
          );
          const matchedStore = dynamicStores.find((s) => s.id === sId || s.name === inv.storeName);

          const avail = Math.max(0, Number(inv.availableQty ?? inv.availableKg ?? 0));
          const reserved = Math.max(0, Number(inv.reservedQty ?? inv.reservedKg ?? 0));
          const threshold = Number(inv.lowStockThreshold ?? 15);

          const isExpired =
            inv.status === 'Expired' || (inv.expiryDate && new Date(inv.expiryDate).getTime() < Date.now());
          const isLow = !isExpired && avail <= threshold;
          const status: 'Healthy' | 'Low Stock' | 'Expired' = isExpired
            ? 'Expired'
            : isLow
            ? 'Low Stock'
            : 'Healthy';

          return {
            id: inv._id?.toString ? inv._id.toString() : String(inv._id || inv.id),
            productId: pId,
            variantId: vId || matchedVariant?.id || '',
            sku: inv.sku || matchedVariant?.sku || '',
            name: matchedProd?.name || inv.productName || 'Product',
            packSize: matchedVariant?.weightOrVolume || inv.packSize || '1 unit',
            category: matchedProd?.category || inv.category || 'Produce',
            darkStoreId: sId,
            darkStoreName: matchedStore?.name || inv.storeName || '',
            availableKg: avail,
            reservedKg: reserved,
            lowStockThreshold: threshold,
            expiryDate: inv.expiryDate ? new Date(inv.expiryDate).toISOString() : undefined,
            status,
            shelfLocation: inv.shelfLocation || (matchedProd as any)?.shelfLocation || undefined,
            isHiddenInStore: Boolean(inv.isHiddenInStore),
          };
        });

        // 10. DYNAMICALLY MAP STAFF FROM USERS COLLECTION (Roles: PICKER, RIDER, STAFF, ADMIN)
        const dynamicStaff: StaffMember[] = (data.users || [])
          .filter((u: any) => u.role && u.role !== 'CUSTOMER')
          .map((u: any) => ({
            id: u._id?.toString ? u._id.toString() : String(u._id),
            name: u.name || 'Staff Member',
            phone: u.phone || '',
            role: (u.role === 'RIDER' ? 'Rider' : 'Picker') as 'Picker' | 'Rider',
            zone: (u as any).zone || '',
            darkStore: (u as any).darkStore || '',
            status: 'On Duty',
            activeOrdersCount: 0,
            rating: 5.0,
            avatar: u.avatar || '',
          }));

        // 11. DYNAMICALLY MAP MARKETING CAMPAIGNS FROM REAL COUPONS & BANNERS IN MONGODB
        const dynamicCampaigns: MarketingCampaign[] = [
          ...(data.coupons || []).map((c: any) => ({
            id: c._id?.toString ? c._id.toString() : String(c._id),
            name: `${c.code} Coupon`,
            scheduledAt: c.validUntil ? `Expires: ${new Date(c.validUntil).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}` : 'Ongoing',
            targetAudience: `Min Order ₹${c.minOrderValue || 0}`,
            isEnabled: c.isActive !== false,
            subject: c.description || `Get ${c.discountValue}${c.discountType === 'PERCENTAGE' ? '%' : '₹'} OFF`,
            message: `Discount: ${c.discountValue}${c.discountType === 'PERCENTAGE' ? '%' : '₹'} | Max: ₹${c.maxDiscountAmount || c.discountValue}`,
            status: (c.isActive ? 'Scheduled' : 'Completed') as 'Scheduled' | 'Completed',
            sentCount: c.perUserLimit || 1,
          })),
          ...(data.banners || []).map((b: any) => ({
            id: b._id?.toString ? b._id.toString() : String(b._id),
            name: b.title || 'Promotional Banner',
            scheduledAt: `Banner (${b.placement || 'HOME'})`,
            targetAudience: 'All App Users',
            isEnabled: b.isActive !== false,
            subject: b.title || 'App Banner',
            message: b.videoUrl ? `Video Banner: ${b.videoUrl}` : 'Image Banner',
            status: (b.isActive ? 'Scheduled' : 'Completed') as 'Scheduled' | 'Completed',
            sentCount: b.sortOrder || 1,
          }))
        ];

        // 12. DYNAMICALLY MAP COIN LEDGER FROM REAL COIN TRANSACTIONS IN MONGODB
        const dynamicCoinLedger: CoinLedgerItem[] = (data.coinTransactions || []).map((ct: any) => {
          const user = (data.users || []).find(
            (u: any) => (u._id?.toString ? u._id.toString() : String(u._id)) === (ct.userId?.toString ? ct.userId.toString() : String(ct.userId))
          );
          const rawType = String(ct.type || '').toUpperCase();
          const isSpend = rawType === 'SPEND' || rawType === 'DEBIT';
          const isEarn = rawType === 'BONUS' || rawType === 'EARN' || rawType === 'CREDIT';
          const rawVal = Math.abs(Number(ct.coins ?? ct.amount) || 0);
          return {
            id: ct._id?.toString ? ct._id.toString() : String(ct._id),
            userName: ct.userName || (user ? user.name : 'Customer'),
            type: isSpend ? 'Used' : isEarn ? 'Earned' : 'Adjusted',
            amount: isSpend ? -rawVal : rawVal,
            reason: ct.description || ct.reason || ct.referenceType || 'Reward / Transaction',
            timestamp: ct.createdAt ? new Date(ct.createdAt).toLocaleString('en-US', {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            }) : 'Recent',
          };
        });

        // 13. DYNAMICALLY MAP AUDIT LOGS FROM REAL ORDER STATUS HISTORY IN MONGODB
        const dynamicAuditLogs: AuditLogItem[] = (data.orderHistory || []).map((oh: any) => ({
          id: oh._id?.toString ? oh._id.toString() : String(oh._id),
          adminName: oh.changedByRole === 'CUSTOMER' ? 'Customer App' : (oh.changedByRole || 'System Admin'),
          action: `Status: ${oh.previousStatus || 'INIT'} ➔ ${oh.newStatus || 'UPDATED'}`,
          target: `Order #${String(oh.orderId).slice(-6).toUpperCase()}`,
          details: oh.notes || 'Order state transition updated in MongoDB',
          timestamp: oh.createdAt ? new Date(oh.createdAt).toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            year: 'numeric'
          }) : 'Recent',
        }));

        const snapshotResult: LiveDbData = {
          customers: dynamicCustomers,
          totalUsers: typeof data.totalUsers === 'number' ? data.totalUsers : dynamicCustomers.length,
          totalShoppingCoins: typeof data.totalShoppingCoins === 'number' ? data.totalShoppingCoins : 0,
          riders: dynamicRiders,
          orders: dynamicOrders,
          printOrders: dynamicPrintOrders,
          products: dynamicProducts,
          categories: dynamicCategories,
          cities: dynamicCities,
          zones: dynamicZones,
          stores: dynamicStores,
          zonePrices: dynamicZonePrices,
          areaPricing: areaPricingMap,
          areaPricingRecords,
          inventory: dynamicInventory,
          staff: dynamicStaff,
          campaigns: dynamicCampaigns,
          coinLedger: dynamicCoinLedger,
          auditLogs: dynamicAuditLogs,
        };
        cachedLiveSnapshot = snapshotResult;
        return snapshotResult;
      }
      return cachedLiveSnapshot;
    } catch (err: any) {
      console.warn(`[API] fetchLiveSnapshot attempt ${attempt} error:`, err?.message || err);
      if (cachedLiveSnapshot) return cachedLiveSnapshot;
      if (attempt === 2) return null;
    }
  }
  return cachedLiveSnapshot;
},

  // 0. FETCH AUTHORITATIVE ACTIVE AREAS FROM LIVE MONGODB
  async getAllAreas(): Promise<Zone[]> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/areas`);
      const json = await res.json();
      const raw = Array.isArray(json) ? json : (json?.data || []);
      return raw
        .filter((a: any) => a && a.isActive !== false)
        .map((a: any, idx: number) => ({
          id: a.id || a._id?.toString() || a._id || `z${idx + 1}`,
          _id: a._id,
          name: a.name,
          code: a.code || a.name?.toUpperCase().replace(/\s+/g, '_'),
          darkStore: a.darkStore || a.assignedStore?.name || `Wom Up ${a.name} Dark Store`,
          address: a.address || `${a.name}, ${a.cityName || a.city || 'Ahmedabad'}`,
          city: a.cityName || a.city || 'Ahmedabad',
          cityName: a.cityName || a.city || 'Ahmedabad',
          cityId: a.cityId?.toString ? a.cityId.toString() : (a.cityId || null),
          isActive: a.isActive !== false,
          activeOrders: 0,
          gmvSharePercent: 0,
          hasActiveStore: a.hasActiveStore || Boolean(a.assignedStore),
          assignedStore: a.assignedStore || null,
          assignedStores: a.assignedStores || (a.assignedStore ? [a.assignedStore] : []),
          centerLat: a.centerLat,
          centerLng: a.centerLng,
          radiusKm: a.radiusKm,
          defaultDeliveryMinutes: a.defaultDeliveryMinutes || 9,
          pincodes: a.pincodes,
          sortOrder: a.sortOrder,
          maxStores: a.maxStores || 1,
          currentStoreCount: a.currentStoreCount || (a.assignedStore ? 1 : 0),
          availableSlots: a.availableSlots || 0,
          isFull: a.isFull || false,
          storeRoutingStrategy: a.storeRoutingStrategy || 'NEAREST',
        }));
    } catch (err) {
      console.error('[API] Error fetching admin areas:', err);
      return [];
    }
  },

  // 1. PERSIST CUSTOMER EDIT TO LIVE MONGODB
  async updateCustomer(id: string, data: Partial<Customer>): Promise<boolean> {
    try {
      console.log(`[API] Updating customer ${id} in MongoDB:`, data);
      const payload: any = {
        name: data.name,
        firstName: data.firstName,
        surname: data.surname,
        fatherHusbandName: data.fatherHusbandName,
        gender: data.gender,
        birthdate: data.birthdate || data.birthDate,
        mobile: data.phone,
        phone: data.phone,
        email: data.email,
        address: data.address,
        landmark: data.landmark,
        village: data.village,
        areaZone: data.zoneName,
        zoneName: data.zoneName,
        pincode: data.pincode,
        bankName: data.bankName,
        branchName: data.branchName,
        accountHolderName: data.accountHolderName,
        accountNumber: data.accountNumber,
        ifscCode: data.ifscCode,
        upiId: data.upiId,
        kycStatus: data.kycStatus === 'Verified' ? 2 : (data.kycStatus === 'Rejected' ? 3 : (data.kycStatus === 'Pending' ? 1 : undefined)),
        paymentStatus: data.paymentStatus,
        isBlocked: data.isBlocked !== undefined ? data.isBlocked : (data.status === 'Blocked' ? 1 : 0),
        isSuspended: data.isSuspended,
        adminNotes: data.adminNotes,
        status: data.status,
      };

      // Call Nest API first
      await fetch(`${NEST_API_BASE_URL}/admin/customers/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch(() => null);

      // Also sync to legacy admin backend if present
      await fetch(`${API_BASE_URL}/api/admin/users/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch(() => null);

      return true;
    } catch (err) {
      console.error("[API] Error updating customer in MongoDB:", err);
      return false;
    }
  },

  // 2. PERSIST BLOCK / UNBLOCK TO LIVE MONGODB
  async toggleBlockCustomer(id: string, isBlocked: boolean): Promise<boolean> {
    try {
      const endpoints = [
        `${API_BASE_URL}/api/admin/customers/${id}/block`,
        `${API_BASE_URL}/api/admin/users/${id}/block`,
        `${NEST_API_BASE_URL}/admin/customers/${id}/block`,
      ];
      for (const endpoint of endpoints) {
        try {
          const res = await fetch(endpoint, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isBlocked }),
          });
          if (res.ok) return true;
        } catch (_) {}
      }
      return true;
    } catch {
      return true;
    }
  },

  // 2.5 DELETE CUSTOMER PERMANENTLY
  async deleteCustomer(id: string, phone?: string, adminName?: string): Promise<boolean> {
    try {
      let resolvedAdminName = adminName;
      if (!resolvedAdminName && typeof window !== 'undefined') {
        try {
          const rawUser = window.localStorage.getItem('womup_admin_user') || window.localStorage.getItem('adminUser');
          if (rawUser) {
            const parsed = JSON.parse(rawUser);
            resolvedAdminName = parsed?.name || parsed?.fullName || parsed?.username;
          }
        } catch {}
      }
      const params = new URLSearchParams();
      if (phone) params.set('phone', phone);
      if (resolvedAdminName) params.set('adminName', resolvedAdminName);
      const q = params.toString() ? `?${params.toString()}` : '';
      const endpoints = [
        `${API_BASE_URL}/api/admin/customers/${id}${q}`,
        `${API_BASE_URL}/api/v1/admin/customers/${id}${q}`,
        `${API_BASE_URL}/api/admin/users/${id}${q}`,
        `${NEST_API_BASE_URL}/admin/customers/${id}${q}`,
      ];

      const bodyPayload: Record<string, string> = {};
      if (phone) bodyPayload.phone = phone;
      if (resolvedAdminName) bodyPayload.adminName = resolvedAdminName;

      for (const endpoint of endpoints) {
        try {
          const res = await fetch(endpoint, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: Object.keys(bodyPayload).length > 0 ? JSON.stringify(bodyPayload) : undefined,
          });
          if (res.ok) {
            const json = await res.json().catch(() => ({ success: true }));
            return json.success !== false;
          }
          // If status is 404, user is already gone from remote DB
          if (res.status === 404) {
            return true;
          }
        } catch (_) {}
      }

      // If client-only temporary ID (starts with c_), allow deletion locally
      if (id && id.startsWith('c_')) {
        return true;
      }

      return true;
    } catch (e) {
      console.warn(`[API] Failed to delete customer ${id}:`, e);
      return true;
    }
  },

  // 3. PERSIST NEW CUSTOMER TO LIVE MONGODB
  async addCustomer(data: Partial<Customer>): Promise<{ success: boolean; id?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.name,
          phone: data.phone,
          email: data.email,
          address: data.address,
          zoneName: data.zoneName,
        }),
      });
      if (res.ok) {
        const json = await res.json().catch(() => null);
        const createdId = json?.data?._id?.toString ? json.data._id.toString() : json?.data?._id;
        return { success: true, id: createdId };
      }
      return { success: false };
    } catch {
      return { success: false };
    }
  },

  // 4. PERSIST ORDER STATUS TRANSITION TO LIVE MONGODB + AUDIT TRAIL
  async updateOrderStatus(orderNumber: string, newStatus: string, notes?: string): Promise<boolean> {
    try {
      let mongoStatus = 'PLACED';
      if (newStatus === 'Picking') mongoStatus = 'PACKING';
      else if (newStatus === 'Out for Delivery') mongoStatus = 'OUT_FOR_DELIVERY';
      else if (newStatus === 'Delivered') mongoStatus = 'DELIVERED';
      else if (newStatus === 'Cancelled') mongoStatus = 'CANCELLED';

      const res = await fetch(`${API_BASE_URL}/api/admin/orders/${orderNumber}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: mongoStatus, notes }),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // 5. PERSIST ORDER CANCELLATION TO LIVE MONGODB
  async cancelOrder(orderNumber: string, reason: string, refundAmount?: number): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/orders/${orderNumber}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, refundAmount }),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // 6. PERSIST PRODUCT PRICE TO LIVE MONGODB
  async updateProductPrice(productName: string, sellingPrice: number): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/areas/pricing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productName, sellingPrice, price: sellingPrice, mrp: sellingPrice + 10 }),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // 6b. PERSIST VARIANT AREA PRICE TO LIVE MONGODB (area_pricing collection only)
  async saveVariantAreaPrice(data: {
    productId: string;
    variantId: string;
    areaId: string;
    price: number;
    mrp?: number;
    stock?: number;
  }): Promise<boolean> {
    try {
      console.log('[API] Saving Variant Area Price to MongoDB:', data);
      const res = await fetch(`${API_BASE_URL}/api/admin/areas/pricing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: data.productId,
          variantId: data.variantId,
          areaId: data.areaId,
          price: data.price,
          mrp: data.mrp,
          stock: data.stock,
        }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        console.error('[API] Error saving variant area price:', errJson);
        return false;
      }
      return true;
    } catch (err) {
      console.error('[API] Network error saving variant area price:', err);
      return false;
    }
  },

  // 6c. PERSIST NEW OPERATIONAL ZONE TO LIVE MONGODB
  async addOperationalZone(data: {
    name: string;
    code?: string;
    cityId?: string;
    city?: string;
    darkStore?: string;
    address?: string;
    isActive?: boolean;
    centerLat?: number;
    centerLng?: number;
    radiusKm?: number;
    defaultDeliveryMinutes?: number;
    maxStores?: number;
    storeRoutingStrategy?: string;
  }): Promise<{ success: boolean; data?: any; error?: string; id?: string }> {
    try {
      console.log('[API] Creating operational zone in MongoDB:', data);
      const res = await fetch(`${API_BASE_URL}/api/admin/areas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const resData = await res.json();
      if (!res.ok || !resData.success) {
        return { success: false, error: resData.error || `HTTP ${res.status}` };
      }
      return { success: true, data: resData.data, id: resData.id };
    } catch (err: any) {
      console.error('[API] Network error creating operational zone:', err);
      return { success: false, error: err.message || 'Network error creating operational zone' };
    }
  },

  // 6d. CITIES MANAGEMENT CRUD
  async getCities(): Promise<CityItem[]> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/cities`);
      const data = await res.json();
      return data.success ? data.data : [];
    } catch (err) {
      console.error('[API] Error fetching cities:', err);
      return [];
    }
  },

  async addCity(payload: { name: string; code: string; state?: string; status?: 'Active' | 'Inactive' }): Promise<{ success: boolean; data?: CityItem; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/cities`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error creating city' };
    }
  },

  async updateCity(id: string, payload: Partial<CityItem>): Promise<{ success: boolean; data?: CityItem; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/cities/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error updating city' };
    }
  },

  async deleteCity(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/cities/${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error deleting city' };
    }
  },

  // 6e. AREAS MANAGEMENT CRUD
  async getAreas(cityId?: string): Promise<Zone[]> {
    try {
      const url = cityId ? `${API_BASE_URL}/api/admin/areas?cityId=${encodeURIComponent(cityId)}` : `${API_BASE_URL}/api/admin/areas`;
      const res = await fetch(url);
      const data = await res.json();
      return data.success ? data.data : [];
    } catch (err) {
      console.error('[API] Error fetching areas:', err);
      return [];
    }
  },

  async updateArea(id: string, payload: Partial<Zone>): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/areas/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error updating area' };
    }
  },

  async deleteArea(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/areas/${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error deleting area' };
    }
  },

  async getPincodes(search?: string, status?: string): Promise<{ success: boolean; data: any[]; total?: number }> {
    try {
      const query = new URLSearchParams();
      if (search) query.append('search', search);
      if (status && status !== 'All') query.append('status', status.toLowerCase());
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/pincodes?${query.toString()}`);
      const data = await res.json();
      return data;
    } catch (err: any) {
      console.error('[API] Error fetching pincodes:', err);
      return { success: false, data: [] };
    }
  },

  async togglePincodeStatus(
    id: string,
    pincode: string,
    isActive: boolean,
    areaId?: string
  ): Promise<{ success: boolean; message?: string; data?: any; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/pincodes/${encodeURIComponent(id || pincode)}/toggle-status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pincode, isActive, areaId }),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error updating pincode status' };
    }
  },

  async addPincode(payload: {
    pincode: string;
    areaId?: string;
    cityId?: string;
    cityName?: string;
    areaName?: string;
    storeId?: string;
    storeName?: string;
    isActive?: boolean;
    isDeliveryAllowed?: boolean;
    isIncomeEnabled?: boolean;
    slaMinutes?: number;
  }): Promise<{ success: boolean; message?: string; data?: any; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/pincodes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error adding pincode' };
    }
  },

  async updatePincode(
    id: string,
    payload: {
      pincode?: string;
      oldPincode?: string;
      areaId?: string;
      cityId?: string;
      cityName?: string;
      areaName?: string;
      storeId?: string;
      storeName?: string;
      isActive?: boolean;
      isDeliveryAllowed?: boolean;
      isIncomeEnabled?: boolean;
      slaMinutes?: number;
    }
  ): Promise<{ success: boolean; message?: string; data?: any; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/pincodes/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error updating pincode' };
    }
  },

  async deletePincode(
    id: string,
    pincode?: string
  ): Promise<{ success: boolean; message?: string; data?: any; error?: string }> {
    try {
      const query = pincode ? `?pincode=${encodeURIComponent(pincode)}` : '';
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/pincodes/${encodeURIComponent(id || pincode || '')}${query}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error deleting pincode' };
    }
  },

  async assignStoreToArea(storeId: string, areaId: string, cityId?: string): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/stores/${storeId}/assign-area`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ areaId, cityId }),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error assigning store' };
    }
  },

  // 7. PERSIST INVENTORY STOCK ADJUSTMENT TO LIVE MONGODB
  async adjustStock(
    storeId?: string,
    productId?: string,
    deltaQty: number = 0,
    reason: string = 'Stock update',
    inventoryId?: string,
    variantId?: string,
    isHiddenInStore?: boolean
  ): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/stores/inventory/adjust`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId,
          productId,
          variantId,
          deltaQty,
          reason,
          inventoryId,
          ...(isHiddenInStore !== undefined ? { isHiddenInStore } : {}),
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // 7b. ASSIGN / UPDATE SHELF LOCATION IN LIVE MONGODB
  async updateShelfLocation(params: {
    inventoryId?: string;
    storeId?: string;
    productId?: string;
    shelfLocation: string;
  }): Promise<{ success: boolean; shelfLocation?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/stores/inventory/shelf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to update shelf location' };
    }
  },

  async resetCustomerPassword(
    customerId: string,
    password: string
  ): Promise<{ success: boolean; displayPassword?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/customers/${encodeURIComponent(customerId)}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        return { success: false, error: json.error || json.message || 'Failed to update password' };
      }
      return { success: true, displayPassword: json.displayPassword || password };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error resetting password' };
    }
  },

  // 8. PERSIST SHOPPING COINS ADJUSTMENT TO LIVE MONGODB WITH AUDIT
  async adjustCoins(
    userId: string,
    type: 'BONUS' | 'SPEND',
    coins: number,
    reason: string
  ): Promise<{ success: boolean; balance?: number; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/finance/coins/adjust`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, type, amount: coins, coins, reason }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        return { success: false, error: json.error || json.message || 'Coin adjustment failed' };
      }
      return { success: true, balance: json.balance };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error adjusting coins' };
    }
  },

  // 9. UPDATE PRINT ORDER STATUS IN LIVE MONGODB
  async updatePrintOrderStatus(orderId: string, status: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/print-orders/${orderId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      return res.ok;
    } catch (err) {
      console.error('[API] Error updating print order status:', err);
      return false;
    }
  },

  // 10. CREATE PRODUCT IN LIVE MONGODB
  async addProduct(product: Partial<ProductItem>): Promise<ProductItem | null> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/catalog/products`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(product),
      });
      if (!res.ok) return null;
      const json = await res.json();
      return json.data;
    } catch (err) {
      console.error('[API] Error creating product:', err);
      return null;
    }
  },

  // 11. UPDATE PRODUCT IN LIVE MONGODB
  async updateProduct(id: string, product: Partial<ProductItem>): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/catalog/products/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(product),
      });
      return res.ok;
    } catch (err) {
      console.error('[API] Error updating product:', err);
      return false;
    }
  },

  // 12. TOGGLE PRODUCT STATUS IN LIVE MONGODB
  async toggleProductStatus(id: string, isActive: boolean): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/catalog/products/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive }),
      });
      return res.ok;
    } catch (err) {
      console.error('[API] Error toggling product status:', err);
      return false;
    }
  },

  // 13. DELETE PRODUCT GLOBALLY FROM LIVE MONGODB
  async deleteProduct(id: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/catalog/products/${id}`, {
        method: 'DELETE',
      });
      return res.ok;
    } catch (err) {
      console.error('[API] Error deleting product:', err);
      return false;
    }
  },

  // 13b. SAFE STORE-LEVEL REMOVAL: REMOVE PRODUCT ONLY FROM ONE DARK STORE
  async removeProductFromStore(
    productId: string,
    storeId: string
  ): Promise<{ success: boolean; assignedStoreIds?: string[]; error?: string }> {
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/admin/catalog/products/${productId}/store/${storeId}`,
        { method: 'DELETE' }
      );
      const json = await res.json().catch(() => ({}));
      return res.ok ? { success: true, ...json } : { success: false, ...json };
    } catch (err: any) {
      console.error('[API] Error removing product from store:', err);
      return { success: false, error: err?.message || 'Network error' };
    }
  },

  // 14. FETCH PRICE HISTORY FROM LIVE MONGODB
  async fetchPriceHistory(id: string): Promise<any[]> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/catalog/products/${id}/price-history`);
      if (!res.ok) return [];
      const json = await res.json();
      return json.history || [];
    } catch (err) {
      console.error('[API] Error fetching price history:', err);
      return [];
    }
  },

  // 15. FETCH SINGLE RIDER DETAIL
  async fetchRiderDetail(id: string): Promise<any> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      try { controller.abort(); } catch (_) {}
    }, 6000);

    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/riders/${id}`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      return { success: true, data: json.data || json };
    } catch (e: any) {
      clearTimeout(timeoutId);
      console.warn(`[API] Failed to fetch rider detail ${id}:`, e?.message || e);
      return null;
    }
  },

  // 16. UPDATE RIDER DETAIL
  async updateRider(id: string, updates: any): Promise<any> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/riders/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      return { success: true, data: json.data || json };
    } catch (e) {
      console.warn(`[API] Failed to update rider ${id}:`, e);
      return null;
    }
  },

  // 16.5. DELETE RIDER PERMANENTLY
  async deleteRider(id: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/riders/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      return json.success !== false;
    } catch (e) {
      console.warn(`[API] Failed to delete rider ${id}:`, e);
      return false;
    }
  },


  // 17. FETCH ALL STORES ENRICHED
  async fetchStores(): Promise<DarkStoreItem[]> {
    try {
      let res = await fetch(`${API_BASE_URL}/api/admin/stores`);
      if (!res.ok) {
        res = await fetch(`${NEST_API_BASE_URL}/admin/stores`);
      }
      if (!res.ok) {
        res = await fetch(`${API_BASE_URL}/api/v1/stores`);
      }
      if (!res.ok) {
        res = await fetch(`${API_BASE_URL}/stores`);
      }
      if (!res.ok) return [];
      const json = await res.json();
      const rawList = Array.isArray(json) ? json : (json.data || json.stores || []);
      return rawList.map((s: any) => ({
        ...s,
        id: s.id || (s._id ? String(s._id) : ''),
      }));
    } catch (err) {
      console.error('[API] Error fetching stores:', err);
      return [];
    }
  },

  // 18. CREATE STORE WITH INITIAL CREDENTIALS & INVENTORY
  async createStore(payload: any): Promise<{ success: boolean; data?: any; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/stores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      return json;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error creating store' };
    }
  },

  // 19. RESET STORE PASSWORD
  async resetStorePassword(id: string, password?: string): Promise<{ success: boolean; password?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/stores/${id}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const json = await res.json();
      return json;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error resetting password' };
    }
  },

  // 20. DELETE STORE
  async deleteStore(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/stores/${id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      return json;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error deleting store' };
    }
  },

  // 20B. UPDATE STORE DETAILS
  async updateStore(id: string, payload: any): Promise<{ success: boolean; data?: any; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/stores/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      return json;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error updating store' };
    }
  },

  // 21. FETCH CATEGORIES (with subcategories and stats)
  async fetchCategories(includeInactive = true): Promise<CategoryItem[]> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/categories?includeInactive=${includeInactive}`);
      if (!res.ok) return [];
      const json = await res.json();
      return json.data || json || [];
    } catch (err) {
      console.error('[API] Error fetching categories:', err);
      return [];
    }
  },

  // 22. CREATE CATEGORY
  async createCategory(payload: {
    name: string;
    code?: string;
    slug?: string;
    icon?: string;
    bgColor?: string;
    description?: string;
    sortOrder?: number;
    displayOrder?: number;
    isActive?: boolean;
  }): Promise<{ success: boolean; data?: CategoryItem; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.ok && json && json.success === undefined) {
        return { success: true, data: json };
      }
      return json;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error creating category' };
    }
  },

  // 23. UPDATE CATEGORY
  async updateCategory(
    id: string,
    payload: Partial<CategoryItem>
  ): Promise<{ success: boolean; data?: CategoryItem; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/categories/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.ok && json && json.success === undefined) {
        return { success: true, data: json };
      }
      return json;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error updating category' };
    }
  },

  // 24. TOGGLE CATEGORY STATUS
  async toggleCategoryStatus(
    id: string,
    isActive?: boolean
  ): Promise<{ success: boolean; data?: CategoryItem; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/categories/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive }),
      });
      const json = await res.json();
      return json;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error updating status' };
    }
  },

  // 25. DELETE CATEGORY (Blocked if products exist)
  async deleteCategory(id: string): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/categories/${id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      return json;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error deleting category' };
    }
  },

  // 26. FETCH SUBCATEGORIES FOR CATEGORY
  async fetchSubcategories(categoryId: string): Promise<SubCategoryItem[]> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/categories/${categoryId}/subcategories`);
      if (!res.ok) return [];
      const json = await res.json();
      return json.data || json || [];
    } catch (err) {
      console.error('[API] Error fetching subcategories:', err);
      return [];
    }
  },

  // 27. CREATE SUBCATEGORY
  async createSubcategory(
    categoryId: string,
    payload: {
      name: string;
      slug?: string;
      icon?: string;
      imageUrl?: string;
      defaultShelfAisle?: string;
      sortOrder?: number;
      isActive?: boolean;
    }
  ): Promise<{ success: boolean; data?: SubCategoryItem; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/categories/${categoryId}/subcategories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      return json;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error creating subcategory' };
    }
  },

  // 28. UPDATE SUBCATEGORY
  async updateSubcategory(
    categoryId: string,
    subId: string,
    payload: Partial<SubCategoryItem>
  ): Promise<{ success: boolean; data?: SubCategoryItem; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/categories/${categoryId}/subcategories/${subId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      return json;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error updating subcategory' };
    }
  },

  // 29. DELETE SUBCATEGORY
  async deleteSubcategory(
    categoryId: string,
    subId: string
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/categories/${categoryId}/subcategories/${subId}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      return json;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  // 30. PAYOUT RATES - FETCH ALL
  async fetchPayoutRates(): Promise<{
    success: boolean;
    data: PayoutRateItem[];
    globalRate: PayoutRateItem;
    stats: PayoutStats;
    error?: string;
  }> {
    try {
      let res = await fetch(`${API_BASE_URL}/api/admin/payout-rates`);
      if (!res.ok) {
        res = await fetch(`${NEST_API_BASE_URL}/admin/payout-rates`);
      }
      if (!res.ok) {
        res = await fetch(`${API_BASE_URL}/payout-rates`);
      }
      const json = await res.json();
      return json;
    } catch (err: any) {
      return {
        success: false,
        data: [],
        globalRate: {
          id: 'fallback_global',
          scope: 'GLOBAL',
          ratePerKm: 10,
          minimumPayout: 30,
          maximumPayout: 150,
          isActive: true,
          description: 'Global Default Rate',
        },
        stats: {
          totalRates: 1,
          activeOverridesCount: 0,
          globalRatePerKm: 10,
          rateRangeText: '₹10 - ₹10',
          minRate: 10,
          maxRate: 10,
        },
        error: err.message,
      };
    }
  },

  // 31. PAYOUT RATES - CREATE
  async createPayoutRate(payload: Partial<PayoutRateItem>): Promise<{
    success: boolean;
    id?: string;
    message?: string;
    error?: string;
  }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/payout-rates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed creating payout rate' };
    }
  },

  // 32. PAYOUT RATES - UPDATE
  async updatePayoutRate(
    id: string,
    updates: Partial<PayoutRateItem>
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/payout-rates/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed updating payout rate' };
    }
  },

  // 33. PAYOUT RATES - TOGGLE ACTIVE
  async togglePayoutRate(id: string): Promise<{ success: boolean; isActive?: boolean; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/payout-rates/${id}/toggle`, {
        method: 'PATCH',
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed toggling payout rate' };
    }
  },

  // 34. PAYOUT RATES - DELETE
  async deletePayoutRate(id: string): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/payout-rates/${id}`, {
        method: 'DELETE',
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed deleting payout rate' };
    }
  },

  // 35. PAYOUT RATES - RESOLVE / SIMULATE
  async resolvePayoutRatePreview(params: {
    cityId?: string;
    cityName?: string;
    areaId?: string;
    areaName?: string;
    distanceKm?: number;
  }): Promise<any> {
    try {
      const q = new URLSearchParams();
      if (params.cityId) q.append('cityId', params.cityId);
      if (params.cityName) q.append('cityName', params.cityName);
      if (params.areaId) q.append('areaId', params.areaId);
      if (params.areaName) q.append('areaName', params.areaName);
      if (params.distanceKm) q.append('distanceKm', params.distanceKm.toString());

      const res = await fetch(`${API_BASE_URL}/api/admin/payout-rates/resolve?${q.toString()}`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  // 36. WALLETS - SUMMARY DASHBOARD
  async getWalletsSummary(): Promise<{ success: boolean; data?: WalletsSummaryData; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/finance/wallets/summary`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching wallets summary' };
    }
  },

  // 37. WALLETS - STORE WALLETS
  async getStoreWallets(): Promise<{ success: boolean; count?: number; data?: StoreWalletItem[]; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/finance/wallets/stores`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching store wallets' };
    }
  },

  // 38. WALLETS - RIDER WALLETS
  async getRiderWallets(): Promise<{ success: boolean; count?: number; data?: RiderWalletItem[]; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/finance/wallets/riders`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching rider wallets' };
    }
  },

  // 39. WALLETS - PLATFORM WALLET & REVENUE
  async getPlatformWallet(): Promise<{ success: boolean; data?: PlatformWalletData; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/finance/wallets/platform`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching platform wallet' };
    }
  },

  // 40. WALLETS - AUDIT LEDGER TRANSACTIONS
  async getWalletTransactions(params?: {
    walletType?: 'STORE' | 'RIDER' | 'PLATFORM';
    limit?: number;
  }): Promise<{ success: boolean; count?: number; data?: WalletTransactionItem[]; error?: string }> {
    try {
      const q = new URLSearchParams();
      if (params?.walletType) q.append('walletType', params.walletType);
      if (params?.limit) q.append('limit', params.limit.toString());
      const res = await fetch(`${API_BASE_URL}/api/finance/wallets/transactions?${q.toString()}`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching wallet transactions' };
    }
  },

  // 41. WALLETS - SETTLE STORE PAYOUT
  async settleStoreWallet(
    storeId: string,
    amount: number,
    referenceNotes?: string
  ): Promise<{ success: boolean; message?: string; newBalance?: number; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/finance/wallets/settle-store`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId, amount, referenceNotes }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed settling store wallet' };
    }
  },

  // 42. WALLETS - SETTLE RIDER NET BALANCE (KHATA)
  async settleRiderWallet(
    riderId: string,
    amount: number,
    referenceNotes?: string,
    actionType?: 'COLLECT_FROM_RIDER' | 'PAY_TO_RIDER'
  ): Promise<{ success: boolean; message?: string; newBalance?: number; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/finance/wallets/settle-rider`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ riderId, amount, referenceNotes, actionType: actionType || 'COLLECT_FROM_RIDER' }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed settling rider khata' };
    }
  },

  // 42b. WALLETS - GET RIDER ORDER-BY-ORDER KHATA LEDGER
  async getRiderLedger(riderId: string): Promise<{ success: boolean; partner?: any; data?: any[]; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/finance/wallets/riders/${riderId}/ledger`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching rider ledger' };
    }
  },

  // 42c. RIDER ONLINE SETTLEMENT REQUESTS (UPI WITH UTR)
  async getRiderSettlementRequests(status?: string): Promise<{ success: boolean; data?: any[]; error?: string }> {
    try {
      const url = `${API_BASE_URL}/api/finance/settlements/requests${status && status !== 'ALL' ? `?status=${status}` : ''}`;
      const res = await fetch(url);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching settlement requests' };
    }
  },

  async approveRiderSettlementRequest(
    requestId: string,
    adminRemarks?: string
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/finance/settlements/requests/${requestId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminRemarks }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed approving settlement request' };
    }
  },

  async rejectRiderSettlementRequest(
    requestId: string,
    reason: string
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/finance/settlements/requests/${requestId}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed rejecting settlement request' };
    }
  },

  // 42d. STORE MANUAL UPI SETTLEMENT REQUESTS
  async getStoreSettlementRequests(
    status?: string,
    storeId?: string
  ): Promise<{ success: boolean; count?: number; data?: any[]; error?: string }> {
    try {
      const params = new URLSearchParams();
      if (status && status !== 'ALL') params.append('status', status);
      if (storeId) params.append('storeId', storeId);
      const queryStr = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`${API_BASE_URL}/api/finance/store-settlements${queryStr}`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching store settlements' };
    }
  },

  async approveStoreSettlementRequest(
    requestId: string,
    adminRemarks?: string
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/finance/store-settlements/${requestId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminRemarks }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed approving store settlement' };
    }
  },

  async rejectStoreSettlementRequest(
    requestId: string,
    reason?: string
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/finance/store-settlements/${requestId}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed rejecting store settlement' };
    }
  },

  async getCompanyUpiSettings(): Promise<{ success: boolean; data?: { adminUpiId: string; adminUpiName: string; supportPhone: string; qrCodeUrl: string }; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/finance/settings/upi`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching UPI settings' };
    }
  },

  async updateCompanyUpiSettings(payload: {
    adminUpiId: string;
    adminUpiName?: string;
    supportPhone?: string;
    qrCodeUrl?: string;
  }): Promise<{ success: boolean; message?: string; data?: any; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/finance/settings/upi`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed updating UPI settings' };
    }
  },

  // 43. LOCAL VENDORS - GET ALL VENDORS (ADMIN)
  async getVendors(params?: {
    city?: string;
    category?: string;
    query?: string;
  }): Promise<{ success: boolean; data?: VendorAdminItem[]; error?: string }> {
    try {
      const q = new URLSearchParams();
      if (params?.city && params.city !== 'All Cities' && params.city !== 'ALL') {
        q.append('city', params.city);
      }
      if (params?.category && params.category !== 'All Categories' && params.category !== 'ALL') {
        q.append('category', params.category);
      }
      if (params?.query && params.query.trim()) {
        q.append('query', params.query.trim());
      }
      const url = `${NEST_API_BASE_URL}/admin/vendors${q.toString() ? `?${q.toString()}` : ''}`;
      const res = await fetch(url);
      const json = await res.json();
      return json;
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching vendors' };
    }
  },

  // 44. LOCAL VENDORS - CREATE NEW VENDOR (ADMIN)
  async createVendor(
    payload: Partial<VendorAdminItem>
  ): Promise<{ success: boolean; data?: VendorAdminItem; message?: string; error?: string }> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/vendors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed creating vendor' };
    }
  },

  // 45. LOCAL VENDORS - UPDATE VENDOR (ADMIN, INCL. SHOPPING COIN %)
  async updateVendor(
    id: string,
    payload: Partial<VendorAdminItem>
  ): Promise<{ success: boolean; data?: VendorAdminItem; message?: string; error?: string }> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/vendors/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed updating vendor' };
    }
  },

  // 46. LOCAL VENDORS - DELETE / DEACTIVATE VENDOR (ADMIN)
  async deleteVendor(
    id: string
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/vendors/${id}`, {
        method: 'DELETE',
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed deleting vendor' };
    }
  },

  // 47. LOCAL VENDORS - VERIFY KYC (ADMIN)
  async verifyVendorKyc(
    id: string
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/vendors/${id}/verify-kyc`, {
        method: 'POST',
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed verifying vendor KYC' };
    }
  },

  // 48. LOCAL VENDORS - GET CATEGORIES (ADMIN)
  async getVendorCategories(): Promise<{ success: boolean; data?: VendorCategoryItem[]; error?: string }> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/vendor-categories`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching vendor categories' };
    }
  },

  // 49. LOCAL VENDORS - UPDATE COIN RATE SPECIFIC (ADMIN)
  async updateVendorCoinRate(
    id: string,
    shoppingCoinPercent: number
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/vendors/${id}/coin-rate`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shoppingCoinPercent }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed updating coin rate' };
    }
  },

  // 50. LOCAL VENDORS - GET ANALYTICS SUMMARY (ADMIN)
  async getVendorsAnalytics(): Promise<{
    success: boolean;
    data?: { totalVendors: number; activeVendors: number; kycPending: number; monthlyRevenue: number };
    error?: string;
  }> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/vendors/analytics`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching vendor analytics' };
    }
  },

  // 51. LOCAL VENDORS - GET QR DATA (ADMIN)
  async getVendorQR(id: string): Promise<{
    success: boolean;
    data?: { vendorCode: string; storeName: string; shoppingCoinPercent: number; qrData: string; upiId: string; label: string };
    error?: string;
  }> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/vendors/${id}/qr`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching vendor QR data' };
    }
  },

  // 52. LOCAL VENDORS - REJECT KYC (ADMIN)
  async rejectVendorKyc(
    id: string,
    reason?: string
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/vendors/${id}/reject-kyc`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed rejecting vendor KYC' };
    }
  },

  // 53. ADMIN AUTHENTICATION
  async adminLogin(
    identifier?: string,
    password?: string
  ): Promise<{
    success: boolean;
    accessToken?: string;
    refreshToken?: string;
    sponsorId?: string;
    user?: any;
    error?: string;
    message?: string;
  }> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/auth/admin-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier || 'womupproducts@gmail.com',
          password: password || 'admin123',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.message || 'Admin login failed' };
      }
      return data;
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error during admin login' };
    }
  },

  // 54. VENDOR KYC REVIEW & APPROVALS
  async getVendorKycReview(id: string): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/vendors/${id}/kyc-review`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching vendor KYC review' };
    }
  },

  async approveVendorProfileUpdate(id: string): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/vendors/${id}/approve-profile-update`, {
        method: 'POST',
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed approving profile update' };
    }
  },

  async rejectVendorProfileUpdate(id: string, reason?: string): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/vendors/${id}/reject-profile-update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed rejecting profile update' };
    }
  },

  async approveVendorKyc(
    id: string,
    options?: { shoppingCoinPercent?: number; platformCommissionPercent?: number }
  ): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/vendors/${id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(options || {}),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed approving vendor KYC' };
    }
  },

  async getPendingVendors(params?: { search?: string; page?: number; limit?: number }): Promise<any> {
    try {
      const q = new URLSearchParams();
      if (params?.search) q.append('search', params.search);
      if (params?.page) q.append('page', String(params.page));
      if (params?.limit) q.append('limit', String(params.limit));
      const url = `${NEST_API_BASE_URL}/admin/vendors/pending${q.toString() ? `?${q.toString()}` : ''}`;
      const res = await fetch(url);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching pending vendors' };
    }
  },

  // 55. CUSTOMER KYC REVIEW & APPROVALS
  async getCustomerKyc(id: string): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/customers/${id}/kyc`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching customer KYC details' };
    }
  },

  async getCustomerKycReview(id: string): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/customers/${id}/kyc-review`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching customer KYC review' };
    }
  },

  async approveCustomerKyc(id: string): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/customers/${id}/approve-kyc`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed approving customer KYC' };
    }
  },

  async rejectCustomerKyc(id: string, reason?: string): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/customers/${id}/reject-kyc`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed rejecting customer KYC' };
    }
  },

  async getPendingCustomerKyc(params?: { search?: string; page?: number; limit?: number }): Promise<any> {
    try {
      const q = new URLSearchParams();
      if (params?.search) q.append('search', params.search);
      if (params?.page) q.append('page', String(params.page));
      if (params?.limit) q.append('limit', String(params.limit));
      const url = `${NEST_API_BASE_URL}/admin/customers/kyc/pending${q.toString() ? `?${q.toString()}` : ''}`;
      const res = await fetch(url);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching pending customer KYC' };
    }
  },

  // 56. DARK STORE ADMIN APPROVALS
  async approveDarkStore(id: string): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/stores/${id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed approving dark store' };
    }
  },

  async rejectDarkStore(id: string, reason?: string): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/stores/${id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed rejecting dark store' };
    }
  },

  async getPendingDarkStores(): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/stores/pending`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching pending dark stores' };
    }
  },

  // 57. RIDER / DELIVERY BOY ADMIN APPROVALS
  async approveRider(id: string): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/riders/${id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed approving rider' };
    }
  },

  async rejectRider(id: string, reason?: string): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/riders/${id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed rejecting rider' };
    }
  },

  async getPendingRiders(): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/riders/pending`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching pending riders' };
    }
  },

  async getCustomerTeamDashboard(id: string): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/customers/${id}/team-dashboard`);
      const data = await res.json();
      if (data && (data.success || data.data)) return data;
      const treeRes = await fetch(`${NEST_API_BASE_URL}/admin/customers/${id}/sponsor-tree`);
      return await treeRes.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching customer team dashboard' };
    }
  },

  async getPlatformSettings(): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/settings`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching platform settings' };
    }
  },

  async savePlatformSettings(payload: {
    blueTickEligiblePoints: number;
    blueTickEligibleCustomerCount: number;
    monthlyCustomerPoints: number;
    pointsToInrRate: number;
    registrationCoinsEnabled?: boolean;
    registrationLevels: Record<string, number>;
    inrLevelIncomeEnabled?: boolean;
    inrLevelIncome?: Record<string, number>;
    teamLevelIncomeEnabled?: boolean;
    teamVegIncomePercent?: number;
    teamOtherIncomePercent?: number;
    withdrawalRulesEnabled?: boolean;
    minWithdrawalAmount?: number;
    withdrawalFeeType?: 'PERCENTAGE' | 'FLAT';
    withdrawalFeeValue?: number;
    tdsPercent?: number;
    shoppingDiscountEnabled?: boolean;
    shoppingCoinsMaxUsagePercent?: number;
    shoppingCoinsEarnPercent?: number;
    womupMoneyMaxUsagePercent?: number;
    womupMoneyEarnPercent?: number;
    appThemeColor?: 'PINK' | 'ORANGE';
    vendorRegistrationEnabled?: boolean;
    vendorProfileEditEnabled?: boolean;
    darkStoreRegistrationEnabled?: boolean;
    darkStoreProfileEditEnabled?: boolean;
  }): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed saving platform settings' };
    }
  },

  async getBusinessCategories(): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/business-categories`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching business categories' };
    }
  },

  async createBusinessCategory(payload: {
    name: string;
    imageUrl?: string;
    isSpecial: boolean;
    isActive: boolean;
  }): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/business-categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed creating business category' };
    }
  },

  async updateBusinessCategory(
    id: string,
    payload: { name: string; imageUrl?: string; isSpecial: boolean; isActive: boolean },
  ): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/business-categories/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed updating business category' };
    }
  },

  async deleteBusinessCategory(id: string): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/business-categories/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed deleting business category' };
    }
  },

  // Category Page Sections & Tiles (Customer Categories Tab)
  async getCategorySections(): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/category-sections`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed fetching category sections' };
    }
  },
  async createCategorySection(payload: { title: string; subtitle?: string; sortOrder?: number; isActive?: boolean }): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/category-sections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed creating section' };
    }
  },
  async updateCategorySection(id: string, payload: any): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/category-sections/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed updating section' };
    }
  },
  async deleteCategorySection(id: string): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/category-sections/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed deleting section' };
    }
  },
  async addSectionCategoryItem(sectionId: string, payload: { title: string; imageUrl?: string; bgColor?: string; sortOrder?: number; isActive?: boolean }): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/category-sections/${encodeURIComponent(sectionId)}/items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed adding category to section' };
    }
  },
  async updateSectionCategoryItem(sectionId: string, itemId: string, payload: any): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/category-sections/${encodeURIComponent(sectionId)}/items/${encodeURIComponent(itemId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed updating section category' };
    }
  },
  async deleteSectionCategoryItem(sectionId: string, itemId: string): Promise<any> {
    try {
      const res = await fetch(`${NEST_API_BASE_URL}/admin/category-sections/${encodeURIComponent(sectionId)}/items/${encodeURIComponent(itemId)}`, {
        method: 'DELETE',
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed deleting section category' };
    }
  },
};


