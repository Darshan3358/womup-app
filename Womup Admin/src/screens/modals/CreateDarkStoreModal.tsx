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

interface CreateDarkStoreModalProps {
  visible: boolean;
  onClose: () => void;
  onSaved: (createdStore?: any) => void;
  editingStore?: any | null;
  prefillRequest?: any | null;
}

type StoreDocKey =
  | 'ownerAadhaarFrontUrl'
  | 'ownerAadhaarBackUrl'
  | 'imageUrl'
  | 'gstCertificateImage'
  | 'panCardImage'
  | 'businessCardImage';

const DEFAULT_STORE_CATEGORIES = ['Grocery', 'Fresh', 'Micro-Hub', 'Supermarket', 'Express 9-Min'];
const WORKING_DAYS_OPTIONS = ['Mon-Sun', 'Mon-Sat', 'Mon-Fri'];

export const CreateDarkStoreModal: React.FC<CreateDarkStoreModalProps> = ({
  visible,
  onClose,
  onSaved,
  editingStore,
  prefillRequest,
}) => {
  const isEditing = Boolean(editingStore);
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadingKey, setUploadingKey] = useState<StoreDocKey | null>(null);
  const [linkMode, setLinkMode] = useState<Record<string, boolean>>({});
  const [storeCategories, setStoreCategories] = useState<string[]>(DEFAULT_STORE_CATEGORIES);
  const [geoTree, setGeoTree] = useState<Record<string, Record<string, string[]>>>({});
  const [geoPicker, setGeoPicker] = useState<'country' | 'state' | 'city' | 'area' | null>(null);
  const [geoSearch, setGeoSearch] = useState('');
  const [areas, setAreas] = useState<{ id: string; name: string; cityName?: string; pincodes?: string[]; centerLat?: number; centerLng?: number; maxStores?: number; currentStoreCount?: number }[]>([]);

  // Step 1: Basic Info
  const [businessName, setBusinessName] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [storeCategory, setStoreCategory] = useState('Grocery');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');

  // Step 2: Location Info
  const [country, setCountry] = useState('India');
  const [stateName, setStateName] = useState('Gujarat');
  const [city, setCity] = useState('Ahmedabad');
  const [areaId, setAreaId] = useState('');
  const [operatingArea, setOperatingArea] = useState('');
  const [address, setAddress] = useState('');
  const [pincode, setPincode] = useState('');
  const [latitude, setLatitude] = useState('23.0225');
  const [longitude, setLongitude] = useState('72.5714');

  // Step 3: Contact Info
  const [contactPersonName, setContactPersonName] = useState('');
  const [phone, setPhone] = useState('');
  const [altPhone, setAltPhone] = useState('');
  const [email, setEmail] = useState('');
  const [landline, setLandline] = useState('');

  // Step 4: Operating Info
  const [openingTime, setOpeningTime] = useState('07:00 AM');
  const [closingTime, setClosingTime] = useState('11:00 PM');
  const [workingDays, setWorkingDays] = useState('Mon-Sun');
  const [serviceRadiusKm, setServiceRadiusKm] = useState('5');
  const [estimatedDeliveryMinutes, setEstimatedDeliveryMinutes] = useState('9');

  // Step 5: KYC & Password
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [password, setPassword] = useState('');
  const [docs, setDocs] = useState<Record<StoreDocKey, string>>({
    ownerAadhaarFrontUrl: '',
    ownerAadhaarBackUrl: '',
    imageUrl: '',
    gstCertificateImage: '',
    panCardImage: '',
    businessCardImage: '',
  });

  useEffect(() => {
    if (!visible) return;
    setStep(1);
    setErrorMsg(null);
    Promise.all([
      fetch(`${NEST_API_BASE_URL}/location/master-cities?mode=tree`).then((r) => r.json()).catch(() => null),
      fetch(`${API_BASE_URL}/api/v1/location/cities`).then((r) => r.json()).catch(() => null),
    ])
      .then(([masterRes, citiesRes]) => {
        const built: Record<string, Record<string, string[]>> = {};
        const seen = new Set<string>();
        const addEntry = (ctryRaw: any, stRaw: any, nmRaw: any) => {
          const ctry = String(ctryRaw || 'India').trim() || 'India';
          const st = String(stRaw || 'Gujarat').trim() || 'Gujarat';
          const nm = String(nmRaw || '').trim();
          if (!nm) return;
          const k = `${ctry.toUpperCase()}|${st.toUpperCase()}|${nm.toUpperCase()}`;
          if (seen.has(k)) return;
          seen.add(k);
          if (!built[ctry]) built[ctry] = {};
          if (!built[ctry][st]) built[ctry][st] = [];
          built[ctry][st].push(nm);
        };

        // Merge configured cities first
        const cfgList = Array.isArray(citiesRes?.data) ? citiesRes.data : Array.isArray(citiesRes) ? citiesRes : [];
        for (const c of cfgList) {
          addEntry(c?.country, c?.state, c?.name || c?.cityName);
        }
        // Merge full MongoDB master_cities tree (11,147 cities across 36 states)
        if (masterRes?.success && masterRes?.tree) {
          for (const [ctry, stMap] of Object.entries(masterRes.tree as Record<string, Record<string, string[]>>)) {
            for (const [st, cityArr] of Object.entries(stMap || {})) {
              for (const nm of cityArr || []) {
                addEntry(ctry, st, nm);
              }
            }
          }
        }
        if (Object.keys(built).length > 0) setGeoTree(built);
      })
      .catch(() => {});
    fetch(`${API_BASE_URL}/api/v1/categories`)
      .then((r) => r.json())
      .then((res) => {
        const raw = Array.isArray(res?.data) ? res.data : Array.isArray(res?.categories) ? res.categories : Array.isArray(res) ? res : [];
        const names = raw.filter((c: any) => c && c.isActive !== false && c.name).map((c: any) => String(c.name));
        if (names.length > 0) setStoreCategories(names);
      })
      .catch(() => {});
    Promise.all([
      fetch(`${API_BASE_URL}/api/v1/location/areas`).then((r) => r.json()).catch(() => null),
      ApiService.getPincodes().catch(() => null),
    ])
      .then(([areasRes, pinsRes]) => {
        const areaList = Array.isArray(areasRes?.data) ? areasRes.data : Array.isArray(areasRes) ? areasRes : [];
        const pinList = Array.isArray((pinsRes as any)?.data) ? (pinsRes as any).data : Array.isArray(pinsRes) ? (pinsRes as any) : [];

        const merged: any[] = [];
        const seenArea = new Set<string>();

        for (const a of areaList) {
          const nm = String(a?.name || '').trim();
          if (!nm) continue;
          const cityNm = String(a?.cityName || a?.city || 'Ahmedabad').trim();
          seenArea.add(`${cityNm.toLowerCase()}|${nm.toLowerCase()}`);
          merged.push({
            id: a._id || a.id,
            name: nm,
            cityName: cityNm,
            pincodes: a.pincodes || [],
            centerLat: a.centerLat ?? a.latitude,
            centerLng: a.centerLng ?? a.longitude,
            maxStores: Number(a.maxStores ?? 1),
            currentStoreCount: Number(a.currentStoreCount ?? (Array.isArray(a.assignedStores) ? a.assignedStores.length : 0)),
          });
        }

        for (const p of pinList) {
          const nm = String(p?.areaName || p?.name || '').trim();
          if (!nm) continue;
          const cityNm = String(p?.cityName || p?.city || 'Ahmedabad').trim();
          const key = `${cityNm.toLowerCase()}|${nm.toLowerCase()}`;
          if (seenArea.has(key)) continue;
          seenArea.add(key);
          merged.push({
            id: p._id || p.id || `${nm}_${p.pincode || ''}`,
            name: nm,
            cityName: cityNm,
            pincodes: p.pincode ? [String(p.pincode)] : [],
            centerLat: p.centerLat ?? p.latitude,
            centerLng: p.centerLng ?? p.longitude,
            maxStores: 1,
            currentStoreCount: p.storeName || p.darkStoreName ? 1 : 0,
          });
        }

        setAreas(merged);
      })
      .catch(() => {});

    if (editingStore) {
      const s: any = editingStore;
      setBusinessName(s.businessName || '');
      setName(s.name || '');
      setCode(s.code || '');
      setStoreCategory(s.storeCategory || 'Grocery');
      setDescription(s.description || '');
      setStatus(s.isActive === false || s.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE');
      setCountry(s.country || 'India');
      setStateName(s.state || 'Gujarat');
      setCity(s.cityName || s.city || 'Ahmedabad');
      setAreaId(s.areaId ? String(s.areaId) : '');
      setOperatingArea(s.operatingArea || s.areaName || '');
      setAddress(s.address || '');
      setPincode(s.pincode || '');
      setLatitude(String(s.latitude ?? s.location?.coordinates?.[1] ?? '23.0225'));
      setLongitude(String(s.longitude ?? s.location?.coordinates?.[0] ?? '72.5714'));
      setContactPersonName(s.contactPersonName || s.ownerName || s.managerName || '');
      setPhone((s.phone || s.managerPhone || '').replace(/^\+91\s*/, ''));
      setAltPhone((s.altPhone || '').replace(/^\+91\s*/, ''));
      setEmail(s.email || '');
      setLandline(s.landline || '');
      setOpeningTime(s.openingTime || '07:00 AM');
      setClosingTime(s.closingTime || '11:00 PM');
      setWorkingDays(s.workingDays || 'Mon-Sun');
      setServiceRadiusKm(String(s.serviceRadiusKm ?? 5));
      setEstimatedDeliveryMinutes(String(s.estimatedDeliveryMinutes ?? 9));
      setAadhaarNumber(s.aadhaarNumber || '');
      setGstNumber(s.gstNumber || '');
      setPanNumber(s.panNumber || '');
      setPassword('');
      setDocs({
        ownerAadhaarFrontUrl: s.ownerAadhaarFrontUrl || '',
        ownerAadhaarBackUrl: s.ownerAadhaarBackUrl || '',
        imageUrl: s.imageUrl || (s.shopPhotosUrls?.[0] || ''),
        gstCertificateImage: s.gstCertificateImage || '',
        panCardImage: s.panCardImage || '',
        businessCardImage: s.businessCardImage || '',
      });
    } else {
      setBusinessName(prefillRequest?.name ? `${prefillRequest.name} Store` : '');
      setName(prefillRequest?.name ? `${prefillRequest.name} Hub` : '');
      setCode(`HUB-${Math.floor(100 + Math.random() * 900)}`);
      setStoreCategory(prefillRequest?.categoryName || 'Grocery');
      setDescription('');
      setStatus('ACTIVE');
      setCountry('India');
      setStateName('Gujarat');
      setCity(prefillRequest?.city || 'Ahmedabad');
      setAreaId('');
      setOperatingArea('');
      setAddress('');
      setPincode(prefillRequest?.pincode || '');
      setLatitude('23.0225');
      setLongitude('72.5714');
      setContactPersonName(prefillRequest?.name || '');
      setPhone((prefillRequest?.mobile || '').replace(/^\+91\s*/, ''));
      setAltPhone('');
      setEmail(prefillRequest?.email || '');
      setLandline('');
      setOpeningTime('07:00 AM');
      setClosingTime('11:00 PM');
      setWorkingDays('Mon-Sun');
      setServiceRadiusKm('5');
      setEstimatedDeliveryMinutes('9');
      setAadhaarNumber('');
      setGstNumber('');
      setPanNumber('');
      setPassword('');
      setDocs({
        ownerAadhaarFrontUrl: '',
        ownerAadhaarBackUrl: '',
        imageUrl: '',
        gstCertificateImage: '',
        panCardImage: '',
        businessCardImage: '',
      });
    }
  }, [visible, editingStore]);

  const uploadImage = async (key: StoreDocKey) => {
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
            const res = await fetch(`${API_BASE_URL}/api/v1/media/upload?folder=wormup/stores`, { method: 'POST', body: fd });
            const data = await res.json();
            const url = data?.data?.secureUrl || data?.data?.url || data?.url;
            if (url) setDocs((prev) => ({ ...prev, [key]: url }));
            else setErrorMsg(data?.message || 'Upload failed');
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
        setErrorMsg('Media library permission required.');
        setUploadingKey(null);
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.85 });
      if (picked.canceled || !picked.assets?.[0]) {
        setUploadingKey(null);
        return;
      }
      const asset = picked.assets[0];
      const fd = new FormData();
      fd.append('file', { uri: asset.uri, name: asset.fileName || `${key}.jpg`, type: asset.mimeType || 'image/jpeg' } as any);
      const res = await fetch(`${API_BASE_URL}/api/v1/media/upload?folder=wormup/stores`, { method: 'POST', body: fd });
      const data = await res.json();
      const url = data?.data?.secureUrl || data?.data?.url || data?.url;
      if (url) setDocs((prev) => ({ ...prev, [key]: url }));
      else setErrorMsg(data?.message || 'Upload failed');
    } catch (e: any) {
      setErrorMsg(e?.message || 'Upload failed');
    } finally {
      if (Platform.OS !== 'web') setUploadingKey(null);
    }
  };

  const validateStep = (s: number): string | null => {
    if (s === 1) {
      if (!name.trim()) return 'Dark Store Name is required.';
      if (!code.trim()) return 'Dark Store Code is required.';
    }
    if (s === 2) {
      if (!country.trim()) return 'Country is required.';
      if (!stateName.trim()) return 'State is required.';
      if (!city.trim()) return 'City is required.';
      if (!operatingArea.trim()) return 'Operating Area is required.';
      if (!address.trim()) return 'Full Address is required.';
      if (!/^\d{6}$/.test(pincode.trim())) return 'Valid 6-digit Pincode is required.';
      if (!latitude.trim() || isNaN(Number(latitude))) return 'Valid Latitude is required.';
      if (!longitude.trim() || isNaN(Number(longitude))) return 'Valid Longitude is required.';
    }
    if (s === 3) {
      if (!contactPersonName.trim()) return 'Store Contact Person Name is required.';
      if (!/^\d{10}$/.test(phone.replace(/\D/g, '').slice(-10))) return 'Valid 10-digit Store Mobile Number is required.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Valid Store Email Address is required.';
    }
    if (s === 4) {
      if (!openingTime.trim()) return 'Store Opening Time is required.';
      if (!closingTime.trim()) return 'Store Closing Time is required.';
      if (!workingDays.trim()) return 'Working Days is required.';
      if (!serviceRadiusKm.trim() || Number(serviceRadiusKm) <= 0) return 'Service Radius (KM) must be > 0.';
      if (!estimatedDeliveryMinutes.trim() || Number(estimatedDeliveryMinutes) <= 0) return 'Delivery Time (Mins) must be > 0.';
    }
    if (s === 5 && !isEditing) {
      if (!/^\d{12}$/.test(aadhaarNumber.replace(/\D/g, ''))) return 'Valid 12-digit Aadhaar Card Number is required.';
      if (!docs.ownerAadhaarFrontUrl.trim()) return 'Aadhaar Card Front Photo is required.';
      if (!docs.ownerAadhaarBackUrl.trim()) return 'Aadhaar Card Back Photo is required.';
      if (!docs.imageUrl.trim()) return 'Store Photo is required.';
      if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i.test(panNumber.trim())) return 'Valid 10-character PAN Card Number is required.';
      if (!docs.panCardImage.trim()) return 'PAN Card Photo is required.';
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
    setStep((prev) => (prev < 5 ? ((prev + 1) as 1 | 2 | 3 | 4 | 5) : prev));
  };

  const handleSave = async () => {
    for (const s of [1, 2, 3, 4, 5]) {
      const err = validateStep(s);
      if (err) {
        setStep(s as 1 | 2 | 3 | 4 | 5);
        setErrorMsg(err);
        return;
      }
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const cleanPhone = phone.replace(/\D/g, '').slice(-10);
      const payload: any = {
        businessName: businessName.trim(),
        name: name.trim(),
        code: code.trim().toUpperCase(),
        storeCategory,
        description: description.trim(),
        status,
        isActive: status === 'ACTIVE',
        country: country.trim(),
        state: stateName.trim(),
        city: city.trim(),
        cityName: city.trim(),
        areaId: areaId || undefined,
        areaName: operatingArea.trim(),
        operatingArea: operatingArea.trim(),
        address: address.trim(),
        pincode: pincode.trim(),
        latitude: Number(latitude),
        longitude: Number(longitude),
        contactPersonName: contactPersonName.trim(),
        ownerName: contactPersonName.trim(),
        managerName: contactPersonName.trim(),
        phone: `+91 ${cleanPhone}`,
        managerPhone: `+91 ${cleanPhone}`,
        altPhone: altPhone.trim(),
        email: email.trim().toLowerCase(),
        landline: landline.trim(),
        openingTime: openingTime.trim(),
        closingTime: closingTime.trim(),
        workingDays,
        serviceRadiusKm: Number(serviceRadiusKm),
        estimatedDeliveryMinutes: Number(estimatedDeliveryMinutes),
        aadhaarNumber: aadhaarNumber.replace(/\D/g, ''),
        gstNumber: gstNumber.trim().toUpperCase(),
        panNumber: panNumber.trim().toUpperCase(),
        ...docs,
        ...(password.trim() ? { password: password.trim(), loginPassword: password.trim() } : !isEditing ? { password: code.trim().toLowerCase() } : {}),
      };

      const editId = editingStore?.id || editingStore?._id;
      const res = isEditing && editId
        ? await ApiService.updateStore(editId, payload)
        : await ApiService.createStore(payload);

      if (!res?.success) {
        setErrorMsg(res?.error || (res as any)?.message || 'Failed saving dark store');
        return;
      }
      onSaved(res?.data || res);
      onClose();
    } catch (e: any) {
      setErrorMsg(e?.message || 'Failed saving dark store');
    } finally {
      setSubmitting(false);
    }
  };

  const renderDoc = (key: StoreDocKey, label: string, required = false) => {
    const val = docs[key];
    const isLink = Boolean(linkMode[key]);
    return (
      <View key={key} style={{ width: '100%' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <Text style={styles.label}>
            {label} {required ? <Text style={{ color: '#EF4444' }}>*</Text> : null}
          </Text>
          <TouchableOpacity onPress={() => setLinkMode((p) => ({ ...p, [key]: !p[key] }))} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            {isLink ? <Upload size={12} color="#FF3B98" /> : <Link2 size={12} color="#FF3B98" />}
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#FF3B98' }}>
              {isLink ? 'Upload File' : 'Paste Link'}
            </Text>
          </TouchableOpacity>
        </View>
        {isLink ? (
          <TextInput
            style={styles.input}
            value={val}
            onChangeText={(txt) => setDocs((p) => ({ ...p, [key]: txt }))}
            placeholder="https://res.cloudinary.com/..."
            placeholderTextColor="#94A3B8"
          />
        ) : (
          <TouchableOpacity onPress={() => uploadImage(key)} style={styles.uploadBtn} disabled={uploadingKey === key}>
            {uploadingKey === key ? <ActivityIndicator size="small" color="#FF3B98" /> : <Upload size={16} color="#FF3B98" />}
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#071B52' }}>
              {val ? 'Change Image (Uploaded ✓)' : 'Upload Image to Cloudinary'}
            </Text>
          </TouchableOpacity>
        )}
        {val ? <Image source={{ uri: val }} style={{ width: 64, height: 42, borderRadius: 6, marginTop: 6 }} /> : null}
      </View>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>{isEditing ? 'Edit Dark Store' : 'Add New Dark Store'}</Text>
              <Text style={styles.subtitle}>Step {step} of 5 — Complete all mandatory (*) fields</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          <View style={styles.stepBar}>
            {['1. Basic', '2. Location', '3. Contact', '4. Operating', '5. KYC & Auth'].map((lbl, idx) => (
              <TouchableOpacity
                key={lbl}
                onPress={() => setStep((idx + 1) as 1 | 2 | 3 | 4 | 5)}
                style={[styles.stepPill, step === idx + 1 && styles.stepPillActive]}
              >
                <Text style={[styles.stepPillText, step === idx + 1 && styles.stepPillTextActive]}>{lbl}</Text>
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
                    <Text style={styles.label}>Store Business Name</Text>
                    <TextInput style={styles.input} value={businessName} onChangeText={setBusinessName} placeholder="Legal Business Name" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Dark Store Name *</Text>
                    <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Womart Sarkhej Hub" />
                  </View>
                </View>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Dark Store Code *</Text>
                    <TextInput style={styles.input} value={code} onChangeText={setCode} autoCapitalize="characters" placeholder="STORE-SARKHEJ" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Store Status</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {(['ACTIVE', 'INACTIVE'] as const).map((st) => (
                        <TouchableOpacity key={st} onPress={() => setStatus(st)} style={[styles.chip, status === st && styles.chipActive]}>
                          <Text style={[styles.chipText, status === st && styles.chipTextActive]}>{st}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                </View>
                <View>
                  <Text style={styles.label}>Dark Store Category</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {storeCategories.map((c) => (
                      <TouchableOpacity key={c} onPress={() => setStoreCategory(c)} style={[styles.chip, storeCategory === c && styles.chipActive]}>
                        <Text style={[styles.chipText, storeCategory === c && styles.chipTextActive]}>{c}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
                <View>
                  <Text style={styles.label}>Store Description</Text>
                  <TextInput style={styles.input} value={description} onChangeText={setDescription} placeholder="Optional store description" />
                </View>
              </>
            )}

            {step === 2 && (
              <>
                <View style={styles.row}>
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
                </View>
                <View style={styles.row}>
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
                  <View style={styles.half}>
                    <Text style={styles.label}>Pincode *</Text>
                    <TextInput style={styles.input} value={pincode} onChangeText={setPincode} keyboardType="number-pad" maxLength={6} placeholder="380015" />
                  </View>
                </View>
                <View>
                  <Text style={styles.label}>Operating Area *</Text>
                  <TouchableOpacity
                    onPress={() => {
                      setGeoSearch('');
                      setGeoPicker('area');
                    }}
                    style={[styles.input, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }]}
                  >
                    <Text style={{ fontSize: 13, color: operatingArea ? '#0F172A' : '#94A3B8' }}>
                      {operatingArea || 'Select Operating Area'}
                    </Text>
                    <ChevronDown size={15} color="#64748B" />
                  </TouchableOpacity>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 6 }}>
                    {(areas.filter((a) => !city || a.cityName?.toLowerCase() === city.toLowerCase()).length > 0
                      ? areas.filter((a) => !city || a.cityName?.toLowerCase() === city.toLowerCase())
                      : areas
                    ).map((a) => (
                      <TouchableOpacity
                        key={a.id}
                        onPress={() => {
                          setAreaId(a.id);
                          setOperatingArea(a.name);
                          if (a.cityName) setCity(a.cityName);
                          if (a.pincodes?.[0]) setPincode(a.pincodes[0]);
                          if (a.centerLat) setLatitude(String(a.centerLat));
                          if (a.centerLng) setLongitude(String(a.centerLng));
                        }}
                        style={[styles.chip, operatingArea === a.name && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, operatingArea === a.name && styles.chipTextActive]}>{a.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  <TextInput style={styles.input} value={operatingArea} onChangeText={setOperatingArea} placeholder="Select above or enter area" />
                </View>
                <View>
                  <Text style={styles.label}>Full Address *</Text>
                  <TextInput style={styles.input} value={address} onChangeText={setAddress} placeholder="Full dark store address" />
                </View>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Latitude *</Text>
                    <TextInput style={styles.input} value={latitude} onChangeText={setLatitude} keyboardType="decimal-pad" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Longitude *</Text>
                    <TextInput style={styles.input} value={longitude} onChangeText={setLongitude} keyboardType="decimal-pad" />
                  </View>
                </View>
              </>
            )}

            {step === 3 && (
              <>
                <View>
                  <Text style={styles.label}>Store Contact Person Name *</Text>
                  <TextInput style={styles.input} value={contactPersonName} onChangeText={setContactPersonName} placeholder="Manager / Owner Name" />
                </View>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Store Mobile Number *</Text>
                    <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="10-digit mobile" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Alternative Mobile Number</Text>
                    <TextInput style={styles.input} value={altPhone} onChangeText={setAltPhone} keyboardType="phone-pad" placeholder="Optional" />
                  </View>
                </View>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Store Email Address *</Text>
                    <TextInput style={styles.input} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="store@womart.in" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Store Landline Number</Text>
                    <TextInput style={styles.input} value={landline} onChangeText={setLandline} keyboardType="phone-pad" placeholder="Optional" />
                  </View>
                </View>
              </>
            )}

            {step === 4 && (
              <>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Store Opening Time *</Text>
                    <TextInput style={styles.input} value={openingTime} onChangeText={setOpeningTime} placeholder="07:00 AM" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Store Closing Time *</Text>
                    <TextInput style={styles.input} value={closingTime} onChangeText={setClosingTime} placeholder="11:00 PM" />
                  </View>
                </View>
                <View>
                  <Text style={styles.label}>Working Days *</Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {WORKING_DAYS_OPTIONS.map((w) => (
                      <TouchableOpacity key={w} onPress={() => setWorkingDays(w)} style={[styles.chip, workingDays === w && styles.chipActive]}>
                        <Text style={[styles.chipText, workingDays === w && styles.chipTextActive]}>{w}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Service Radius (KM) *</Text>
                    <TextInput style={styles.input} value={serviceRadiusKm} onChangeText={setServiceRadiusKm} keyboardType="decimal-pad" placeholder="5" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Delivery Time (Mins) *</Text>
                    <TextInput style={styles.input} value={estimatedDeliveryMinutes} onChangeText={setEstimatedDeliveryMinutes} keyboardType="number-pad" placeholder="9" />
                  </View>
                </View>
              </>
            )}

            {step === 5 && (
              <>
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Aadhaar Card Number *</Text>
                    <TextInput style={styles.input} value={aadhaarNumber} onChangeText={setAadhaarNumber} keyboardType="number-pad" maxLength={12} placeholder="12 digits" />
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>PAN Card Number *</Text>
                    <TextInput style={styles.input} value={panNumber} onChangeText={setPanNumber} autoCapitalize="characters" maxLength={10} placeholder="ABCDE1234F" />
                  </View>
                </View>
                <View>
                  <Text style={styles.label}>GST Number (Optional)</Text>
                  <TextInput style={styles.input} value={gstNumber} onChangeText={setGstNumber} autoCapitalize="characters" placeholder="Optional" />
                </View>
                {renderDoc('ownerAadhaarFrontUrl', 'Aadhaar Card Front Photo', true)}
                {renderDoc('ownerAadhaarBackUrl', 'Aadhaar Card Back Photo', true)}
                {renderDoc('imageUrl', 'Store Photo', true)}
                {renderDoc('panCardImage', 'PAN Card Photo', true)}
                {renderDoc('gstCertificateImage', 'GST Certificate')}
                {renderDoc('businessCardImage', 'Business Card')}
                <View>
                  <Text style={styles.label}>{isEditing ? 'Reset Password (Optional)' : 'Create Password (defaults to store code if blank)'}</Text>
                  <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry placeholder="Min 6 characters" />
                </View>
              </>
            )}
          </ScrollView>

          <View style={styles.footer}>
            {step > 1 ? (
              <TouchableOpacity onPress={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5)} style={styles.secondaryBtn}>
                <ArrowLeft size={16} color="#071B52" />
                <Text style={styles.secondaryBtnText}>Previous</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={onClose} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </TouchableOpacity>
            )}

            {step < 5 ? (
              <TouchableOpacity onPress={handleNext} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>Next Step</Text>
                <ArrowRight size={16} color="#FFFFFF" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={handleSave} disabled={submitting} style={styles.primaryBtn}>
                {submitting ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Check size={16} color="#FFFFFF" />}
                <Text style={styles.primaryBtnText}>
                  {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Dark Store'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      {/* Searchable DB-Driven Country / State / City Picker Modal */}
      <Modal visible={!!geoPicker} transparent animationType="fade" onRequestClose={() => setGeoPicker(null)}>
        <View style={styles.overlay}>
          <View style={[styles.card, { maxWidth: 420, maxHeight: '75%' }]}>
            <View style={styles.header}>
              <Text style={styles.title}>
                {geoPicker === 'country'
                  ? 'Select Country'
                  : geoPicker === 'state'
                  ? 'Select State'
                  : geoPicker === 'area'
                  ? `Select Operating Area (${city || 'All'})`
                  : `Select City (${stateName || 'All'})`}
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
                if (geoPicker === 'area') {
                  const cityMatched = areas.filter((a) => !city || a.cityName?.toLowerCase() === city.toLowerCase());
                  list = (cityMatched.length > 0 ? cityMatched : areas).map((a) => a.name);
                } else if (geoPicker === 'country') {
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
                const filtered = (q ? list.filter((x) => x.toLowerCase().includes(q)) : list).slice(0, 600);
                if (filtered.length === 0) {
                  return <Text style={{ color: '#64748B', fontSize: 13, textAlign: 'center', padding: 20 }}>No matching {geoPicker} found in Location Management.</Text>;
                }
                return filtered.map((opt) => {
                  const areaObj = geoPicker === 'area' ? areas.find((a) => a.name === opt) : null;
                  const maxS = Number(areaObj?.maxStores ?? 1);
                  const curS = Number(areaObj?.currentStoreCount ?? 0);
                  const isFull = geoPicker === 'area' && maxS > 0 && curS >= maxS && opt.toLowerCase() !== operatingArea.toLowerCase();
                  const isSel =
                    (geoPicker === 'area' && opt.toLowerCase() === operatingArea.toLowerCase()) ||
                    (geoPicker === 'country' && opt === country) ||
                    (geoPicker === 'state' && opt.toLowerCase() === stateName.toLowerCase()) ||
                    (geoPicker === 'city' && opt.toLowerCase() === city.toLowerCase());
                  return (
                    <TouchableOpacity
                      key={opt}
                      onPress={() => {
                        if (geoPicker === 'area') {
                          setOperatingArea(opt);
                          if (areaObj) {
                            setAreaId(areaObj.id);
                            if (areaObj.cityName) setCity(areaObj.cityName);
                            if (areaObj.pincodes?.[0]) setPincode(areaObj.pincodes[0]);
                            if (areaObj.centerLat) setLatitude(String(areaObj.centerLat));
                            if (areaObj.centerLng) setLongitude(String(areaObj.centerLng));
                          }
                        } else if (geoPicker === 'country') {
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
                        borderRadius: 10,
                        backgroundColor: isSel ? '#FFF1F7' : isFull ? '#FEF2F2' : '#F8FAFC',
                        borderWidth: 1,
                        borderColor: isSel ? '#FF3B98' : isFull ? '#FECACA' : '#E2E8F0',
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ fontSize: 13, fontWeight: isSel ? '800' : '600', color: isSel ? '#FF3B98' : '#0F172A' }}>
                          {opt}
                        </Text>
                        {geoPicker === 'area' && areaObj ? (
                          <Text style={{ fontSize: 11, fontWeight: '800', color: isFull ? '#DC2626' : '#059669' }}>
                            {isFull ? 'FULL' : `${curS}/${maxS} slots`}
                          </Text>
                        ) : null}
                      </View>
                      {geoPicker === 'area' && areaObj ? (
                        <Text style={{ fontSize: 11, color: isFull ? '#B45309' : '#64748B', marginTop: 2 }}>
                          {isFull
                            ? `Capacity full: ${curS}/${maxS} stores assigned`
                            : `${curS}/${maxS} stores assigned • Available`}
                        </Text>
                      ) : null}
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
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, width: '100%', maxWidth: 780, maxHeight: '90%', overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 18, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  title: { fontSize: 18, fontWeight: '800', color: '#071B52' },
  subtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  closeBtn: { padding: 6, borderRadius: 8, backgroundColor: '#F8FAFC' },
  stepBar: { flexDirection: 'row', gap: 6, paddingHorizontal: 18, paddingVertical: 10, backgroundColor: '#F8FAFC', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  stepPill: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  stepPillActive: { backgroundColor: '#FFF1F7', borderColor: '#FF3B98' },
  stepPillText: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  stepPillTextActive: { color: '#FF3B98' },
  errorBox: { marginHorizontal: 18, marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' },
  errorText: { fontSize: 12, fontWeight: '700', color: '#DC2626' },
  body: { padding: 18 },
  row: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  half: { flex: 1, minWidth: 220 },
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
