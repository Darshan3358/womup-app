import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Search,
  Users,
  Phone,
  Calendar,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FolderTree,
} from 'lucide-react-native';
import { useAdminState } from '../../context/AdminStateContext';
import { API_BASE_URL, NEST_API_BASE_URL } from '../../services/api';

const BRAND = {
  pink: '#FF3B98',
  softPinkBg: '#FFF1F7',
  navy: '#071B52',
  navyDark: '#0F172A',
  indigo: '#4F46E5',
  violet: '#7C3AED',
  green: '#10B981',
  amber: '#F59E0B',
  surface: '#FFFFFF',
  slateBg: '#F8FAFC',
  border: '#E2E8F0',
  muted: '#64748B',
};

const MONTHS = ['All Months', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const LEVEL_STYLES: { colors: [string, string]; subtitle: string }[] = [
  { colors: ['#FF3B98', '#EC4899'], subtitle: 'Direct referrals - Your Immediate team members' },
  { colors: ['#4F46E5', '#7C3AED'], subtitle: 'Second tier - Referrals of your direct team' },
  { colors: ['#10B981', '#059669'], subtitle: 'Third tier - Extended network members' },
  { colors: ['#F59E0B', '#F97316'], subtitle: 'Fourth tier - Extended network members' },
  { colors: ['#071B52', '#1E3A8A'], subtitle: 'Extended tier - Deep network members' },
];

export const ReferralTreeSection: React.FC = () => {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const { customers } = useAdminState();

  const [collapsed, setCollapsed] = useState(false);
  const [codeOrMobile, setCodeOrMobile] = useState('');
  const [month, setMonth] = useState('All Months');
  const [showMonthList, setShowMonthList] = useState(false);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<any | null>(null);
  const [levels, setLevels] = useState<
    { level: number; count: number; earned: number; members: any[] }[]
  >([]);
  const [expandedLevel, setExpandedLevel] = useState<number | null>(1);

  const handleViewReferrals = async () => {
    const q = codeOrMobile.trim();
    if (!q) {
      setSelectedCustomer(null);
      setLevels([]);
      setErrorMsg('Enter customer code or mobile number to view referral tree.');
      return;
    }

    setErrorMsg('');
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        codeOrMobile: q,
        month,
        year: year.trim() || String(new Date().getFullYear()),
      });
      const res = await fetch(`${API_BASE_URL}/api/admin/referral-tree?${qs.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data?.found && data?.customer) {
          setSelectedCustomer(data.customer);
          setLevels(Array.isArray(data.levels) ? data.levels : []);
          setExpandedLevel(1);
          return;
        }
      }

      // Fallback 1: search live Render backend /api/admin/customers?search=...
      let matched: any = null;
      try {
        const cRes = await fetch(
          `${API_BASE_URL}/api/admin/customers?search=${encodeURIComponent(q)}&limit=20`,
          { headers: { Accept: 'application/json' } },
        );
        if (cRes.ok) {
          const cJson = await cRes.json();
          const list: any[] = Array.isArray(cJson?.data) ? cJson.data : [];
          const ql = q.toLowerCase();
          matched =
            list.find(
              (c: any) =>
                (c.referralCode && String(c.referralCode).toLowerCase() === ql) ||
                (c.phoneNumber && String(c.phoneNumber).toLowerCase() === ql) ||
                (c.phone && String(c.phone).toLowerCase() === ql),
            ) || list[0];
        }
      } catch {}

      // Fallback 2: local context state
      if (!matched) {
        const ql = q.toLowerCase();
        matched = customers.find(
          (c: any) =>
            (c.referralCode && c.referralCode.toLowerCase() === ql) ||
            (c.phone && String(c.phone).toLowerCase() === ql) ||
            (c.phoneNumber && String(c.phoneNumber).toLowerCase() === ql),
        );
      }

      if (!matched) {
        setSelectedCustomer(null);
        setLevels([]);
        setErrorMsg('Customer not found for this code/mobile.');
        return;
      }

      const custId = matched._id || matched.id;
      setSelectedCustomer({
        fullName: matched.fullName || matched.name || 'Customer',
        referralCode: matched.referralCode || '-',
        phoneNumber: matched.phoneNumber || matched.phone || '-',
        joinedAt: matched.createdAt
          ? new Date(matched.createdAt).toLocaleDateString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })
          : matched.joinedAt || '-',
        currentBalance: Number(matched.shoppingCoins ?? matched.walletBalance ?? 0),
      });

      // Fetch sponsor tree from existing live endpoint
      let treeLevels: any[] = [];
      try {
        const tRes = await fetch(`${NEST_API_BASE_URL}/admin/customers/${custId}/sponsor-tree`);
        if (tRes.ok) {
          const tJson = await tRes.json();
          const raw = tJson?.data || tJson || {};
          if (Array.isArray(raw.levels)) {
            treeLevels = raw.levels.map((lv: any, idx: number) => {
              const members = Array.isArray(lv.members)
                ? lv.members
                : Array.isArray(lv.users)
                ? lv.users
                : [];
              return {
                level: Number(lv.level || idx + 1),
                count: Number(lv.count ?? members.length),
                earned: Number(lv.earned ?? lv.totalEarned ?? 0),
                members,
              };
            });
          }
        }
      } catch {}

      if (treeLevels.length > 0) {
        setLevels(treeLevels);
      } else {
        const direct = customers.filter(
          (c: any) =>
            c.sponsorCode &&
            matched.referralCode &&
            c.sponsorCode.toLowerCase() === matched.referralCode.toLowerCase(),
        );
        setLevels([
          { level: 1, count: direct.length, earned: 0, members: direct },
          { level: 2, count: 0, earned: 0, members: [] },
          { level: 3, count: 0, earned: 0, members: [] },
          { level: 4, count: 0, earned: 0, members: [] },
        ]);
      }
      setExpandedLevel(1);
    } catch {
      setErrorMsg('Unable to load referral tree.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.sectionCard}>
      <TouchableOpacity
        style={styles.headerRow}
        onPress={() => setCollapsed((p) => !p)}
        activeOpacity={0.8}
      >
        <View style={styles.headerIcon}>
          <FolderTree size={18} color={BRAND.pink} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>Referral Tree</Text>
          <Text style={styles.sectionSub}>Inspect multi-level customer referral hierarchy</Text>
        </View>
        {collapsed ? (
          <ChevronDown size={18} color={BRAND.muted} />
        ) : (
          <ChevronUp size={18} color={BRAND.muted} />
        )}
      </TouchableOpacity>

      {!collapsed && (
        <>
          {/* Top Filter Row */}
          <View style={styles.filterRow}>
            <View style={[styles.filterField, { width: isWide ? '34%' : '100%' }]}>
              <Text style={styles.filterLabel}>
                Customer Code / Mobile <Text style={{ color: '#EF4444' }}>*</Text>
              </Text>
              <TextInput
                style={styles.filterInput}
                value={codeOrMobile}
                onChangeText={setCodeOrMobile}
                placeholder="e.g. WMP000289 or 9537535533"
                placeholderTextColor={BRAND.muted}
              />
            </View>

            <View style={[styles.filterField, { width: isWide ? '22%' : '48%' }]}>
              <Text style={styles.filterLabel}>Month (optional)</Text>
              <TouchableOpacity
                style={styles.dropdownBtn}
                onPress={() => setShowMonthList((p) => !p)}
                activeOpacity={0.8}
              >
                <Text style={styles.dropdownText}>{month}</Text>
                <ChevronDown size={15} color={BRAND.muted} />
              </TouchableOpacity>
            </View>

            <View style={[styles.filterField, { width: isWide ? '18%' : '48%' }]}>
              <Text style={styles.filterLabel}>Year</Text>
              <TextInput
                style={styles.filterInput}
                value={year}
                onChangeText={setYear}
                placeholder="YYYY"
                keyboardType="numeric"
                maxLength={4}
                placeholderTextColor={BRAND.muted}
              />
            </View>

            <TouchableOpacity
              style={styles.viewBtn}
              onPress={handleViewReferrals}
              activeOpacity={0.85}
            >
              <Search size={15} color="#FFFFFF" />
              <Text style={styles.viewBtnText}>View Referrals</Text>
            </TouchableOpacity>
          </View>

          {showMonthList && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.monthStrip}
            >
              {MONTHS.map((m) => {
                const active = month === m;
                return (
                  <TouchableOpacity
                    key={m}
                    style={[styles.monthChip, active && styles.monthChipActive]}
                    onPress={() => {
                      setMonth(m);
                      setShowMonthList(false);
                    }}
                  >
                    <Text style={[styles.monthChipText, active && styles.monthChipTextActive]}>
                      {m}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {loading ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator size="large" color={BRAND.pink} />
              <Text style={styles.emptyText}>Loading referral tree...</Text>
            </View>
          ) : !selectedCustomer ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>
                {errorMsg || 'Enter customer code or mobile number to view referral tree.'}
              </Text>
            </View>
          ) : (
            <>
              {/* Customer Summary Banner */}
              <LinearGradient
                colors={[BRAND.navy, BRAND.indigo]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.summaryBanner}
              >
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.bannerName}>
                    {selectedCustomer.fullName || selectedCustomer.name}
                  </Text>
                  <Text style={styles.bannerMeta}>
                    Code: {selectedCustomer.referralCode || '-'}
                  </Text>
                  <View style={styles.bannerMetaRow}>
                    <Phone size={12} color="#E2E8F0" />
                    <Text style={styles.bannerMeta}>
                      {selectedCustomer.phoneNumber || selectedCustomer.phone || '-'}
                    </Text>
                    <Calendar size={12} color="#E2E8F0" style={{ marginLeft: 10 }} />
                    <Text style={styles.bannerMeta}>
                      Joined: {selectedCustomer.joinedAt || '-'}
                    </Text>
                  </View>
                </View>

                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.bannerBalance}>
                    ₹
                    {Number(
                      selectedCustomer.currentBalance ??
                        selectedCustomer.shoppingCoins ??
                        selectedCustomer.walletBalance ??
                        0,
                    ).toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </Text>
                  <Text style={styles.bannerBalanceLabel}>Current Balance</Text>
                </View>
              </LinearGradient>

              {/* Referral Levels */}
              <Text style={styles.levelsHeading}>Referral Levels</Text>
              <View style={{ gap: 10 }}>
                {levels.map((lv, idx) => {
                  const styleCfg = LEVEL_STYLES[Math.min(idx, LEVEL_STYLES.length - 1)];
                  const isExpanded = expandedLevel === lv.level;
                  return (
                    <View key={lv.level}>
                      <TouchableOpacity
                        activeOpacity={0.88}
                        onPress={() => setExpandedLevel(isExpanded ? null : lv.level)}
                      >
                        <LinearGradient
                          colors={styleCfg.colors}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 0 }}
                          style={[styles.levelBar, lv.count === 0 && { opacity: 0.72 }]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={styles.levelTitle}>Level {lv.level}:</Text>
                            <Text style={styles.levelSub}>{styleCfg.subtitle}</Text>
                          </View>
                          <View style={{ alignItems: 'flex-end', marginRight: 8 }}>
                            <View style={styles.levelCountRow}>
                              <Users size={13} color="#FFFFFF" />
                              <Text style={styles.levelCount}>{lv.count}</Text>
                            </View>
                            <Text style={styles.levelEarned}>
                              ₹{Number(lv.earned || 0).toFixed(2)}
                            </Text>
                          </View>
                          {isExpanded ? (
                            <ChevronDown size={18} color="#FFFFFF" />
                          ) : (
                            <ChevronRight size={18} color="#FFFFFF" />
                          )}
                        </LinearGradient>
                      </TouchableOpacity>

                      {isExpanded && (
                        <View style={styles.membersBox}>
                          {lv.members.length === 0 ? (
                            <Text style={styles.emptyMembersText}>
                              No referrals in selected period for Level {lv.level}.
                            </Text>
                          ) : (
                            lv.members.slice(0, 20).map((m: any, mIdx: number) => (
                              <View key={m.id || m._id || mIdx} style={styles.memberRow}>
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.memberName}>
                                    {m.fullName || m.name || 'Customer'}
                                  </Text>
                                  <Text style={styles.memberSub}>
                                    {m.referralCode || '-'} • {m.phoneNumber || m.phone || '-'} • Joined{' '}
                                    {m.joinedAt || '-'}
                                  </Text>
                                </View>
                                <Text style={styles.memberEarned}>
                                  ₹{Number(m.earned || 0).toLocaleString('en-IN')}
                                </Text>
                              </View>
                            ))
                          )}
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            </>
          )}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  sectionCard: {
    backgroundColor: BRAND.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: BRAND.border,
    marginBottom: 14,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: BRAND.softPinkBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: BRAND.navy },
  sectionSub: { fontSize: 12, color: BRAND.muted },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end', marginBottom: 10 },
  filterField: { gap: 4 },
  filterLabel: { fontSize: 11.5, fontWeight: '700', color: BRAND.navy },
  filterInput: {
    height: 38,
    borderWidth: 1,
    borderColor: BRAND.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 12.5,
    color: BRAND.navyDark,
    backgroundColor: BRAND.surface,
  },
  dropdownBtn: {
    height: 38,
    borderWidth: 1,
    borderColor: BRAND.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    backgroundColor: BRAND.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownText: { fontSize: 12.5, color: BRAND.navyDark, fontWeight: '600' },
  monthStrip: { gap: 6, paddingBottom: 12 },
  monthChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: BRAND.slateBg,
    borderWidth: 1,
    borderColor: BRAND.border,
  },
  monthChipActive: { backgroundColor: BRAND.pink, borderColor: BRAND.pink },
  monthChipText: { fontSize: 11.5, fontWeight: '700', color: BRAND.navy },
  monthChipTextActive: { color: '#FFFFFF' },
  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BRAND.pink,
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  viewBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  emptyBox: {
    backgroundColor: BRAND.slateBg,
    borderRadius: 10,
    paddingVertical: 28,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: BRAND.border,
  },
  emptyText: { fontSize: 12.5, color: BRAND.muted, fontWeight: '600', textAlign: 'center' },
  summaryBanner: {
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  bannerName: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
  bannerMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' },
  bannerMeta: { fontSize: 12, color: '#E2E8F0', fontWeight: '500' },
  bannerBalance: { fontSize: 22, fontWeight: '800', color: '#FFFFFF' },
  bannerBalanceLabel: { fontSize: 11, color: '#FBCFE8', fontWeight: '600' },
  levelsHeading: { fontSize: 15, fontWeight: '800', color: BRAND.navy, marginBottom: 10 },
  levelBar: {
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  levelTitle: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  levelSub: { fontSize: 11.5, color: 'rgba(255,255,255,0.9)', marginTop: 2 },
  levelCountRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  levelCount: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  levelEarned: { fontSize: 12.5, fontWeight: '700', color: '#FFFFFF', marginTop: 2 },
  membersBox: {
    backgroundColor: BRAND.slateBg,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: BRAND.border,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    padding: 10,
    gap: 6,
  },
  emptyMembersText: { fontSize: 12, color: BRAND.muted, textAlign: 'center', paddingVertical: 8 },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: BRAND.surface,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BRAND.border,
  },
  memberName: { fontSize: 12.5, fontWeight: '700', color: BRAND.navy },
  memberSub: { fontSize: 11, color: BRAND.muted },
  memberEarned: { fontSize: 12.5, fontWeight: '800', color: BRAND.green },
});
