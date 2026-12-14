import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Coins, Plus, Search, ArrowDownRight, ArrowUpRight } from 'lucide-react-native';
import { COLORS, RADIUS, SPACING } from '../../theme';
import { useAdminState } from '../../context/AdminStateContext';
import { ApiService } from '../../services/api';

export const ShoppingCoinScreen: React.FC = () => {
  const { coinLedger, addShoppingCoinAdjustment } = useAdminState();

  const [userName, setUserName] = useState('');
  const [selectedUser, setSelectedUser] = useState<{ id: string; name: string; phone?: string; balance?: number } | null>(null);
  const [userSuggestions, setUserSuggestions] = useState<any[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [amountStr, setAmountStr] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ledgerSearch, setLedgerSearch] = useState('');

  const totalIssued = coinLedger.filter((c) => c.amount > 0).reduce((sum, c) => sum + c.amount, 0);
  const totalRedeemed = Math.abs(coinLedger.filter((c) => c.amount < 0).reduce((sum, c) => sum + c.amount, 0));

  const filteredLedger = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    if (!q) return coinLedger;
    return coinLedger.filter(
      (c) =>
        (c.userName || '').toLowerCase().includes(q) ||
        (c.reason || '').toLowerCase().includes(q)
    );
  }, [coinLedger, ledgerSearch]);

  const handleUserSearchChange = async (text: string) => {
    setUserName(text);
    setSelectedUser(null);
    if (text.trim().length < 2) {
      setUserSuggestions([]);
      return;
    }
    try {
      setSearchingUsers(true);
      const res = await ApiService.fetchPaginatedCustomers({ search: text.trim(), limit: 5 });
      setUserSuggestions(res.customers || []);
    } catch {
      setUserSuggestions([]);
    } finally {
      setSearchingUsers(false);
    }
  };

  const handleAdjustment = async () => {
    const amount = parseInt(amountStr, 10);
    if (isNaN(amount) || amount === 0 || !userName.trim() || !reason.trim()) {
      Alert.alert('Validation Error', 'Please select a Customer and enter a non-zero Amount and Reason.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await addShoppingCoinAdjustment(
        selectedUser?.name || userName.trim(),
        amount,
        reason.trim(),
        selectedUser?.id
      );
      if (!res.success) {
        Alert.alert('Adjustment Failed', res.error || 'Could not adjust Shopping Coins.');
        return;
      }
      setAmountStr('');
      setReason('');
      setUserSuggestions([]);
      if (selectedUser && typeof res.balance === 'number') {
        setSelectedUser({ ...selectedUser, balance: res.balance });
      }
      Alert.alert(
        'Coins Adjusted',
        `${amount > 0 ? '+' : ''}${amount} Shopping Coins applied to ${selectedUser?.name || userName}.${
          typeof res.balance === 'number' ? `\nNew Balance: ${res.balance} SC` : ''
        }`
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Top Telemetry */}
      <View style={styles.statsCard}>
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Total Coins Issued</Text>
            <Text style={styles.statVal}>{totalIssued.toLocaleString()} SC</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Total Coins Redeemed</Text>
            <Text style={[styles.statVal, { color: COLORS.hotPink }]}>{totalRedeemed.toLocaleString()} SC</Text>
          </View>
        </View>
      </View>

      {/* Manual Coin Adjustment Form */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Manual Shopping Coin Adjustment</Text>
        <Text style={styles.cardSub}>Issue promotional coins or adjust user balances with full ledger trace</Text>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Customer (Name, Phone, or Referral Code)</Text>
          <TextInput
            style={styles.input}
            value={userName}
            onChangeText={handleUserSearchChange}
            placeholder="Search by name, phone, or WOM code"
          />
          {searchingUsers && (
            <ActivityIndicator size="small" color={COLORS.purple} style={{ marginTop: 6, alignSelf: 'flex-start' }} />
          )}
          {selectedUser && (
            <Text style={{ fontSize: 12, color: COLORS.success, fontWeight: '700', marginTop: 4 }}>
              Selected: {selectedUser.name} ({selectedUser.phone || 'N/A'}) • Balance: {selectedUser.balance ?? 0} SC
            </Text>
          )}
          {userSuggestions.length > 0 && !selectedUser && (
            <View style={{ marginTop: 6, borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: '#F8FAFC' }}>
              {userSuggestions.map((u) => (
                <TouchableOpacity
                  key={u.id}
                  style={{ padding: 10, borderBottomWidth: 1, borderBottomColor: COLORS.border }}
                  onPress={() => {
                    setSelectedUser({ id: u.id, name: u.name, phone: u.phone, balance: u.shoppingCoinBalance });
                    setUserName(u.name);
                    setUserSuggestions([]);
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: COLORS.navy }}>{u.name}</Text>
                  <Text style={{ fontSize: 11, color: COLORS.textMuted }}>
                    {u.phone || 'No phone'} • {u.referralCode || ''} • {u.shoppingCoinBalance ?? 0} SC
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Coin Adjustment Amount (+ or -)</Text>
          <TextInput
            style={styles.input}
            keyboardType="numbers-and-punctuation"
            value={amountStr}
            onChangeText={setAmountStr}
            placeholder="100 or -50"
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Reason for Adjustment</Text>
          <TextInput
            style={styles.input}
            value={reason}
            onChangeText={setReason}
            placeholder="e.g. Compensation, Promo"
          />
        </View>

        <TouchableOpacity style={styles.adjustBtn} onPress={handleAdjustment} disabled={submitting}>
          {submitting ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <>
              <Plus size={16} color={COLORS.white} style={{ marginRight: 6 }} />
              <Text style={styles.adjustBtnText}>Confirm Coin Adjustment</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Coin Transaction Ledger */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Live Shopping Coin Ledger History</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, paddingHorizontal: 10, marginBottom: 10 }}>
          <Search size={15} color={COLORS.textMuted} style={{ marginRight: 6 }} />
          <TextInput
            style={[styles.input, { flex: 1, borderWidth: 0, paddingHorizontal: 0 }]}
            value={ledgerSearch}
            onChangeText={setLedgerSearch}
            placeholder="Filter ledger by customer or reason..."
          />
        </View>
        {filteredLedger.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No coin transactions recorded yet</Text>
          </View>
        ) : (
          filteredLedger.map((item) => (
            <View key={item.id} style={styles.ledgerRow}>
              <View style={[styles.typeIcon, item.amount >= 0 ? styles.earnedBg : styles.usedBg]}>
                {item.amount >= 0 ? (
                  <ArrowDownRight size={16} color={COLORS.success} />
                ) : (
                  <ArrowUpRight size={16} color={COLORS.error} />
                )}
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.ledgerUser}>{item.userName}</Text>
                <Text style={styles.ledgerReason}>{item.reason}</Text>
                <Text style={styles.ledgerTime}>{item.timestamp}</Text>
              </View>

              <Text
                style={[
                  styles.ledgerAmount,
                  { color: item.amount >= 0 ? COLORS.success : COLORS.error },
                ]}
              >
                {item.amount >= 0 ? `+${item.amount}` : item.amount} SC
              </Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: SPACING.md,
    paddingBottom: 40,
  },
  statsCard: {
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.card,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  statsRow: {
    flexDirection: 'row',
  },
  statBox: {
    flex: 1,
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.lightPink,
  },
  statVal: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.white,
    marginTop: 2,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.card,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  cardSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
    marginBottom: SPACING.md,
  },
  formGroup: {
    marginBottom: SPACING.sm,
  },
  label: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginBottom: 4,
  },
  input: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.input,
    paddingHorizontal: SPACING.md,
    height: 42,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  adjustBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.hotPink,
    paddingVertical: 12,
    borderRadius: RADIUS.button,
    marginTop: SPACING.sm,
  },
  adjustBtnText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 14,
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  typeIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  earnedBg: {
    backgroundColor: '#E8F8F0',
  },
  usedBg: {
    backgroundColor: '#FCECEE',
  },
  ledgerUser: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  ledgerReason: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  ledgerTime: {
    fontSize: 10,
    color: COLORS.secondaryText,
  },
  ledgerAmount: {
    fontSize: 15,
    fontWeight: '800',
  },
  emptyState: {
    padding: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '500',
  },
});
