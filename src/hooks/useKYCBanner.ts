import { useState, useEffect, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { api, API_BASE_URL } from '../services/api';
import io, { Socket } from 'socket.io-client';
import { normalizeKycStatus } from '../services/kycService';
import { AuthService } from '../services/authService';
import { StorageService } from '../services/storageService';

export type BannerVariant = 'WARNING' | 'INFO' | 'SUCCESS' | 'ERROR';

export interface KYCBannerData {
  bannerType: BannerVariant;
  kycStatus: number; // 0=NotSubmitted, 1=UnderReview, 2=Verified, 3=Rejected
  title: string;
  subtitle: string;
  ctaText: string;
  ctaAction: 'OPEN_KYC' | 'VIEW_STATUS' | 'VIEW_WALLET' | 'RESUBMIT';
  icon: 'alert-circle' | 'clock' | 'check-circle' | 'x-circle';
  backgroundColor: string;
  borderColor: string;
  textColor: string;
  isDismissible: boolean;
  rejectionReason?: string;
  approvedAt?: string;
}

const DISMISS_KEY = '@womup_kyc_banner_dismissed';

export const useKYCBanner = () => {
  const { user, setUser } = useApp();
  const { isAuthenticated } = useAuth();
  // Derive initial banner from local user state
  const deriveFromUser = useCallback((): KYCBannerData => {
    const normalized = normalizeKycStatus((user as any)?.customerKycStatus, user);

    if (normalized === 'VERIFIED') {
      return {
        bannerType: 'SUCCESS',
        kycStatus: 2,
        title: 'KYC Verified · Income Unlocked',
        subtitle:
          user?.sponsorCode && !['WOM001', 'WOMUP001', 'WORMUP001'].includes(user.sponsorCode)
            ? '₹20 bonus credited to sponsor'
            : 'All income features unlocked',
        ctaText: 'View Details',
        ctaAction: 'VIEW_STATUS',
        icon: 'check-circle',
        backgroundColor: '#DCFCE7',
        borderColor: '#86EFAC',
        textColor: '#166534',
        isDismissible: true,
      };
    }

    if (normalized === 'PENDING') {
      return {
        bannerType: 'INFO',
        kycStatus: 1,
        title: 'KYC Under Review',
        subtitle: 'Verification in 24 hours',
        ctaText: 'View Status',
        ctaAction: 'VIEW_STATUS',
        icon: 'clock',
        backgroundColor: '#DBEAFE',
        borderColor: '#93C5FD',
        textColor: '#1E40AF',
        isDismissible: false,
      };
    }

    if (normalized === 'REJECTED') {
      return {
        bannerType: 'ERROR',
        kycStatus: 3,
        title: 'KYC Rejected · Resubmit',
        subtitle: `Reason: ${(user as any)?.customerAadharRejectionReason || (user as any)?.kycRejectReason || 'Document not clear'}`,
        ctaText: 'Resubmit',
        ctaAction: 'RESUBMIT',
        icon: 'x-circle',
        backgroundColor: '#FEE2E2',
        borderColor: '#FCA5A5',
        textColor: '#991B1B',
        isDismissible: false,
      };
    }

    // Default: Not submitted (Warning)
    return {
      bannerType: 'WARNING',
      kycStatus: 0,
      title: 'Complete KYC · Unlock ₹20',
      subtitle: 'Verify Aadhaar in 2 minutes',
      ctaText: 'Verify Now',
      ctaAction: 'OPEN_KYC',
      icon: 'alert-circle',
      backgroundColor: '#FEF3C7',
      borderColor: '#FCD34D',
      textColor: '#B45309',
      isDismissible: false,
    };
  }, [user]);

  const [bannerData, setBannerData] = useState<KYCBannerData | null>(() =>
    isAuthenticated ? deriveFromUser() : null
  );
  const [isVisible, setIsVisible] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);

  // Fetch live banner configuration from backend
  const fetchBanner = useCallback(async () => {
    if (!isAuthenticated) {
      setBannerData(null);
      setIsVisible(false);
      setLoading(false);
      return;
    }

    // Show local user-derived banner immediately so Home doesn't jump 1s later
    setBannerData((prev) => prev || deriveFromUser());

    try {
      setLoading(true);
      const res = await api.get<any>('/users/dashboard-banner');
      if (res.success && res.data) {
        const norm = normalizeKycStatus(res.data.kycStatus, res.data);
        const resolvedData: KYCBannerData = {
          ...res.data,
          ctaText: norm === 'VERIFIED' ? (res.data.ctaText || 'View Details') : res.data.ctaText,
          ctaAction: norm === 'VERIFIED' ? 'VIEW_STATUS' : res.data.ctaAction,
        };
        setBannerData(resolvedData);

        // Check 3-day auto hide for verified status
        if (norm === 'VERIFIED' && res.data.approvedAt) {
          const approvedTime = new Date(res.data.approvedAt).getTime();
          const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
          if (Date.now() - approvedTime > threeDaysMs) {
            setIsVisible(false);
            setLoading(false);
            return;
          }
        }

        // Check if dismissed in this session
        const dismissed = await AsyncStorage.getItem(DISMISS_KEY);
        if (dismissed === 'true' && res.data.isDismissible) {
          setIsVisible(false);
        } else {
          setIsVisible(true);
        }
      } else {
        setBannerData(deriveFromUser());
        setIsVisible(true);
      }
    } catch {
      setBannerData(deriveFromUser());
      setIsVisible(true);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, deriveFromUser]);

  useEffect(() => {
    fetchBanner();
  }, [fetchBanner]);

  // Real-time WebSocket listener for immediate banner + user profile sync
  useEffect(() => {
    if (!isAuthenticated) return;

    const currentUserId = user?.id || (user as any)?._id;
    const baseUrl = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
    let socket: Socket | null = null;

    const handleKycChanged = () => {
      fetchBanner();
      AuthService.getProfile()
        .then((profile) => {
          if (profile) {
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

    try {
      socket = io(`${baseUrl}/tracking`, { transports: ['websocket', 'polling'] });
      socket.on('connect', () => {
        if (currentUserId) {
          socket?.emit('join_user', { userId: currentUserId });
        }
      });
      socket.on('customer_kyc_approved', handleKycChanged);
      socket.on('kyc_approved', handleKycChanged);
      socket.on('kyc_rejected', handleKycChanged);
    } catch (_) {}

    return () => {
      if (socket) socket.disconnect();
    };
  }, [isAuthenticated, user?.id, (user as any)?._id, fetchBanner, setUser]);

  const dismissBanner = async () => {
    setIsVisible(false);
    await AsyncStorage.setItem(DISMISS_KEY, 'true');
  };

  return {
    bannerData,
    isVisible,
    loading,
    refreshBanner: fetchBanner,
    dismissBanner,
  };
};
