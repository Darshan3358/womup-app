import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { API_BASE_URL } from '../services/storeApi';
import { COLORS } from '../theme/colors';

interface BeADarkStoreModalProps {
  visible: boolean;
  onClose: () => void;
}

export const BeADarkStoreModal: React.FC<BeADarkStoreModalProps> = ({ visible, onClose }) => {
  const apiRoot = API_BASE_URL.replace(/\/store$/, '');

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [email, setEmail] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRequest, setSubmittedRequest] = useState<any | null>(null);

  const [showStatusCheck, setShowStatusCheck] = useState(false);
  const [statusQuery, setStatusQuery] = useState('');
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusResult, setStatusResult] = useState<any | null>(null);

  useEffect(() => {
    if (!visible) return;
    setErrorMsg(null);
    setSubmittedRequest(null);
    setShowStatusCheck(false);
    setStatusResult(null);

    (async () => {
      const PROD_API_ROOT = 'https://womup-app-uquz.onrender.com/api/v1';
      const urls = [
        `${apiRoot}/categories`,
        ...(apiRoot !== PROD_API_ROOT ? [`${PROD_API_ROOT}/categories`] : []),
      ];
      for (const url of urls) {
        try {
          const res = await fetch(url);
          const data = await res.json();
          const raw = Array.isArray(data?.data)
            ? data.data
            : Array.isArray(data?.categories)
            ? data.categories
            : Array.isArray(data)
            ? data
            : [];
          const activeList = raw.filter((c: any) => c && c.isActive !== false);
          if (activeList.length > 0) {
            const mapped = activeList.map((c: any) => ({ id: c._id || c.id || c.name, name: c.name }));
            setCategories(mapped);
            if (!categoryName || !mapped.some((m: any) => m.name === categoryName)) {
              setCategoryId(mapped[0].id);
              setCategoryName(mapped[0].name);
            }
            return;
          }
        } catch {}
      }
      const fallback = [
        { id: 'vegetables_fruits', name: 'Vegetables & Fruits' },
        { id: 'chips_namkeen', name: 'Chips & Namkeen' },
        { id: 'dairy_bread_eggs', name: 'Dairy, Bread & Eggs' },
        { id: 'oil_ghee_masala', name: 'Oil, Ghee & Masala' },
        { id: 'bakery_biscuits', name: 'Bakery & Biscuits' },
      ];
      setCategories(fallback);
      if (!categoryName) {
        setCategoryId(fallback[0].id);
        setCategoryName(fallback[0].name);
      }
    })();
  }, [visible]);

  const handleSubmit = async () => {
    const cleanMobile = mobile.replace(/\D/g, '').slice(-10);
    if (name.trim().length < 2) {
      setErrorMsg('Please enter your Full Name.');
      return;
    }
    if (!/^\d{10}$/.test(cleanMobile)) {
      setErrorMsg('Please enter a valid 10-digit Mobile Number.');
      return;
    }
    if (!city.trim()) {
      setErrorMsg('Please enter your City.');
      return;
    }
    if (!/^\d{6}$/.test(pincode.replace(/\D/g, ''))) {
      setErrorMsg('Please enter a valid 6-digit Pincode.');
      return;
    }
    if (!categoryName.trim()) {
      setErrorMsg('Please select a Business Category.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Please enter a valid Email Address.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const PROD_STORE_BASE = 'https://womup-app-uquz.onrender.com/api/v1/store';
      const urls = [
        `${API_BASE_URL}/be-a-dark-store`,
        ...(API_BASE_URL !== PROD_STORE_BASE ? [`${PROD_STORE_BASE}/be-a-dark-store`] : []),
      ];
      let data: any = null;
      let lastErr: any = null;
      for (const url of urls) {
        try {
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: name.trim(),
              mobile: cleanMobile,
              city: city.trim(),
              pincode: pincode.replace(/\D/g, '').slice(0, 6),
              categoryId,
              categoryName: categoryName.trim(),
              email: email.trim().toLowerCase(),
            }),
          });
          data = await res.json();
          break;
        } catch (err) {
          lastErr = err;
        }
      }
      if (!data) {
        setErrorMsg(lastErr?.message || 'Network error. Please try again.');
        return;
      }
      if (!data?.success) {
        setErrorMsg(data?.message || 'Unable to submit request.');
        return;
      }
      setSubmittedRequest(data.request);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckStatus = async () => {
    if (!statusQuery.trim()) return;
    setCheckingStatus(true);
    setErrorMsg(null);
    setStatusResult(null);
    try {
      const PROD_STORE_BASE = 'https://womup-app-uquz.onrender.com/api/v1/store';
      const q = encodeURIComponent(statusQuery.trim());
      const urls = [
        `${API_BASE_URL}/be-a-dark-store/status?query=${q}`,
        ...(API_BASE_URL !== PROD_STORE_BASE ? [`${PROD_STORE_BASE}/be-a-dark-store/status?query=${q}`] : []),
      ];
      let data: any = null;
      let lastErr: any = null;
      for (const url of urls) {
        try {
          const res = await fetch(url);
          data = await res.json();
          break;
        } catch (err) {
          lastErr = err;
        }
      }
      if (!data) {
        setErrorMsg(lastErr?.message || 'Failed checking status.');
      } else if (!data?.success) {
        setErrorMsg(data?.message || 'No request found.');
      } else {
        setStatusResult(data.request);
      }
    } catch (e: any) {
      setErrorMsg(e?.message || 'Failed checking status.');
    } finally {
      setCheckingStatus(false);
    }
  };

  const resetAndClose = () => {
    setName('');
    setMobile('');
    setCity('');
    setPincode('');
    setEmail('');
    setSubmittedRequest(null);
    setErrorMsg(null);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={resetAndClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={styles.iconCircle}>
                <Ionicons name="storefront-outline" size={20} color="#FF3B98" />
              </View>
              <View>
                <Text style={styles.title}>Be a Dark Store</Text>
                <Text style={styles.subtitle}>Submit your dark store / hub partnership enquiry</Text>
              </View>
            </View>
            <TouchableOpacity onPress={resetAndClose} style={{ padding: 6 }}>
              <Ionicons name="close" size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          {submittedRequest ? (
            <View style={styles.successBox}>
              <Ionicons name="checkmark-circle" size={48} color="#10B981" />
              <Text style={styles.successTitle}>Request Submitted!</Text>
              <Text style={styles.successDesc}>
                Thank you! Your Dark Store request has been submitted. Our Admin team will contact you shortly.
              </Text>
              <View style={styles.refPill}>
                <Text style={styles.refText}>Request ID: {submittedRequest.requestId}</Text>
              </View>
              <TouchableOpacity onPress={resetAndClose} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>Back to Login</Text>
              </TouchableOpacity>
            </View>
          ) : showStatusCheck ? (
            <View style={{ padding: 18 }}>
              <Text style={styles.label}>Enter Mobile Number, Email or Request ID</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={statusQuery}
                  onChangeText={setStatusQuery}
                  placeholder="9876543210 or DREQ-..."
                  placeholderTextColor="#94A3B8"
                />
                <TouchableOpacity onPress={handleCheckStatus} disabled={checkingStatus} style={styles.searchBtn}>
                  {checkingStatus ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Ionicons name="search" size={16} color="#FFFFFF" />}
                </TouchableOpacity>
              </View>
              {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
              {statusResult ? (
                <View style={styles.statusCard}>
                  <Text style={styles.statusId}>{statusResult.requestId}</Text>
                  <Text style={styles.statusLine}>Name: {statusResult.name}</Text>
                  <Text style={styles.statusLine}>Category: {statusResult.categoryName}</Text>
                  <Text style={styles.statusLine}>
                    Status: <Text style={{ fontWeight: '800', color: COLORS.primary || '#FF3B98' }}>{statusResult.status}</Text>
                  </Text>
                  {statusResult.adminNotes ? <Text style={styles.statusLine}>Note: {statusResult.adminNotes}</Text> : null}
                </View>
              ) : null}
              <TouchableOpacity
                onPress={() => {
                  setShowStatusCheck(false);
                  setErrorMsg(null);
                }}
                style={{ marginTop: 16, alignSelf: 'center' }}
              >
                <Text style={{ color: '#FF3B98', fontWeight: '700', fontSize: 13 }}>← Back to Enquiry Form</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ padding: 18, gap: 12 }}>
              <View>
                <Text style={styles.label}>Full Name *</Text>
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  placeholder="Enter your full name"
                  placeholderTextColor="#94A3B8"
                />
              </View>

              <View>
                <Text style={styles.label}>Mobile Number *</Text>
                <TextInput
                  style={styles.input}
                  value={mobile}
                  onChangeText={setMobile}
                  keyboardType="phone-pad"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  placeholderTextColor="#94A3B8"
                />
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>City *</Text>
                  <TextInput
                    style={styles.input}
                    value={city}
                    onChangeText={setCity}
                    placeholder="e.g. Ahmedabad"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Pincode *</Text>
                  <TextInput
                    style={styles.input}
                    value={pincode}
                    onChangeText={setPincode}
                    keyboardType="number-pad"
                    maxLength={6}
                    placeholder="e.g. 380015"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              </View>

              <View>
                <Text style={styles.label}>Business Category *</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                  {categories.map((cat) => {
                    const active = categoryName === cat.name;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        onPress={() => {
                          setCategoryId(cat.id);
                          setCategoryName(cat.name);
                        }}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              <View>
                <Text style={styles.label}>Email Address *</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholder="store@example.com"
                  placeholderTextColor="#94A3B8"
                />
              </View>

              {errorMsg ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : null}

              <TouchableOpacity onPress={handleSubmit} disabled={submitting} style={styles.primaryBtn}>
                {submitting ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text style={styles.primaryBtnText}>Submit Request</Text>}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setShowStatusCheck(true);
                  setErrorMsg(null);
                }}
                style={{ alignSelf: 'center', marginTop: 4 }}
              >
                <Text style={{ fontSize: 12, color: '#64748B', fontWeight: '600' }}>
                  Already submitted? <Text style={{ color: '#FF3B98', fontWeight: '700' }}>Check Request Status</Text>
                </Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.65)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  card: { width: '100%', maxWidth: 460, backgroundColor: '#FFFFFF', borderRadius: 20, overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  iconCircle: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFF1F7', justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 16, fontWeight: '800', color: '#071B52' },
  subtitle: { fontSize: 11, color: '#64748B', marginTop: 1 },
  label: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, color: '#0F172A' },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' },
  chipActive: { backgroundColor: '#FFF1F7', borderColor: '#FF3B98' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  chipTextActive: { color: '#FF3B98', fontWeight: '800' },
  errorBox: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', borderRadius: 10, padding: 10 },
  errorText: { color: '#DC2626', fontSize: 12, fontWeight: '600', marginTop: 4 },
  primaryBtn: { backgroundColor: '#FF3B98', borderRadius: 12, paddingVertical: 13, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  successBox: { padding: 26, alignItems: 'center', gap: 12 },
  successTitle: { fontSize: 19, fontWeight: '800', color: '#0F172A' },
  successDesc: { fontSize: 13, color: '#475569', textAlign: 'center', lineHeight: 19 },
  refPill: { backgroundColor: '#F1F5F9', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  refText: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  searchBtn: { backgroundColor: '#071B52', borderRadius: 10, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center' },
  statusCard: { marginTop: 14, backgroundColor: '#F8FAFC', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E2E8F0', gap: 4 },
  statusId: { fontSize: 13, fontWeight: '800', color: '#071B52' },
  statusLine: { fontSize: 12, color: '#334155' },
});
