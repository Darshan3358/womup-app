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
import { X, CheckCircle2, Store, Search } from 'lucide-react-native';
import { API_BASE } from '../services/api';
import { COLORS } from '../theme';

interface BeAVendorModalProps {
  visible: boolean;
  onClose: () => void;
}

export const BeAVendorModal: React.FC<BeAVendorModalProps> = ({ visible, onClose }) => {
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
      try {
        let res = await fetch(`${API_BASE}/admin/business-categories`);
        let data = await res.json();
        let raw = Array.isArray(data?.data) ? data.data : Array.isArray(data?.categories) ? data.categories : [];
        if (raw.length === 0) {
          res = await fetch(`${API_BASE}/vendor/business-categories`);
          data = await res.json();
          raw = Array.isArray(data?.data) ? data.data : Array.isArray(data?.categories) ? data.categories : [];
        }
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
      const fallback = [
        { id: 'grocery', name: 'Grocery' },
        { id: 'vegetables', name: 'Vegetables & Fruits' },
        { id: 'pharmacy', name: 'Pharmacy' },
        { id: 'restaurant', name: 'Restaurant' },
        { id: 'clothing', name: 'Clothing' },
        { id: 'electronics', name: 'Electronics' },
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
      setErrorMsg('Please enter your Full Name / Owner Name.');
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
      const res = await fetch(`${API_BASE}/vendor/be-a-vendor`, {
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
      const data = await res.json();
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
    try {
      const res = await fetch(`${API_BASE}/vendor/be-a-vendor/status?query=${encodeURIComponent(statusQuery.trim())}`);
      const data = await res.json();
      if (!data?.success) {
        setStatusResult(null);
        setErrorMsg(data?.message || 'No request found.');
      } else {
        setStatusResult(data.request);
      }
    } catch {
      setErrorMsg('Could not check status.');
    } finally {
      setCheckingStatus(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={styles.iconCircle}>
                <Store size={18} color="#FF3B98" />
              </View>
              <View>
                <Text style={styles.title}>Be a Vendor</Text>
                <Text style={styles.subtitle}>Submit your store partnership enquiry</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          {errorMsg ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          {submittedRequest ? (
            <View style={styles.successBox}>
              <CheckCircle2 size={46} color="#10B981" />
              <Text style={styles.successTitle}>Request Submitted!</Text>
              <Text style={styles.successDesc}>
                Thank you! Your vendor request has been submitted. Our Admin team will contact you shortly.
              </Text>
              <View style={styles.reqBadge}>
                <Text style={styles.reqBadgeText}>Request ID: {submittedRequest.requestId}</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.submitBtn}>
                <Text style={styles.submitBtnText}>Back to Login</Text>
              </TouchableOpacity>
            </View>
          ) : showStatusCheck ? (
            <View style={{ padding: 18, gap: 12 }}>
              <Text style={styles.label}>Enter Mobile Number, Email, or Request ID</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={statusQuery}
                  onChangeText={setStatusQuery}
                  placeholder="9876543210 or email"
                  placeholderTextColor="#94A3B8"
                />
                <TouchableOpacity onPress={handleCheckStatus} style={styles.checkBtn} disabled={checkingStatus}>
                  {checkingStatus ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Search size={16} color="#FFFFFF" />}
                </TouchableOpacity>
              </View>
              {statusResult ? (
                <View style={styles.statusCard}>
                  <Text style={{ fontWeight: '800', color: COLORS.navy }}>{statusResult.requestId} — {statusResult.status}</Text>
                  <Text style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
                    {statusResult.name} • {statusResult.categoryName} • {statusResult.city} ({statusResult.pincode})
                  </Text>
                  {statusResult.adminNotes ? (
                    <Text style={{ fontSize: 12, color: '#0F172A', marginTop: 6 }}>Note: {statusResult.adminNotes}</Text>
                  ) : null}
                </View>
              ) : null}
              <TouchableOpacity onPress={() => setShowStatusCheck(false)} style={{ alignSelf: 'center', marginTop: 6 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#FF3B98' }}>← Back to Enquiry Form</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView style={styles.body} contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
              <View>
                <Text style={styles.label}>Full Name / Owner Name *</Text>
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
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {categories.map((cat) => (
                    <TouchableOpacity
                      key={cat.id}
                      onPress={() => {
                        setCategoryId(cat.id);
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

              <TouchableOpacity onPress={handleSubmit} disabled={submitting} style={styles.submitBtn}>
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitBtnText}>Submit Request</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity onPress={() => setShowStatusCheck(true)} style={{ alignSelf: 'center', marginTop: 4 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#475569' }}>
                  Already submitted? <Text style={{ color: '#FF3B98' }}>Check Request Status</Text>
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
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, width: '100%', maxWidth: 460, maxHeight: '90%', overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  iconCircle: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFF1F7', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '800', color: COLORS.navy },
  subtitle: { fontSize: 12, color: '#64748B' },
  closeBtn: { padding: 6, borderRadius: 8, backgroundColor: '#F8FAFC' },
  errorBox: { marginHorizontal: 16, marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' },
  errorText: { fontSize: 12, fontWeight: '700', color: '#DC2626' },
  body: { padding: 16 },
  label: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 },
  input: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13.5, color: '#0F172A' },
  chip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 8, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' },
  chipActive: { backgroundColor: '#FFF1F7', borderColor: '#FF3B98' },
  chipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  chipTextActive: { color: '#FF3B98' },
  submitBtn: { backgroundColor: '#FF3B98', borderRadius: 12, paddingVertical: 13, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  submitBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  successBox: { padding: 24, alignItems: 'center', gap: 10 },
  successTitle: { fontSize: 18, fontWeight: '800', color: COLORS.navy },
  successDesc: { fontSize: 13, color: '#475569', textAlign: 'center', lineHeight: 19 },
  reqBadge: { backgroundColor: '#ECFDF5', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#A7F3D0' },
  reqBadgeText: { fontSize: 12.5, fontWeight: '800', color: '#059669' },
  checkBtn: { backgroundColor: '#FF3B98', borderRadius: 10, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center' },
  statusCard: { padding: 12, borderRadius: 10, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' },
});
