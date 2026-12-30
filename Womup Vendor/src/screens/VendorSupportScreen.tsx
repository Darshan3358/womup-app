import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Headphones,
  Send,
  Phone,
  MessageSquare,
  CheckCircle2,
  Clock,
} from 'lucide-react-native';
import { COLORS } from '../theme';
import { useVendor } from '../context/VendorAuthContext';
import { VendorApi } from '../services/api';
import { FileUploadField } from '../components/FileUploadField';

const SUPPORT_CATEGORIES = [
  'Payment / Collection',
  'QR Issue',
  'Order / Dispatch',
  'Settlement',
  'App Issue',
  'Other',
];

interface VendorSupportScreenProps {
  onClose: () => void;
}

export const VendorSupportScreen: React.FC<VendorSupportScreenProps> = ({ onClose }) => {
  const { vendor } = useVendor();
  const [category, setCategory] = useState(SUPPORT_CATEGORIES[0]);
  const [orderNumber, setOrderNumber] = useState(vendor?.vendorCode || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [tickets, setTickets] = useState<any[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);

  const vendorMobile = vendor?.vendorMobile || vendor?.ownerPhone || '';

  const loadTickets = useCallback(async () => {
    if (!vendor?.vendorCode && !vendorMobile) return;
    setLoadingTickets(true);
    const list = await VendorApi.getVendorSupportTickets(vendor?.vendorCode, vendorMobile);
    setTickets(list);
    setLoadingTickets(false);
  }, [vendor?.vendorCode, vendorMobile]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const handleSubmit = async () => {
    if (!subject.trim()) {
      Alert.alert('Required', 'Please enter a subject for your query.');
      return;
    }
    if (!message.trim()) {
      Alert.alert('Required', 'Please describe your issue or query.');
      return;
    }

    setSubmitting(true);
    const res = await VendorApi.submitSupportTicket({
      customerName: `[VENDOR] ${vendor?.storeName || 'Store'} (${vendor?.vendorCode || ''})`,
      customerPhone: vendorMobile || vendor?.vendorCode || '0000000000',
      customerEmail: vendor?.vendorEmail || '',
      category,
      subject: subject.trim(),
      message: message.trim(),
      orderNumber: orderNumber.trim() || vendor?.vendorCode || '',
      proofUrl: proofUrl || '',
      role: 'VENDOR',
      entityCode: vendor?.vendorCode || '',
      storeName: vendor?.storeName || '',
    });
    setSubmitting(false);

    if (res?.ticketNumber || res?.success !== false) {
      Alert.alert(
        'Query Submitted ✓',
        `Your ticket ${res?.ticketNumber || ''} has been sent to WOMART Admin.`,
      );
      setSubject('');
      setMessage('');
      setProofUrl('');
      loadTickets();
    } else {
      Alert.alert('Failed', res?.message || 'Could not submit support query. Please try again.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={onClose}
          activeOpacity={0.75}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <ArrowLeft size={20} color={COLORS.navy} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.headerTitle}>Help &amp; Support</Text>
          <Text style={styles.headerSub}>Submit query to WOMART Admin</Text>
        </View>
        <View style={{ width: 64 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={loadingTickets} onRefresh={loadTickets} />}
      >
        {/* Quick Contact Shortcuts */}
        <View style={styles.shortcutsRow}>
          <TouchableOpacity
            style={styles.shortcutBtn}
            onPress={() => Linking.openURL('tel:+919876543210')}
          >
            <Phone size={15} color={COLORS.navy} />
            <Text style={styles.shortcutText}>Call Support</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.shortcutBtn, { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' }]}
            onPress={() =>
              Linking.openURL(
                `https://wa.me/919876543210?text=${encodeURIComponent(
                  `Hi WOMART Support, Store ${vendor?.storeName || ''} (${vendor?.vendorCode || ''}) needs assistance.`,
                )}`,
              )
            }
          >
            <MessageSquare size={15} color="#166534" />
            <Text style={[styles.shortcutText, { color: '#166534' }]}>WhatsApp Admin</Text>
          </TouchableOpacity>
        </View>

        {/* Query Form Card */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Headphones size={18} color={COLORS.rose} />
            <Text style={styles.cardTitle}>Raise a Support Ticket</Text>
          </View>

          <Text style={styles.label}>Category *</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.chipsRow}>
              {SUPPORT_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setCategory(cat)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          <Text style={styles.label}>Store / Order Reference</Text>
          <TextInput
            style={styles.input}
            value={orderNumber}
            onChangeText={setOrderNumber}
            placeholder="Store Code or Order ID"
            placeholderTextColor="#94A3B8"
          />

          <Text style={styles.label}>Subject *</Text>
          <TextInput
            style={styles.input}
            value={subject}
            onChangeText={setSubject}
            placeholder="Short summary of your issue"
            placeholderTextColor="#94A3B8"
          />

          <Text style={styles.label}>Description *</Text>
          <TextInput
            style={[styles.input, { height: 96, textAlignVertical: 'top' }]}
            value={message}
            onChangeText={setMessage}
            placeholder="Explain your query in detail..."
            placeholderTextColor="#94A3B8"
            multiline
          />

          <FileUploadField
            label="Attachment / Screenshot (Optional)"
            value={proofUrl}
            folder="wormup/support/vendor"
            accept="image"
            onUploadComplete={setProofUrl}
          />

          <TouchableOpacity
            style={styles.submitBtn}
            onPress={handleSubmit}
            disabled={submitting}
            activeOpacity={0.85}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <>
                <Send size={16} color="#FFFFFF" />
                <Text style={styles.submitBtnText}>Submit Query</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Submitted Tickets List */}
        <View style={styles.card}>
          <Text style={styles.sectionHeading}>My Support Tickets ({tickets.length})</Text>
          {loadingTickets && tickets.length === 0 ? (
            <ActivityIndicator size="small" color={COLORS.rose} style={{ marginVertical: 16 }} />
          ) : tickets.length === 0 ? (
            <Text style={styles.emptyText}>No support tickets submitted yet.</Text>
          ) : (
            tickets.map((t, idx) => {
              const isResolved = t.status === 'RESOLVED' || t.status === 'CLOSED';
              return (
                <View key={t._id || t.ticketNumber || idx} style={styles.ticketItem}>
                  <View style={styles.ticketTop}>
                    <Text style={styles.ticketNum}>{t.ticketNumber || 'TICKET'}</Text>
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: isResolved ? '#DCFCE7' : '#FEF3C7' },
                      ]}
                    >
                      {isResolved ? (
                        <CheckCircle2 size={11} color="#166534" />
                      ) : (
                        <Clock size={11} color="#92400E" />
                      )}
                      <Text
                        style={[
                          styles.statusText,
                          { color: isResolved ? '#166534' : '#92400E' },
                        ]}
                      >
                        {t.status || 'OPEN'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.ticketSubject}>{t.subject}</Text>
                  <Text style={styles.ticketCat}>
                    {t.category} • {t.createdAt ? new Date(t.createdAt).toLocaleDateString() : ''}
                  </Text>
                  <Text style={styles.ticketMsg}>{t.message}</Text>
                  {t.adminResponse ? (
                    <View style={styles.replyBox}>
                      <Text style={styles.replyLabel}>Admin Reply:</Text>
                      <Text style={styles.replyText}>{t.adminResponse}</Text>
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: 64,
    height: 38,
  },
  backText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.navy,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy,
  },
  headerSub: {
    fontSize: 11,
    color: '#64748B',
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 60,
  },
  shortcutsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  shortcutBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingVertical: 10,
  },
  shortcutText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.navy,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginTop: 4,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chipActive: {
    backgroundColor: COLORS.rose,
    borderColor: COLORS.rose,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: COLORS.navy,
    fontWeight: '600',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FF3B98',
    borderRadius: 12,
    paddingVertical: 13,
    marginTop: 6,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.navy,
  },
  emptyText: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    paddingVertical: 12,
  },
  ticketItem: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    gap: 4,
    backgroundColor: '#F8FAFC',
  },
  ticketTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ticketNum: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.navy,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  ticketSubject: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  ticketCat: {
    fontSize: 11,
    color: '#64748B',
  },
  ticketMsg: {
    fontSize: 12.5,
    color: '#334155',
    marginTop: 2,
  },
  replyBox: {
    marginTop: 6,
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  replyLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  replyText: {
    fontSize: 12,
    color: '#1E3A8A',
    marginTop: 2,
  },
});
