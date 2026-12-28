import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  Linking,
} from 'react-native';
import { LEGAL_URLS } from '../../services/api';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../context/AppContext';

interface MyProfileScreenProps {
  coinBalance?: number;
  onGoBack: () => void;
  onOpenWallet: () => void;
}

export const MyProfileScreen: React.FC<MyProfileScreenProps> = ({
  coinBalance = 2000,
  onGoBack,
  onOpenWallet,
}) => {
  const insets = useSafeAreaInsets();
  const { user, selectedAddress, currentCityName, setActiveScreen } = useApp();

  const savedAddresses = user?.savedAddresses || [];

  const displayCity =
    user?.registrationCity ||
    user?.preferredCityName ||
    selectedAddress?.city ||
    currentCityName ||
    'Ahmedabad';

  const savedAddressSummary =
    savedAddresses.length > 0
      ? `${savedAddresses.map((a) => a.type || a.city).slice(0, 3).join(', ')} (${displayCity})`
      : `Manage addresses (${displayCity})`;

  const handleLogout = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out of WOMUP Local?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: () => {
            setActiveScreen('Blinkit_Home');
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Top Header */}
      <View style={styles.headerBar}>
        <TouchableOpacity onPress={onGoBack} style={styles.backBtn} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Profile</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* User Card */}
        <View style={styles.userCard}>
          {user?.avatar ? (
            <Image source={{ uri: user.avatar }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder]}>
              <Ionicons name="person" size={30} color="#DB2777" />
            </View>
          )}

          <View style={styles.userInfo}>
            <Text style={styles.userName}>{user?.fullName || 'Manish Shah'}</Text>
            <View style={styles.userIdBadge}>
              <Text style={styles.userIdText}>Sponsor ID : {user?.referralCode || 'WOM5871'}</Text>
            </View>
            <Text style={styles.userPhone}>{user?.phoneNumber || '+91 98765 43210'}</Text>
            <Text style={styles.userCity}>📍 {displayCity}</Text>
          </View>
        </View>

        {/* Coin Balance Quick Card */}
        <TouchableOpacity
          style={styles.coinBannerCard}
          activeOpacity={0.85}
          onPress={onOpenWallet}
        >
          <View style={styles.coinBannerLeft}>
            <View style={styles.coinCircle}>
              <Ionicons name="cash" size={22} color="#D97706" />
            </View>
            <View style={{ marginLeft: 12 }}>
              <Text style={styles.coinBannerLabel}>My Shopping Coins</Text>
              <Text style={styles.coinBannerValue}>{coinBalance.toLocaleString('en-IN')} Coins</Text>
              <Text style={styles.coinBannerSub}>Worth ₹{coinBalance.toLocaleString('en-IN')} cash value</Text>
            </View>
          </View>

          <View style={styles.coinBannerRight}>
            <Text style={styles.viewWalletText}>View</Text>
            <Ionicons name="chevron-forward" size={16} color="#DB2777" />
          </View>
        </TouchableOpacity>

        {/* Section 1: Account Settings (temporarily hidden) */}
        {false && (
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Account Settings</Text>

          {[
            {
              icon: 'location-outline',
              label: 'Saved Delivery Addresses',
              sub: savedAddressSummary,
              onPress: () => {
                if (savedAddresses && savedAddresses.length > 0) {
                  const list = savedAddresses
                    .map((a, i) => `${i + 1}. ${[a.houseFlat, a.areaLandmark, a.city].filter(Boolean).join(', ')}`)
                    .join('\n');
                  Alert.alert('Saved Addresses', list);
                } else {
                  Alert.alert('Saved Addresses', `City: ${displayCity}\nNo saved delivery addresses yet.`);
                }
              },
            },
            {
              icon: 'card-outline',
              label: 'Payment Methods & UPI',
              sub: 'GPay, PhonePe, Saved Cards',
              onPress: () => Alert.alert('Payment Methods', 'UPI IDs linked: manish@okaxis, 9876543210@ybl'),
            },
            {
              icon: 'notifications-outline',
              label: 'Notification Preferences',
              sub: 'Order updates, cashback offers',
              onPress: () => Alert.alert('Notifications', 'All cashback and order notifications are enabled.'),
            },
          ].map((item, idx) => (
            <TouchableOpacity
              key={idx}
              style={styles.menuRow}
              onPress={item.onPress}
              activeOpacity={0.7}
            >
              <View style={styles.menuIconContainer}>
                <Ionicons name={item.icon as any} size={20} color="#E11D48" />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.menuLabel}>{item.label}</Text>
                <Text style={styles.menuSub}>{item.sub}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#CBD5E1" />
            </TouchableOpacity>
          ))}
        </View>
        )}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Support & Policies</Text>

          {[
            {
              icon: 'headset-outline',
              label: 'Help Center & Chat Support',
              sub: 'Instant 24x7 resolution for offline store billing',
              onPress: () => Alert.alert('Help Support', 'Calling customer support at 1800-WOMUP-SHOP...'),
            },
            {
              icon: 'document-text-outline',
              label: 'Terms & Conditions',
              sub: 'Usage, orders & Shopping Coin rules',
              onPress: () => Linking.openURL(LEGAL_URLS.terms),
            },
            {
              icon: 'shield-checkmark-outline',
              label: 'Privacy Policy',
              sub: 'How we protect and handle your data',
              onPress: () => Linking.openURL(LEGAL_URLS.privacyPolicy),
            },
          ].map((item, idx) => (
            <TouchableOpacity
              key={idx}
              style={styles.menuRow}
              onPress={item.onPress}
              activeOpacity={0.7}
            >
              <View style={styles.menuIconContainer}>
                <Ionicons name={item.icon as any} size={20} color="#64748B" />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.menuLabel}>{item.label}</Text>
                <Text style={styles.menuSub}>{item.sub}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#CBD5E1" />
            </TouchableOpacity>
          ))}
        </View>

        {/* Logout Button */}
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <Ionicons name="log-out-outline" size={20} color="#DC2626" style={{ marginRight: 8 }} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>

        <Text style={styles.versionText}>WOMUP Local App • Version 2.4.0 (Build 52)</Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  scroll: {
    padding: 14,
    paddingBottom: 40,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginBottom: 14,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    borderColor: '#FCE7F3',
  },
  avatarPlaceholder: {
    backgroundColor: '#FDF2F8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userInfo: {
    flex: 1,
    marginLeft: 14,
  },
  userName: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
  },
  userIdBadge: {
    backgroundColor: '#EFF6FF',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  userIdText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
  },
  userPhone: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
  },
  userCity: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
    fontWeight: '500',
  },
  coinBannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: 14,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  coinBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  coinCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinBannerLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  coinBannerValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#DB2777',
  },
  coinBannerSub: {
    fontSize: 11,
    color: '#059669',
    fontWeight: '700',
    marginTop: 1,
  },
  coinBannerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewWalletText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#DB2777',
    marginRight: 2,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 12,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  menuIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  menuSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 8,
    marginBottom: 14,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#DC2626',
  },
  versionText: {
    textAlign: 'center',
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 8,
  },
});
