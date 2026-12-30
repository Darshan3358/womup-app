import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Image,
  Platform,
  ActivityIndicator,
  TextInput,
  Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Settings,
  LogOut,
  Sparkles,
  RefreshCw,
  Edit3,
  Check,
  X,
  Headphones,
  ChevronRight,
  Clock,
  AlertCircle,
} from 'lucide-react-native';
import { COLORS } from '../theme';
import { useVendor } from '../context/VendorAuthContext';
import { useOta } from '../context/OtaContext';
import { VendorApi, API_BASE } from '../services/api';
import { VendorSupportScreen } from './VendorSupportScreen';
import { FileUploadField } from '../components/FileUploadField';

interface StoreFormState {
  storeName: string;
  ownerName: string;
  businessType: string;
  categoryName: string;
  mobile: string;
  vendorAltMobile: string;
  email: string;
  address: string;
  businessLandmark: string;
  countryId: string;
  state: string;
  districtId: string;
  talukaId: string;
  city: string;
  pincode: string;
  latitude: string;
  longitude: string;
  aadharNumber: string;
  panNumber: string;
  gstNumber: string;
  tradeLicenseNumber: string;
  bankName: string;
  bankBranch: string;
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  upiId: string;
  openingTime: string;
  closingTime: string;
  shopPhotoImage: string;
  ownerPhotoImage: string;
}

const EDITABLE_FIELDS: { key: keyof StoreFormState; label: string; section: 'store' | 'location' | 'kyc' | 'bank'; keyboard?: any }[] = [
  { key: 'storeName', label: 'Store / Firm Name', section: 'store' },
  { key: 'ownerName', label: 'Owner Full Name', section: 'store' },
  { key: 'businessType', label: 'Business Type', section: 'store' },
  { key: 'categoryName', label: 'Business Category', section: 'store' },
  { key: 'mobile', label: 'Mobile Number', section: 'store', keyboard: 'phone-pad' },
  { key: 'vendorAltMobile', label: 'Alternate Mobile', section: 'store', keyboard: 'phone-pad' },
  { key: 'email', label: 'Email Address', section: 'store', keyboard: 'email-address' },
  { key: 'openingTime', label: 'Opening Time', section: 'store' },
  { key: 'closingTime', label: 'Closing Time', section: 'store' },
  { key: 'address', label: 'Full Address', section: 'location' },
  { key: 'businessLandmark', label: 'Landmark', section: 'location' },
  { key: 'countryId', label: 'Country', section: 'location' },
  { key: 'state', label: 'State', section: 'location' },
  { key: 'districtId', label: 'District', section: 'location' },
  { key: 'talukaId', label: 'Taluka', section: 'location' },
  { key: 'city', label: 'City', section: 'location' },
  { key: 'pincode', label: 'Pincode', section: 'location', keyboard: 'number-pad' },
  { key: 'latitude', label: 'Latitude', section: 'location', keyboard: 'numeric' },
  { key: 'longitude', label: 'Longitude', section: 'location', keyboard: 'numeric' },
  { key: 'aadharNumber', label: 'Aadhaar Number', section: 'kyc', keyboard: 'number-pad' },
  { key: 'panNumber', label: 'PAN Number', section: 'kyc' },
  { key: 'gstNumber', label: 'GST Number', section: 'kyc' },
  { key: 'tradeLicenseNumber', label: 'Trade License No.', section: 'kyc' },
  { key: 'bankName', label: 'Bank Name', section: 'bank' },
  { key: 'bankBranch', label: 'Branch Name', section: 'bank' },
  { key: 'accountHolderName', label: 'Account Holder Name', section: 'bank' },
  { key: 'accountNumber', label: 'Account Number', section: 'bank', keyboard: 'number-pad' },
  { key: 'ifscCode', label: 'IFSC Code', section: 'bank' },
  { key: 'upiId', label: 'Counter UPI ID', section: 'bank' },
];

