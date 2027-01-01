import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { X, Check, Upload, Link2, ArrowLeft, ArrowRight, ChevronDown, Search } from 'lucide-react-native';
import { ApiService, API_BASE_URL, NEST_API_BASE_URL } from '../../services/api';
import { VendorAdminItem } from '../../types/admin';

interface CreateVendorModalProps {
  visible: boolean;
  onClose: () => void;
  onCreated: (createdVendor?: any) => void;
  editingVendor?: VendorAdminItem | null;
  prefillRequest?: {
    id?: string;
    name?: string;
    mobile?: string;
    email?: string;
    city?: string;
    pincode?: string;
    categoryId?: string;
    categoryName?: string;
  } | null;
}

type DocFieldKey =
  | 'vendorAadharFrontImage'
  | 'vendorAadharBackImage'
  | 'gstCertificateImage'
  | 'panCardImage'
  | 'tradeLicenseImage'
  | 'cancelledChequeImage'
  | 'businessCardImage'
  | 'shopPhotoImage'
  | 'ownerPhotoImage';

const BUSINESS_TYPES = [
  'Kirana / Grocery',
  'Vegetables & Fruits',
  'Dairy & Bakery',
  'Medical / Pharmacy',
  'Restaurant / Cafe',
  'Clothing & Footwear',
  'Electronics & Mobile',
  'Salon & Home Care',
  'Other',
];

