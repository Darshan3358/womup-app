import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
  Image,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { COLORS, GRADIENTS } from '../theme/colors';
import { SPACING, RADIUS } from '../theme/spacing';
import { Header } from '../components/common/Header';
import { useApp } from '../context/AppContext';
import { normalizeKycStatus } from '../services/kycService';
import { api, LEGAL_URLS } from '../services/api';
import { AuthService } from '../services/authService';
import { StorageService } from '../services/storageService';
import { Linking } from 'react-native';

export const S26_AccountScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { user, setUser, logout, setActiveScreen } = useApp();
  const [isUpdatingAvatar, setIsUpdatingAvatar] = useState(false);

  const handleChangeProfilePicture = async () => {
    try {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission Required', 'Please allow photo library access to change your profile picture.');
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (result.canceled || !result.assets?.[0]?.uri) return;

      setIsUpdatingAvatar(true);
      const avatarUrl = await AuthService.updateAvatar(
        result.assets[0].uri,
        user.id || (user as any)._id,
      );
      setUser((prev) => {
        const next = { ...prev, avatar: avatarUrl };
        StorageService.saveItem(StorageService.KEYS.USER, next);
        return next;
      });
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not update profile picture. Please try again.');
    } finally {
      setIsUpdatingAvatar(false);
    }
  };

  const handleLogout = async () => {
    if (Platform.OS === 'web') {
      const confirmed = typeof window !== 'undefined' ? window.confirm('Are you sure you want to log out from Womup?') : true;
      if (confirmed) {
        await logout();
      }
    } else {
      Alert.alert(
        'Log Out',
        'Are you sure you want to log out from Womup?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Log Out',
            style: 'destructive',
            onPress: async () => {
              await logout();
            },
          },
        ]
      );
    }
  };

  const normKyc = normalizeKycStatus((user as any)?.customerKycStatus, user);
  const kycBadge =
    normKyc === 'VERIFIED'
      ? 'Verified'
      : normKyc === 'PENDING'
      ? 'Under Review'
      : normKyc === 'REJECTED'
      ? 'Rejected'
      : 'Pending KYC';
  const kycSubtitle =
    normKyc === 'VERIFIED'
      ? 'Aadhaar & Bank Account Verified'
      : normKyc === 'PENDING'
      ? 'Documents submitted, under verification'
      : normKyc === 'REJECTED'
      ? 'Verification rejected, tap to resubmit'
      : 'Aadhaar front/back, bank details & payouts';

  const menuItems = [
    {
      title: 'My Team / My Network',
      subtitle: 'Track your referrals and team earnings',
      badge: '7 Levels',
      badgeColor: COLORS.primary,
      badgeBg: '#EEF2FF',
      icon: 'people-outline',
      color: COLORS.primary,
      action: () => setActiveScreen('MyTeam'),
    },
    {
      title: 'My Addresses',
      subtitle: `${user.savedAddresses?.length || 0} saved address${(user.savedAddresses?.length || 0) === 1 ? '' : 'es'}`,
      icon: 'location-outline',
      color: COLORS.hotPink,
      action: () => setActiveScreen('C11_AddAddress'),
    },
    {
      title: 'KYC & Bank Verification',
      subtitle: kycSubtitle,
      badge: kycBadge,
      badgeColor:
        normKyc === 'VERIFIED'
          ? '#059669'
          : normKyc === 'REJECTED'
          ? '#DC2626'
          : normKyc === 'PENDING'
          ? '#D97706'
          : COLORS.hotPink,
      badgeBg:
        normKyc === 'VERIFIED'
          ? '#DCFCE7'
          : normKyc === 'REJECTED'
          ? '#FEE2E2'
          : normKyc === 'PENDING'
          ? '#FEF3C7'
          : '#FFF0F7',
      icon: 'shield-checkmark-outline',
      color:
        normKyc === 'VERIFIED'
          ? '#059669'
          : normKyc === 'REJECTED'
          ? '#DC2626'
          : normKyc === 'PENDING'
          ? '#D97706'
          : '#2563EB',
      action: () => setActiveScreen('KYC'),
    },
    {
      title: 'Payment Methods',
      subtitle: 'Saved UPI, Cards & Wallets',
      icon: 'card-outline',
      color: COLORS.blue,
      action: () => setActiveScreen('C22_Payment'),
    },
    {
      title: 'My Orders',
      subtitle: 'Track, view or reorder past items',
      icon: 'receipt-outline',
      color: COLORS.purple,
      action: () => setActiveScreen('C25_OrderHistory'),
    },
    {
      title: 'My Referrals',
      subtitle: `You earned ${user.shoppingCoins || 0} SC`,
      badge: `${user.shoppingCoins || 0} SC`,
      icon: 'gift-outline',
      color: COLORS.hotPink,
      action: () => setActiveScreen('C09_ReferralCode'),
    },
    {
      title: 'Help & Support',
      subtitle: '24x7 Helpline, WhatsApp, FAQs & Tickets',
      icon: 'help-circle-outline',
      color: COLORS.darkBlue,
      action: () => setActiveScreen('Blinkit_Support'),
    },
    {
      title: 'Settings',
      subtitle: 'Notifications, language, privacy',
      icon: 'settings-outline',
      color: COLORS.textMuted,
      action: () => Alert.alert('Settings', 'App version: v1.0.0 (Production)'),
    },
    {
      title: 'Privacy Policy & Terms',
      subtitle: 'Data protection, legal terms & deletion info',
      icon: 'document-text-outline',
      color: '#475569',
      action: () => Linking.openURL(LEGAL_URLS.privacyPolicy),
    },
    {
      title: 'Delete Account',
      subtitle: 'Permanently delete your WOMART account & data',
      icon: 'trash-outline',
      color: COLORS.error,
      action: () => {
        Alert.alert(
          'Delete WOMART Account?',
          'This permanently deletes your profile, saved addresses, KYC data, cart and sessions.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete Forever',
              style: 'destructive',
              onPress: async () => {
                const res = await AuthService.deleteAccount('Deleted from account screen');
                if (res?.success) {
                  await logout();
                } else {
                  Alert.alert('Error', res?.message || 'Unable to delete account right now.');
                }
              },
            },
          ]
        );
      },
    },
  ];

  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      <Header
        title="My Account"
        showBack={false}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleChangeProfilePicture}
            disabled={isUpdatingAvatar}
            style={styles.avatarCircle}
          >
            {isUpdatingAvatar ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : user.avatar ? (
              <Image source={{ uri: user.avatar }} style={styles.avatarImage} />
            ) : (
              <Ionicons name="person" size={28} color={COLORS.white} />
            )}
            <View style={styles.avatarEditBadge}>
              <Ionicons name="camera" size={11} color={COLORS.white} />
            </View>
          </TouchableOpacity>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{user.fullName || 'Valued Customer'}</Text>
            {user.email ? <Text style={styles.profileEmail}>{user.email}</Text> : null}
            <Text style={styles.profilePhone}>
              {user.phoneNumber ? `+91 ${user.phoneNumber}` : 'No mobile linked'}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => setActiveScreen('C08_CreateAccount')}
            style={styles.editButton}
          >
            <Ionicons name="create-outline" size={20} color={COLORS.navy} />
          </TouchableOpacity>
        </View>

        {/* Shopping Coin Highlight Card with Gradient */}
        <LinearGradient
          colors={GRADIENTS.primary}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.coinCard}
        >
          <View style={styles.coinCardLeft}>
            <View style={styles.coinBadgeIcon}>
              <Ionicons name="ribbon" size={20} color={COLORS.white} />
            </View>
            <View>
              <Text style={styles.coinCardLabel}>Shopping Coin</Text>
              <Text style={styles.coinCardBalance}>{user.shoppingCoins.toLocaleString()} SC</Text>
              <Text style={styles.coinValueText}>Worth ₹{user.shoppingCoins} on your next order</Text>
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActiveScreen('C21_ApplyShoppingCoin')}
            style={styles.coinHistoryButton}
          >
            <Text style={styles.coinHistoryText}>Use Coins</Text>
          </TouchableOpacity>
        </LinearGradient>

        {/* Menu Items List */}
        <View style={styles.menuContainer}>
          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={index}
              activeOpacity={0.7}
              onPress={item.action}
              style={[
                styles.menuItem,
                index !== menuItems.length - 1 && styles.menuItemBorder,
              ]}
            >
              <View style={[styles.menuIconContainer, { backgroundColor: `${item.color}15` }]}>
                <Ionicons name={item.icon as any} size={20} color={item.color} />
              </View>

              <View style={styles.menuTextContainer}>
                <Text style={styles.menuTitle}>{item.title}</Text>
                <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
              </View>

              {item.badge ? (
                <View
                  style={[
                    styles.menuBadge,
                    (item as any).badgeBg && { backgroundColor: (item as any).badgeBg },
                  ]}
                >
                  <Text
                    style={[
                      styles.menuBadgeText,
                      (item as any).badgeColor && { color: (item as any).badgeColor },
                    ]}
                  >
                    {item.badge}
                  </Text>
                </View>
              ) : (
                <Ionicons name="chevron-forward" size={18} color={COLORS.border} />
              )}
            </TouchableOpacity>
          ))}
        </View>

        {/* Logout Button */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleLogout}
          style={styles.logoutButton}
        >
          <Ionicons name="log-out-outline" size={20} color={COLORS.error} />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>

        {/* In-App Branding */}
        <View style={styles.appBrandingContainer}>
          <Text style={styles.appBrandingTitle}>WOMART by Womup</Text>
          <Text style={styles.appBrandingTagline}>Empowerment • Shopping • Revolutions</Text>
          <Text style={styles.appBrandingVersion}>Version 1.0.0 (Production Build)</Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  scrollContent: {
    padding: SPACING.md,
    paddingBottom: 40,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: RADIUS.card,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.compact,
    position: 'relative',
  },
  avatarImage: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  avatarEditBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.hotPink,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.white,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.navy,
  },
  profilePhone: {
    fontSize: 13,
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  profileEmail: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  editButton: {
    padding: 6,
  },
  coinCard: {
    borderRadius: RADIUS.card,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
    shadowColor: COLORS.hotPink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  coinCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  coinBadgeIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinCardLabel: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  coinCardBalance: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.white,
  },
  coinValueText: {
    fontSize: 11,
    color: '#FFF0F7',
    fontWeight: '500',
  },
  coinHistoryButton: {
    backgroundColor: COLORS.white,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
  },
  coinHistoryText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.hotPink,
  },
  menuContainer: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.md,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },
  menuItemBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  menuIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuTextContainer: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  menuSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  menuBadge: {
    backgroundColor: '#FFF0F7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  menuBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.hotPink,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: RADIUS.card,
    backgroundColor: '#FFF5F6',
    borderWidth: 1,
    borderColor: '#FDECEE',
    gap: 8,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.error,
  },
  appBrandingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    paddingVertical: 12,
  },
  appBrandingTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy,
    letterSpacing: -0.3,
  },
  appBrandingTagline: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginTop: 3,
  },
  appBrandingVersion: {
    fontSize: 11,
    color: COLORS.secondaryText,
    marginTop: 2,
  },
});