export const SettingsScreen: React.FC = () => {
  const { vendor, logout } = useVendor();
  const insets = useSafeAreaInsets();
  const {
    isOtaSupported,
    isChecking,
    isDownloading,
    isUpdatePending,
    channel,
    runtimeVersion,
    checkAndDownloadUpdate,
    applyUpdate,
  } = useOta();

  const [audioNotification, setAudioNotification] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);

  const [loadingProfile, setLoadingProfile] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [profileEditEnabled, setProfileEditEnabled] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/settings/public`)
      .then((r) => r.json())
      .then((res) => {
        if (active && res?.data && typeof res.data.vendorProfileEditEnabled === 'boolean') {
          setProfileEditEnabled(res.data.vendorProfileEditEnabled);
          if (!res.data.vendorProfileEditEnabled) setIsEditing(false);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [savingUpdate, setSavingUpdate] = useState(false);
  const [pendingUpdate, setPendingUpdate] = useState<any>(null);

  const [form, setForm] = useState<StoreFormState>({
    storeName: vendor?.storeName || '',
    ownerName: vendor?.ownerName || '',
    businessType: '',
    categoryName: vendor?.categoryName || '',
    mobile: vendor?.vendorMobile || vendor?.ownerPhone || '',
    vendorAltMobile: vendor?.vendorAlternateMobile || '',
    email: vendor?.vendorEmail || '',
    address: vendor?.address || '',
    businessLandmark: '',
    countryId: 'IN',
    state: vendor?.stateId || '',
    districtId: '',
    talukaId: '',
    city: vendor?.city || '',
    pincode: vendor?.pincode || '',
    latitude: vendor?.latitude ? String(vendor.latitude) : '',
    longitude: vendor?.longitude ? String(vendor.longitude) : '',
    aadharNumber: '',
    panNumber: '',
    gstNumber: '',
    tradeLicenseNumber: '',
    bankName: '',
    bankBranch: '',
    accountHolderName: vendor?.ownerName || '',
    accountNumber: '',
    ifscCode: '',
    upiId: vendor?.upiId || '',
    openingTime: vendor?.openingTime || '08:00 AM',
    closingTime: vendor?.closingTime || '09:00 PM',
    shopPhotoImage: '',
    ownerPhotoImage: '',
  });

  const loadFullProfile = useCallback(async () => {
    const code = vendor?.vendorCode || vendor?.id;
    if (!code) return;
    setLoadingProfile(true);
    const d = await VendorApi.getVendorFullProfile(code);
    setLoadingProfile(false);
    if (d) {
      setPendingUpdate(d.pendingProfileUpdate || null);
      setForm({
        storeName: d.storeName || d.vendorFirmName || vendor?.storeName || '',
        ownerName: d.ownerName || d.vendorOwnerName || vendor?.ownerName || '',
        businessType: d.businessType || d.categoryName || '',
        categoryName: d.categoryName || vendor?.categoryName || '',
        mobile: d.mobile || d.vendorMobile || d.ownerPhone || vendor?.vendorMobile || vendor?.ownerPhone || '',
        vendorAltMobile: d.vendorAltMobile || d.vendorAlternateMobile || '',
        email: d.email || d.vendorEmail || vendor?.vendorEmail || '',
        address: d.address || d.businessAddress || vendor?.address || '',
        businessLandmark: d.landmark || d.businessLandmark || '',
        countryId: d.countryId || 'IN',
        state: d.state || vendor?.stateId || '',
        districtId: d.districtId || d.district || '',
        talukaId: d.talukaId || d.taluka || '',
        city: d.city || vendor?.city || '',
        pincode: d.pincode || d.businessPincode || vendor?.pincode || '',
        latitude:
          d.latitude !== undefined && d.latitude !== '' && d.latitude !== null
            ? String(d.latitude)
            : d.location?.coordinates?.[1]
              ? String(d.location.coordinates[1])
              : vendor?.latitude
                ? String(vendor.latitude)
                : '',
        longitude:
          d.longitude !== undefined && d.longitude !== '' && d.longitude !== null
            ? String(d.longitude)
            : d.location?.coordinates?.[0]
              ? String(d.location.coordinates[0])
              : vendor?.longitude
                ? String(vendor.longitude)
                : '',
        aadharNumber: d.aadharNumber || d.vendorAadharNo || '',
        panNumber: d.panNumber || '',
        gstNumber: d.gstNumber || d.vendorGstNo || '',
        tradeLicenseNumber: d.tradeLicenseNumber || '',
        bankName: d.bankName || d.bankAccount?.bankName || '',
        bankBranch: d.bankBranch || '',
        accountHolderName: d.accountHolderName || d.ownerName || d.vendorOwnerName || '',
        accountNumber: d.accountNumber || d.bankAccount?.accountNumber || '',
        ifscCode: d.ifscCode || d.bankAccount?.ifscCode || '',
        upiId: d.upiId || vendor?.upiId || '',
        openingTime: d.openingTime || vendor?.openingTime || '08:00 AM',
        closingTime: d.closingTime || vendor?.closingTime || '09:00 PM',
        shopPhotoImage: d.shopPhotoImage || d.imageUrl || '',
        ownerPhotoImage: d.ownerPhotoImage || '',
      });
    }
  }, [vendor]);

  useEffect(() => {
    loadFullProfile();
  }, [loadFullProfile]);

  const handleSaveForApproval = async () => {
    const code = vendor?.vendorCode || vendor?.id;
    if (!code) return;
    setSavingUpdate(true);
    const res = await VendorApi.requestProfileUpdate(code, form);
    setSavingUpdate(false);

    if (res.success) {
      if (res.noChanges) {
        Alert.alert('No Changes', res.message || 'No fields were modified.');
        setIsEditing(false);
        return;
      }
      setPendingUpdate(res.pendingProfileUpdate || null);
      setIsEditing(false);
      Alert.alert(
        'Sent for Admin Approval ✓',
        res.message || 'Your store update request has been sent to Admin for approval.',
      );
    } else {
      Alert.alert('Update Failed', res.message || 'Could not submit update request.');
    }
  };

  const handleCheckUpdate = async () => {
    const status = await checkAndDownloadUpdate({ manual: true });
    if (status === 'updated') {
      Alert.alert(
        'Update Ready',
        'A new update has been downloaded. Tap Restart to apply it now.',
        [
          { text: 'Later', style: 'cancel' },
          { text: 'Restart', onPress: applyUpdate },
        ],
      );
    } else if (status === 'up-to-date') {
      Alert.alert('Up to Date', 'You are running the latest version of WOMART Vendor.');
    } else if (status === 'unsupported') {
      Alert.alert('Unavailable', 'OTA updates are only supported on installed native builds.');
    } else {
      Alert.alert('Update Check Failed', 'Could not check for updates right now. Please try again.');
    }
  };

  const performLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
    } catch (e) {
      console.error('Logout error:', e);
      if (Platform.OS === 'web') {
        window.alert('Failed to log out. Please try again.');
      } else {
        Alert.alert('Error', 'Failed to log out. Please try again.');
      }
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleLogout = () => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm) {
        if (window.confirm('Log out of merchant terminal? You will need your Vendor ID and password to log back in.')) {
          performLogout();
        }
      } else {
        performLogout();
      }
    } else {
      Alert.alert(
        'Log Out?',
        'Are you sure you want to log out of this store terminal? You will need your Vendor ID and password to log back in.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Log Out', style: 'destructive', onPress: performLogout },
        ],
      );
    }
  };

  const renderSectionFields = (section: 'store' | 'location' | 'kyc' | 'bank', title: string) => {
    const fields = EDITABLE_FIELDS.filter((f) => f.section === section);
    return (
      <View style={styles.card}>
        <Text style={styles.cardHeader}>{title}</Text>
        {fields.map((f) => (
          <View key={f.key} style={isEditing ? styles.editGroup : styles.rowItem}>
            <Text style={styles.itemLabel}>{f.label}</Text>
            {isEditing ? (
              <TextInput
                style={styles.editInput}
                value={form[f.key]}
                onChangeText={(val) => setForm((prev) => ({ ...prev, [f.key]: val }))}
                keyboardType={f.keyboard || 'default'}
                placeholder={`Enter ${f.label}`}
                placeholderTextColor="#94A3B8"
              />
            ) : (
              <Text style={[styles.itemVal, { maxWidth: '56%', textAlign: 'right' }]} numberOfLines={2}>
                {form[f.key] || '—'}
              </Text>
            )}
          </View>
        ))}
      </View>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingBottom: 120 + insets.bottom }]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Settings size={22} color={COLORS.rose} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Merchant Settings</Text>
          <Text style={styles.subtitle}>Store registration details, support &amp; updates</Text>
        </View>
        {loadingProfile && <ActivityIndicator size="small" color={COLORS.rose} />}
      </View>

      {/* Help & Support Entry */}
      <TouchableOpacity
        style={styles.supportCard}
        onPress={() => setShowSupportModal(true)}
        activeOpacity={0.85}
      >
        <View style={styles.supportIconWrap}>
          <Headphones size={20} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.supportTitle}>Help &amp; Support</Text>
          <Text style={styles.supportSub}>Submit a query to WOMART Admin or track tickets</Text>
        </View>
        <ChevronRight size={20} color={COLORS.navy} />
      </TouchableOpacity>

      {/* Admin Coin % Controlled Card */}
      <View style={styles.adminCoinBox}>
        <View style={styles.coinTop}>
          <Sparkles size={20} color="#D97706" />
          <Text style={styles.coinTitle}>Shopping Coin Rate (Admin Controlled)</Text>
        </View>
        <Text style={styles.coinBigText}>{vendor?.shoppingCoinPercent || 10}% Cashback</Text>
        <Text style={styles.coinSub}>
          Configured by WormUp Admin panel. To adjust this rate, submit a request via Help &amp; Support.
        </Text>
      </View>

      {/* Pending / Rejected Profile Update Banner */}
      {pendingUpdate?.status === 'PENDING' && (
        <View style={styles.pendingBanner}>
          <Clock size={18} color="#B45309" />
          <View style={{ flex: 1 }}>
            <Text style={styles.pendingTitle}>Update Pending Admin Approval</Text>
            <Text style={styles.pendingSub}>{pendingUpdate.summaryMessage}</Text>
          </View>
        </View>
      )}
      {pendingUpdate?.status === 'REJECTED' && (
        <View style={[styles.pendingBanner, { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' }]}>
          <AlertCircle size={18} color="#DC2626" />
          <View style={{ flex: 1 }}>
            <Text style={[styles.pendingTitle, { color: '#991B1B' }]}>Previous Update Rejected</Text>
            <Text style={[styles.pendingSub, { color: '#B91C1C' }]}>
              {pendingUpdate.summaryMessage} — {pendingUpdate.rejectionReason || 'Please review and resubmit.'}
            </Text>
          </View>
        </View>
      )}

      {/* Edit Controls Header */}
      <View style={styles.editBar}>
        <View>
          <Text style={styles.editBarTitle}>Store Registration Details</Text>
          <Text style={styles.editBarSub}>Vendor Code: {vendor?.vendorCode || '—'}</Text>
        </View>
        {!isEditing ? (
          profileEditEnabled ? (
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => setIsEditing(true)}
              activeOpacity={0.8}
            >
              <Edit3 size={14} color="#FFFFFF" />
              <Text style={styles.editBtnText}>Edit Details</Text>
            </TouchableOpacity>
          ) : null
        ) : (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              style={styles.cancelEditBtn}
              onPress={() => {
                setIsEditing(false);
                loadFullProfile();
              }}
            >
              <X size={14} color={COLORS.navy} />
              <Text style={styles.cancelEditText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.saveEditBtn}
              onPress={handleSaveForApproval}
              disabled={savingUpdate}
            >
              {savingUpdate ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Check size={14} color="#FFFFFF" />
                  <Text style={styles.editBtnText}>Save</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>

      {renderSectionFields('store', 'BASIC & CONTACT INFORMATION')}
      {renderSectionFields('location', 'LOCATION & ADDRESS')}
      {renderSectionFields('kyc', 'KYC & TAX NUMBERS')}
      {renderSectionFields('bank', 'BANK ACCOUNT & PAYOUTS')}

      {isEditing && (
        <TouchableOpacity
          style={styles.submitApprovalBtn}
          onPress={handleSaveForApproval}
          disabled={savingUpdate}
          activeOpacity={0.85}
        >
          {savingUpdate ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.submitApprovalText}>Save &amp; Send Changes for Admin Approval</Text>
          )}
        </TouchableOpacity>
      )}

      {/* Preferences */}
      <View style={styles.card}>
        <Text style={styles.cardHeader}>TERMINAL PREFERENCES</Text>

        <View style={styles.rowItem}>
          <View style={{ flex: 1 }}>
            <Text style={styles.itemLabel}>Counter Sound Chime</Text>
            <Text style={styles.prefSub}>Audible voice alert on customer payment</Text>
          </View>
          <Switch
            value={audioNotification}
            onValueChange={setAudioNotification}
            thumbColor={audioNotification ? COLORS.rose : '#CBD5E1'}
            trackColor={{ true: '#FECDD3', false: '#E2E8F0' }}
          />
        </View>
      </View>

      {/* Store & Owner Photos (Cloudinary) */}
      <View style={styles.card}>
        <Text style={styles.cardHeader}>STORE & OWNER PHOTOS</Text>
        {isEditing ? (
          <View style={{ gap: 12 }}>
            <FileUploadField
              label="Shop Front Photo"
              value={form.shopPhotoImage}
              onUploadComplete={(url) => setForm((prev) => ({ ...prev, shopPhotoImage: url }))}
              folder="wormup/vendors"
            />
            <FileUploadField
              label="Owner Photo"
              value={form.ownerPhotoImage}
              onUploadComplete={(url) => setForm((prev) => ({ ...prev, ownerPhotoImage: url }))}
              folder="wormup/vendors"
            />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
            <View style={{ flex: 1, minWidth: 140 }}>
              <Text style={[styles.itemLabel, { marginBottom: 6 }]}>Shop Front Photo</Text>
              {form.shopPhotoImage ? (
                <Image
                  source={{ uri: form.shopPhotoImage }}
                  style={{ width: '100%', height: 120, borderRadius: 12, backgroundColor: '#F1F5F9' }}
                  resizeMode="cover"
                />
              ) : (
                <View style={{ height: 120, borderRadius: 12, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E2E8F0' }}>
                  <Text style={{ fontSize: 12, color: '#94A3B8', fontWeight: '600' }}>No Shop Photo</Text>
                </View>
              )}
            </View>
            <View style={{ flex: 1, minWidth: 140 }}>
              <Text style={[styles.itemLabel, { marginBottom: 6 }]}>Owner Photo</Text>
              {form.ownerPhotoImage ? (
                <Image
                  source={{ uri: form.ownerPhotoImage }}
                  style={{ width: '100%', height: 120, borderRadius: 12, backgroundColor: '#F1F5F9' }}
                  resizeMode="cover"
                />
              ) : (
                <View style={{ height: 120, borderRadius: 12, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E2E8F0' }}>
                  <Text style={{ fontSize: 12, color: '#94A3B8', fontWeight: '600' }}>No Owner Photo</Text>
                </View>
              )}
            </View>
          </View>
        )}
      </View>

      {/* App Updates (OTA) */}
      <View style={styles.card}>
        <Text style={styles.cardHeader}>APP UPDATES</Text>

        <View style={styles.rowItem}>
          <Text style={styles.itemLabel}>Channel / Runtime</Text>
          <Text style={styles.itemVal}>
            {channel} • v{runtimeVersion}
          </Text>
        </View>

        {isUpdatePending ? (
          <TouchableOpacity
            style={styles.updateRestartBtn}
            onPress={applyUpdate}
            activeOpacity={0.85}
          >
            <RefreshCw size={16} color="#FFFFFF" />
            <Text style={styles.updateRestartText}>Restart to Apply Update</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.updateCheckBtn, (isChecking || isDownloading || !isOtaSupported) && { opacity: 0.7 }]}
            onPress={handleCheckUpdate}
            disabled={isChecking || isDownloading}
            activeOpacity={0.85}
          >
            {isChecking || isDownloading ? (
              <ActivityIndicator size="small" color={COLORS.navy} />
            ) : (
              <RefreshCw size={16} color={COLORS.navy} />
            )}
            <Text style={styles.updateCheckText}>
              {isDownloading ? 'Downloading Update...' : isChecking ? 'Checking...' : 'Check for Updates'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Logout */}
      <TouchableOpacity
        style={[styles.logoutBtn, isLoggingOut && { opacity: 0.6 }]}
        onPress={handleLogout}
        disabled={isLoggingOut}
        activeOpacity={0.8}
      >
        {isLoggingOut ? (
          <ActivityIndicator color="#EF4444" size="small" />
        ) : (
          <>
            <LogOut size={18} color="#EF4444" />
            <Text style={styles.logoutBtnText}>Log Out of Store Terminal</Text>
          </>
        )}
      </TouchableOpacity>

      {/* Help & Support Modal */}
      <Modal
        visible={showSupportModal}
        animationType="slide"
        onRequestClose={() => setShowSupportModal(false)}
      >
        <VendorSupportScreen onClose={() => setShowSupportModal(false)} />
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 16,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  supportCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  supportIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  supportTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.navy,
  },
  supportSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  adminCoinBox: {
    backgroundColor: '#FEF3C7',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 6,
  },
  coinTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  coinTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400E',
  },
  coinBigText: {
    fontSize: 26,
    fontWeight: '900',
    color: '#B45309',
  },
  coinSub: {
    fontSize: 11,
    color: '#78350F',
    lineHeight: 16,
  },
  pendingBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  pendingTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#92400E',
  },
  pendingSub: {
    fontSize: 12,
    color: '#B45309',
    marginTop: 2,
  },
  editBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  editBarTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.navy,
  },
  editBarSub: {
    fontSize: 11.5,
    color: '#64748B',
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.navy,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  saveEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#10B981',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  cancelEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  cancelEditText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy,
  },
  editBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  cardHeader: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.8,
  },
  rowItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  editGroup: {
    gap: 5,
  },
  editInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13.5,
    color: COLORS.navy,
    fontWeight: '600',
  },
  itemLabel: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '600',
  },
  itemVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  prefSub: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  submitApprovalBtn: {
    backgroundColor: '#FF3B98',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitApprovalText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    gap: 8,
    marginTop: 6,
  },
  logoutBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#EF4444',
  },
  updateCheckBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    gap: 8,
  },
  updateCheckText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy,
  },
  updateRestartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.hotPink,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  updateRestartText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