export const CreateVendorModal: React.FC<CreateVendorModalProps> = ({
  visible,
  onClose,
  onCreated,
  editingVendor,
  prefillRequest,
}) => {
  const isEditing = Boolean(editingVendor);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadingKey, setUploadingKey] = useState<DocFieldKey | null>(null);
  const [linkMode, setLinkMode] = useState<Record<string, boolean>>({});
  const [businessCategories, setBusinessCategories] = useState<{ id: string; name: string }[]>([]);

  // Step 1: Basic Information
  const [storeName, setStoreName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [businessCategoryId, setBusinessCategoryId] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [alternateMobile, setAlternateMobile] = useState('');
  const [vendorEmail, setVendorEmail] = useState('');
  const [customerDiscountPercent, setCustomerDiscountPercent] = useState('10');
  const [companyDiscountPercent, setCompanyDiscountPercent] = useState('2');
  const [vendorCode, setVendorCode] = useState('');

  // Step 2: Basic Location
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [country, setCountry] = useState('India');
  const [stateName, setStateName] = useState('Gujarat');
  const [city, setCity] = useState('AHMEDABAD');
  const [geoTree, setGeoTree] = useState<Record<string, Record<string, string[]>>>({});
  const [geoPicker, setGeoPicker] = useState<'country' | 'state' | 'city' | null>(null);
  const [geoSearch, setGeoSearch] = useState('');
  const [area, setArea] = useState('');
  const [pincode, setPincode] = useState('');
  const [latitude, setLatitude] = useState('23.0225');
  const [longitude, setLongitude] = useState('72.5714');
  const [openingTime, setOpeningTime] = useState('8:00 AM');
  const [closingTime, setClosingTime] = useState('9:00 PM');

  // Step 3: KYC Documents
  const [aadharNumber, setAadharNumber] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [tradeLicenseNumber, setTradeLicenseNumber] = useState('');
  const [docs, setDocs] = useState<Record<DocFieldKey, string>>({
    vendorAadharFrontImage: '',
    vendorAadharBackImage: '',
    gstCertificateImage: '',
    panCardImage: '',
    tradeLicenseImage: '',
    cancelledChequeImage: '',
    businessCardImage: '',
    shopPhotoImage: '',
    ownerPhotoImage: '',
  });

  // Step 4: Bank Details & Password
  const [bankName, setBankName] = useState('');
  const [bankBranch, setBankBranch] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [upiId, setUpiId] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (!visible) return;
    setStep(1);
    setErrorMsg(null);
    fetch(`${NEST_API_BASE_URL}/location/master-cities?mode=tree`)
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && res?.tree) setGeoTree(res.tree);
      })
      .catch(() => {});
    if (editingVendor) {
      const v: any = editingVendor;
      setVendorCode(v.vendorCode || '');
      setStoreName(v.storeName || v.vendorFirmName || '');
      setOwnerName(v.ownerName || v.vendorOwnerName || '');
      setBusinessType(v.businessType || '');
      setBusinessCategoryId(v.businessCategoryId || v.categoryId || '');
      setCategoryName(v.categoryName || '');
      setOwnerPhone((v.ownerPhone || v.vendorMobile || '').replace(/^\+91\s*/, ''));
      setAlternateMobile((v.vendorAlternateMobile || v.vendorAltMobile || '').replace(/^\+91\s*/, ''));
      setVendorEmail(v.vendorEmail || v.email || '');
      setCustomerDiscountPercent(String(v.shoppingCoinPercent ?? v.vendorCustomerPersantage ?? 10));
      setCompanyDiscountPercent(String(v.platformCommissionPercent ?? v.vendorPersantage ?? 2));
      setAddress(v.address || v.businessAddress || '');
      setLandmark(v.landmark || v.businessLandmark || '');
      setCountry(v.countryId || 'India');
      setStateName(v.state || v.stateId || 'Gujarat');
      setCity(v.city || 'Ahmedabad');
      setArea(v.taluka || v.talukaId || '');
      setPincode(v.pincode || v.businessPincode || '');
      setLatitude(String(v.latitude ?? v.vendorLat ?? v.coordinates?.coordinates?.[1] ?? '23.0225'));
      setLongitude(String(v.longitude ?? v.vendorLong ?? v.coordinates?.coordinates?.[0] ?? '72.5714'));
      setOpeningTime(v.openingTime || '8:00 AM');
      setClosingTime(v.closingTime || '9:00 PM');
      setAadharNumber(v.aadharNumber || v.vendorAadharNo || '');
      setGstNumber(v.gstNumber || v.vendorGstNo || '');
      setPanNumber(v.panNumber || '');
      setTradeLicenseNumber(v.tradeLicenseNumber || '');
      setDocs({
        vendorAadharFrontImage: v.vendorAadharFrontImage || '',
        vendorAadharBackImage: v.vendorAadharBackImage || '',
        gstCertificateImage: v.gstCertificateImage || '',
        panCardImage: v.panCardImage || '',
        tradeLicenseImage: v.tradeLicenseImage || '',
        cancelledChequeImage: v.cancelledChequeImage || '',
        businessCardImage: v.businessCardImage || '',
        shopPhotoImage: v.shopPhotoImage || v.imageUrl || '',
        ownerPhotoImage: v.ownerPhotoImage || '',
      });
      setBankName(v.bankName || v.bankAccount?.bankName || '');
      setBankBranch(v.bankBranch || '');
      setAccountHolderName(v.accountHolderName || v.ownerName || '');
      setAccountNumber(v.accountNumber || v.bankAccount?.accountNumber || '');
      setIfscCode(v.ifscCode || v.bankAccount?.ifscCode || '');
      setUpiId(v.upiId || '');
      setPassword('');
    } else {
      setVendorCode(`VND${Math.floor(100 + Math.random() * 900)}`);
      setStoreName('');
      setOwnerName(prefillRequest?.name || '');
      setBusinessType('');
      setOwnerPhone(prefillRequest?.mobile || '');
      setAlternateMobile('');
      setVendorEmail(prefillRequest?.email || '');
      setCustomerDiscountPercent('10');
      setCompanyDiscountPercent('2');
      setAddress('');
      setLandmark('');
      setCountry('India');
      setStateName('Gujarat');
      setCity(prefillRequest?.city || 'Ahmedabad');
      setArea('');
      setPincode(prefillRequest?.pincode || '');
      setLatitude('23.0225');
      setLongitude('72.5714');
      setOpeningTime('8:00 AM');
      setClosingTime('9:00 PM');
      setAadharNumber('');
      setGstNumber('');
      setPanNumber('');
      setTradeLicenseNumber('');
      setDocs({
        vendorAadharFrontImage: '',
        vendorAadharBackImage: '',
        gstCertificateImage: '',
        panCardImage: '',
        tradeLicenseImage: '',
        cancelledChequeImage: '',
        businessCardImage: '',
        shopPhotoImage: '',
        ownerPhotoImage: '',
      });
      setBankName('');
      setBankBranch('');
      setAccountHolderName('');
      setAccountNumber('');
      setIfscCode('');
      setUpiId('');
      setPassword('');
    }
    ApiService.getBusinessCategories()
      .then((res: any) => {
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res?.categories) ? res.categories : [];
        const mapped = list
          .filter((c: any) => c && c.isActive !== false)
          .map((c: any) => ({ id: c.id || c._id, name: c.name }));
        setBusinessCategories(mapped);
        if (mapped.length > 0 && !categoryName) {
          setBusinessCategoryId(mapped[0].id);
          setCategoryName(mapped[0].name);
        }
      })
      .catch(() => {});
    if (prefillRequest?.categoryName) {
      setCategoryName(prefillRequest.categoryName);
      if (prefillRequest.categoryId) setBusinessCategoryId(prefillRequest.categoryId);
    }
  }, [visible, editingVendor, prefillRequest]);

  const uploadImageForKey = async (key: DocFieldKey) => {
    try {
      setUploadingKey(key);
      if (Platform.OS === 'web') {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/png,image/jpeg,image/webp';
        input.onchange = async (e: any) => {
          const file = e.target.files?.[0];
          if (!file) {
            setUploadingKey(null);
            return;
          }
          const fd = new FormData();
          fd.append('file', file);
          try {
            const res = await fetch(`${API_BASE_URL}/api/v1/media/upload?folder=wormup/vendors`, {
              method: 'POST',
              body: fd,
            });
            const data = await res.json();
            const url = data?.data?.secureUrl || data?.data?.url || data?.url;
            if (url) {
              setDocs((prev) => ({ ...prev, [key]: url }));
            } else {
              setErrorMsg(data?.message || 'Upload failed');
            }
          } catch (err: any) {
            setErrorMsg(err?.message || 'Upload failed');
          } finally {
            setUploadingKey(null);
          }
        };
        input.click();
        return;
      }

      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setErrorMsg('Media library permission is required to upload images.');
        setUploadingKey(null);
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
      });
      if (picked.canceled || !picked.assets?.[0]) {
        setUploadingKey(null);
        return;
      }
      const asset = picked.assets[0];
      const fd = new FormData();
      fd.append('file', {
        uri: asset.uri,
        name: asset.fileName || `${key}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      } as any);
      const res = await fetch(`${API_BASE_URL}/api/v1/media/upload?folder=wormup/vendors`, {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      const url = data?.data?.secureUrl || data?.data?.url || data?.url;
      if (url) {
        setDocs((prev) => ({ ...prev, [key]: url }));
      } else {
        setErrorMsg(data?.message || 'Upload failed');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Upload failed');
    } finally {
      if (Platform.OS !== 'web') setUploadingKey(null);
    }
  };

  const validateStep = (s: number): string | null => {
    if (s === 1) {
      if (!storeName.trim()) return 'Store/Firm Name is required.';
      if (!ownerName.trim()) return 'Owner Full Name is required.';
      if (!categoryName.trim()) return 'Business Category is required.';
      if (!/^\d{10}$/.test(ownerPhone.replace(/\D/g, '').slice(-10))) return 'Valid 10-digit Mobile Number is required.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vendorEmail.trim())) return 'Valid Email Address is required.';
      if (!customerDiscountPercent.trim() || isNaN(Number(customerDiscountPercent))) return 'Customer Discount (%) is required.';
      if (!companyDiscountPercent.trim() || isNaN(Number(companyDiscountPercent))) return 'Company Discount (%) is required.';
    }
    if (s === 2) {
      if (!address.trim()) return 'Business Address is required.';
      if (!country.trim()) return 'Country is required.';
      if (!stateName.trim()) return 'State is required.';
      if (!city.trim()) return 'City is required.';
      if (!/^\d{6}$/.test(pincode.trim())) return 'Valid 6-digit Pincode is required.';
      if (!latitude.trim() || isNaN(Number(latitude))) return 'Valid Latitude is required.';
      if (!longitude.trim() || isNaN(Number(longitude))) return 'Valid Longitude is required.';
      if (!openingTime.trim()) return 'Opening Time is required.';
      if (!closingTime.trim()) return 'Closing Time is required.';
    }
    if (s === 3 && !isEditing) {
      if (!/^\d{12}$/.test(aadharNumber.replace(/\D/g, ''))) return 'Valid 12-digit Aadhaar Card Number is required.';
      if (!docs.vendorAadharFrontImage.trim()) return 'Aadhaar Card Front Image is required.';
      if (!docs.vendorAadharBackImage.trim()) return 'Aadhaar Card Back Image is required.';
      if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i.test(panNumber.trim())) return 'Valid 10-character PAN Card Number is required.';
      if (!docs.panCardImage.trim()) return 'PAN Card Image is required.';
    }
    if (s === 4) {
      if (password.trim().length > 0 && password.trim().length < 6) {
        return 'Account Password must be at least 6 characters.';
      }
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(step);
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg(null);
    setStep((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : prev));
  };

  const handleCreate = async () => {
    for (const s of [1, 2, 3, 4]) {
      const err = validateStep(s);
      if (err) {
        setStep(s as 1 | 2 | 3 | 4);
        setErrorMsg(err);
        return;
      }
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const cleanPhone = ownerPhone.replace(/\D/g, '').slice(-10);
      const payload: any = {
        vendorCode: vendorCode.trim().toUpperCase(),
        storeName: storeName.trim(),
        ownerName: ownerName.trim(),
        ownerPhone: `+91 ${cleanPhone}`,
        vendorAlternateMobile: alternateMobile.trim(),
        vendorEmail: vendorEmail.trim().toLowerCase(),
        businessType: businessType.trim(),
        businessCategoryId,
        categoryName: categoryName.trim(),
        shoppingCoinPercent: Number(customerDiscountPercent),
        customerDiscountPercent: Number(customerDiscountPercent),
        platformCommissionPercent: Number(companyDiscountPercent),
        companyDiscountPercent: Number(companyDiscountPercent),
        address: address.trim(),
        businessAddress: address.trim(),
        landmark: landmark.trim(),
        businessLandmark: landmark.trim(),
        countryId: country.trim(),
        state: stateName.trim(),
        city: city.trim(),
        taluka: area.trim(),
        pincode: pincode.trim(),
        businessPincode: pincode.trim(),
        latitude: Number(latitude),
        longitude: Number(longitude),
        openingTime: openingTime.trim(),
        closingTime: closingTime.trim(),
        aadharNumber: aadharNumber.replace(/\D/g, ''),
        vendorAadharNo: aadharNumber.replace(/\D/g, ''),
        gstNumber: gstNumber.trim().toUpperCase(),
        vendorGstNo: gstNumber.trim().toUpperCase(),
        panNumber: panNumber.trim().toUpperCase(),
        tradeLicenseNumber: tradeLicenseNumber.trim(),
        ...docs,
        imageUrl: docs.shopPhotoImage || 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=600&q=80',
        bankName: bankName.trim(),
        bankBranch: bankBranch.trim(),
        accountHolderName: accountHolderName.trim(),
        accountNumber: accountNumber.trim(),
        ifscCode: ifscCode.trim().toUpperCase(),
        upiId: upiId.trim(),
        ...(password.trim() ? { password: password.trim() } : isEditing ? {} : { password: '123456' }),
      };
      const editId = (editingVendor as any)?.id || (editingVendor as any)?._id;
      const res = isEditing && editId
        ? await ApiService.updateVendor(editId, payload)
        : await ApiService.createVendor(payload);

      if (!res?.success) {
        setErrorMsg(res?.error || res?.message || 'Failed to create vendor');
        return;
      }
      onCreated(res?.data);
      onClose();
    } catch (e: any) {
      setErrorMsg(e?.message || 'Failed to create vendor');
    } finally {
      setSubmitting(false);
    }
  };

  const renderDocInput = (key: DocFieldKey, label: string, required = false) => {
    const val = docs[key];
    const isLink = Boolean(linkMode[key]);
    return (
      <View key={key} style={styles.fieldBox}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <Text style={styles.label}>
            {label} {required ? <Text style={{ color: '#EF4444' }}>*</Text> : null}
          </Text>
          <TouchableOpacity
            onPress={() => setLinkMode((prev) => ({ ...prev, [key]: !prev[key] }))}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
          >
            {isLink ? <Upload size={12} color="#FF3B98" /> : <Link2 size={12} color="#FF3B98" />}
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#FF3B98' }}>
              {isLink ? 'Switch to Upload' : 'Paste Link'}
            </Text>
          </TouchableOpacity>
        </View>
        {isLink ? (
          <TextInput
            style={styles.input}
            value={val}
            onChangeText={(txt) => setDocs((prev) => ({ ...prev, [key]: txt }))}
            placeholder="https://res.cloudinary.com/..."
            placeholderTextColor="#94A3B8"
          />
        ) : (
          <TouchableOpacity
            onPress={() => uploadImageForKey(key)}
            style={styles.uploadBtn}
            disabled={uploadingKey === key}
          >
            {uploadingKey === key ? (
              <ActivityIndicator size="small" color="#FF3B98" />
            ) : (
              <Upload size={16} color="#FF3B98" />
            )}
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#071B52' }}>
              {val ? 'Change Image (Uploaded ✓)' : 'Upload Image to Cloudinary'}
            </Text>
          </TouchableOpacity>
        )}
        {val ? (
          <Image source={{ uri: val }} style={{ width: 64, height: 42, borderRadius: 6, marginTop: 6, backgroundColor: '#F1F5F9' }} />
        ) : null}
      </View>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>{isEditing ? "Edit Vendor Details" : "Create New Vendor"}</Text>
              <Text style={styles.subtitle}>Step {step} of 4 — Complete all mandatory (*) fields</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          <View style={styles.stepBar}>
            {[
              { n: 1, t: '1. Basic Info' },
              { n: 2, t: '2. Location' },
              { n: 3, t: '3. KYC Docs' },
              { n: 4, t: '4. Bank & Auth' },
            ].map((item) => (
              <TouchableOpacity
                key={item.n}
                onPress={() => setStep(item.n as 1 | 2 | 3 | 4)}
                style={[styles.stepPill, step === item.n && styles.stepPillActive]}
              >
                <Text style={[styles.stepPillText, step === item.n && styles.stepPillTextActive]}>
                  {item.t}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {errorMsg ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          <ScrollView style={styles.body} contentContainerStyle={{ gap: 12, paddingBottom: 20 }}>
            {step === 1 && (
              <>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Store/Firm Name *</Text>
                    <TextInput style={styles.input} value={storeName} onChangeText={setStoreName} placeholder="e.g. Shree Ram Kirana" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Owner Full Name *</Text>
                    <TextInput style={styles.input} value={ownerName} onChangeText={setOwnerName} placeholder="Full Name" />
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Vendor Code</Text>
                    <TextInput style={styles.input} value={vendorCode} onChangeText={setVendorCode} placeholder="VND101" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Business Type (Optional)</Text>
                    <TextInput
                      style={styles.input}
                      value={businessType}
                      onChangeText={setBusinessType}
                      placeholder="e.g. Kirana / Grocery"
                      placeholderTextColor="#94A3B8"
                    />
                  </View>
                </View>

                <View style={styles.fieldBox}>
                  <Text style={styles.label}>Business Category *</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {businessCategories.map((cat) => (
                      <TouchableOpacity
                        key={cat.id}
                        onPress={() => {
                          setBusinessCategoryId(cat.id);
                          setCategoryName(cat.name);
                        }}
                        style={[styles.chip, categoryName === cat.name && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, categoryName === cat.name && styles.chipTextActive]}>
                          {cat.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>

                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Mobile Number *</Text>
                    <TextInput style={styles.input} value={ownerPhone} onChangeText={setOwnerPhone} keyboardType="phone-pad" placeholder="10-digit mobile" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Alternate Mobile Number</Text>
                    <TextInput style={styles.input} value={alternateMobile} onChangeText={setAlternateMobile} keyboardType="phone-pad" placeholder="Optional" />
                  </View>
                </View>

                <View style={styles.fieldBox}>
                  <Text style={styles.label}>Email Address *</Text>
                  <TextInput style={styles.input} value={vendorEmail} onChangeText={setVendorEmail} keyboardType="email-address" placeholder="vendor@example.com" />
                </View>

                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Customer Discount (%) *</Text>
                    <TextInput style={styles.input} value={customerDiscountPercent} onChangeText={setCustomerDiscountPercent} keyboardType="decimal-pad" placeholder="10" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Company Discount (%) *</Text>
                    <TextInput style={styles.input} value={companyDiscountPercent} onChangeText={setCompanyDiscountPercent} keyboardType="decimal-pad" placeholder="2" />
                  </View>
                </View>
              </>
            )}

            {step === 2 && (
              <>
                <View style={styles.fieldBox}>
                  <Text style={styles.label}>Business Address *</Text>
                  <TextInput style={styles.input} value={address} onChangeText={setAddress} placeholder="Shop No, Building, Street" />
                </View>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Landmark</Text>
                    <TextInput style={styles.input} value={landmark} onChangeText={setLandmark} placeholder="Near Circle / Temple" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Country *</Text>
                    <TouchableOpacity
                      onPress={() => {
                        setGeoSearch('');
                        setGeoPicker('country');
                      }}
                      style={[styles.input, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
                    >
                      <Text style={{ fontSize: 13, color: country ? '#0F172A' : '#94A3B8' }}>
                        {country || 'Select Country'}
                      </Text>
                      <ChevronDown size={15} color="#64748B" />
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>State *</Text>
                    <TouchableOpacity
                      onPress={() => {
                        setGeoSearch('');
                        setGeoPicker('state');
                      }}
                      style={[styles.input, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
                    >
                      <Text style={{ fontSize: 13, color: stateName ? '#0F172A' : '#94A3B8' }} numberOfLines={1}>
                        {stateName || 'Select State'}
                      </Text>
                      <ChevronDown size={15} color="#64748B" />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>City *</Text>
                    <TouchableOpacity
                      onPress={() => {
                        setGeoSearch('');
                        setGeoPicker('city');
                      }}
                      style={[styles.input, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
                    >
                      <Text style={{ fontSize: 13, color: city ? '#0F172A' : '#94A3B8' }} numberOfLines={1}>
                        {city || 'Select City'}
                      </Text>
                      <ChevronDown size={15} color="#64748B" />
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Area</Text>
                    <TextInput style={styles.input} value={area} onChangeText={setArea} placeholder="Optional area" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Pincode *</Text>
                    <TextInput style={styles.input} value={pincode} onChangeText={setPincode} keyboardType="number-pad" placeholder="380015" />
                  </View>
                </View>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Latitude *</Text>
                    <TextInput style={styles.input} value={latitude} onChangeText={setLatitude} keyboardType="decimal-pad" placeholder="23.0225" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Longitude *</Text>
                    <TextInput style={styles.input} value={longitude} onChangeText={setLongitude} keyboardType="decimal-pad" placeholder="72.5714" />
                  </View>
                </View>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Opening Time *</Text>
                    <TextInput style={styles.input} value={openingTime} onChangeText={setOpeningTime} placeholder="8:00 AM" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Closing Time *</Text>
                    <TextInput style={styles.input} value={closingTime} onChangeText={setClosingTime} placeholder="9:00 PM" />
                  </View>
                </View>
              </>
            )}

            {step === 3 && (
              <>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Aadhaar Card Number *</Text>
                    <TextInput style={styles.input} value={aadharNumber} onChangeText={setAadharNumber} keyboardType="number-pad" placeholder="12 digits" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>PAN Card Number *</Text>
                    <TextInput style={styles.input} value={panNumber} onChangeText={setPanNumber} autoCapitalize="characters" placeholder="ABCDE1234F" />
                  </View>
                </View>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>GST Number</Text>
                    <TextInput style={styles.input} value={gstNumber} onChangeText={setGstNumber} autoCapitalize="characters" placeholder="Optional" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Trade Licence Number</Text>
                    <TextInput style={styles.input} value={tradeLicenseNumber} onChangeText={setTradeLicenseNumber} placeholder="Optional" />
                  </View>
                </View>
                {renderDocInput('vendorAadharFrontImage', 'Aadhaar Card Front Image', true)}
                {renderDocInput('vendorAadharBackImage', 'Aadhaar Card Back Image', true)}
                {renderDocInput('panCardImage', 'PAN Card Image', true)}
                {renderDocInput('gstCertificateImage', 'GST Certificate')}
                {renderDocInput('tradeLicenseImage', 'Trade Licence Image')}
                {renderDocInput('cancelledChequeImage', 'Cancelled Cheque')}
                {renderDocInput('businessCardImage', 'Business Card')}
                {renderDocInput('shopPhotoImage', 'Shop Front Photo')}
                {renderDocInput('ownerPhotoImage', 'Owner Photo')}
              </>
            )}

            {step === 4 && (
              <>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Bank Name</Text>
                    <TextInput style={styles.input} value={bankName} onChangeText={setBankName} placeholder="e.g. HDFC Bank" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Branch Name</Text>
                    <TextInput style={styles.input} value={bankBranch} onChangeText={setBankBranch} placeholder="Branch" />
                  </View>
                </View>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Account Holder Name</Text>
                    <TextInput style={styles.input} value={accountHolderName} onChangeText={setAccountHolderName} placeholder="Holder Name" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Account Number</Text>
                    <TextInput style={styles.input} value={accountNumber} onChangeText={setAccountNumber} keyboardType="number-pad" placeholder="Account Number" />
                  </View>
                </View>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>IFSC Code</Text>
                    <TextInput style={styles.input} value={ifscCode} onChangeText={setIfscCode} autoCapitalize="characters" placeholder="HDFC0001234" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>UPI ID</Text>
                    <TextInput style={styles.input} value={upiId} onChangeText={setUpiId} placeholder="store@upi" />
                  </View>
                </View>
                <View style={styles.fieldBox}>
                  <Text style={styles.label}>Create Account Password (default 123456 if blank)</Text>
                  <TextInput
                    style={styles.input}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    placeholder="Min 6 characters"
                  />
                </View>
              </>
            )}
          </ScrollView>

          <View style={styles.footer}>
            {step > 1 ? (
              <TouchableOpacity onPress={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)} style={styles.secondaryBtn}>
                <ArrowLeft size={16} color="#071B52" />
                <Text style={styles.secondaryBtnText}>Previous</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={onClose} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </TouchableOpacity>
            )}

            {step < 4 ? (
              <TouchableOpacity onPress={handleNext} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>Next Step</Text>
                <ArrowRight size={16} color="#FFFFFF" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={handleCreate} disabled={submitting} style={styles.primaryBtn}>
                {submitting ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Check size={16} color="#FFFFFF" />}
                <Text style={styles.primaryBtnText}>{submitting ? (isEditing ? 'Saving...' : 'Creating...') : (isEditing ? 'Save Changes' : 'Create Vendor')}</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      {/* Searchable Country / State / City Picker Modal */}
      <Modal visible={!!geoPicker} transparent animationType="fade" onRequestClose={() => setGeoPicker(null)}>
        <View style={styles.overlay}>
          <View style={[styles.card, { maxWidth: 420, maxHeight: '75%' }]}>
            <View style={styles.header}>
              <Text style={styles.title}>
                {geoPicker === 'country' ? 'Select Country' : geoPicker === 'state' ? 'Select State' : `Select City (${stateName || 'All'})`}
              </Text>
              <TouchableOpacity onPress={() => setGeoPicker(null)} style={{ padding: 6 }}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
              <View style={[styles.input, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
                <Search size={15} color="#64748B" />
                <TextInput
                  style={{ flex: 1, fontSize: 13, color: '#0F172A' }}
                  value={geoSearch}
                  onChangeText={setGeoSearch}
                  placeholder={`Search ${geoPicker}...`}
                  placeholderTextColor="#94A3B8"
                  autoFocus
                />
              </View>
            </View>
            <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ padding: 16, gap: 6 }}>
              {(() => {
                const tree = geoTree;
                const countryKey = tree[country] ? country : Object.keys(tree)[0] || 'India';
                let list: string[] = [];
                if (geoPicker === 'country') {
                  list = Object.keys(tree);
                } else if (geoPicker === 'state') {
                  list = Object.keys(tree[countryKey] || {});
                } else if (geoPicker === 'city') {
                  const stMap = tree[countryKey] || {};
                  const matchedState =
                    Object.keys(stMap).find((k) => k.toLowerCase() === (stateName || '').trim().toLowerCase()) || '';
                  list = matchedState ? stMap[matchedState] : Object.values(stMap).flat();
                }
                const q = geoSearch.trim().toLowerCase();
                const filtered = (q ? list.filter((x) => x.toLowerCase().includes(q)) : list).slice(0, 150);
                if (filtered.length === 0) {
                  return <Text style={{ color: '#64748B', fontSize: 13, textAlign: 'center', padding: 20 }}>No matching {geoPicker} found.</Text>;
                }
                return filtered.map((opt) => {
                  const isSel =
                    (geoPicker === 'country' && opt === country) ||
                    (geoPicker === 'state' && opt.toLowerCase() === stateName.toLowerCase()) ||
                    (geoPicker === 'city' && opt.toLowerCase() === city.toLowerCase());
                  return (
                    <TouchableOpacity
                      key={opt}
                      onPress={() => {
                        if (geoPicker === 'country') {
                          setCountry(opt);
                          const nextStates = Object.keys(tree[opt] || {});
                          if (nextStates.length > 0 && !nextStates.includes(stateName)) {
                            setStateName(nextStates[0]);
                            setCity((tree[opt][nextStates[0]] || [])[0] || '');
                          }
                        } else if (geoPicker === 'state') {
                          setStateName(opt);
                          const nextCities = (tree[countryKey]?.[opt] || []);
                          setCity(nextCities[0] || '');
                        } else {
                          setCity(opt);
                        }
                        setGeoPicker(null);
                      }}
                      style={{
                        paddingVertical: 10,
                        paddingHorizontal: 12,
                        borderRadius: 8,
                        backgroundColor: isSel ? '#FFF1F7' : '#F8FAFC',
                        borderWidth: 1,
                        borderColor: isSel ? '#FF3B98' : '#E2E8F0',
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: isSel ? '800' : '600', color: isSel ? '#FF3B98' : '#0F172A' }}>
                        {opt}
                      </Text>
                    </TouchableOpacity>
                  );
                });
              })()}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, width: '100%', maxWidth: 760, maxHeight: '90%', overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 18, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  title: { fontSize: 18, fontWeight: '800', color: '#071B52' },
  subtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  closeBtn: { padding: 6, borderRadius: 8, backgroundColor: '#F8FAFC' },
  stepBar: { flexDirection: 'row', gap: 8, paddingHorizontal: 18, paddingVertical: 10, backgroundColor: '#F8FAFC', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  stepPill: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  stepPillActive: { backgroundColor: '#FFF1F7', borderColor: '#FF3B98' },
  stepPillText: { fontSize: 12, fontWeight: '700', color: '#64748B' },
  stepPillTextActive: { color: '#FF3B98' },
  errorBox: { marginHorizontal: 18, marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' },
  errorText: { fontSize: 12, fontWeight: '700', color: '#DC2626' },
  body: { padding: 18 },
  row: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  half: { flex: 1, minWidth: 220 },
  fieldBox: { width: '100%' },
  label: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 },
  input: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, color: '#0F172A' },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' },
  chipActive: { backgroundColor: '#FFF1F7', borderColor: '#FF3B98' },
  chipText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  chipTextActive: { color: '#FF3B98' },
  uploadBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, borderWidth: 1, borderStyle: 'dashed', borderColor: '#FF3B98', backgroundColor: '#FFF1F7' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, borderTopWidth: 1, borderTopColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  secondaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: '#F1F5F9' },
  secondaryBtnText: { fontSize: 13, fontWeight: '700', color: '#071B52' },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10, backgroundColor: '#FF3B98' },
  primaryBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
});
