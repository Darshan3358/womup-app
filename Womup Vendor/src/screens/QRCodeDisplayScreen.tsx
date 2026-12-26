import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Share,
  Platform,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import {
  Download,
  Printer,
  Share2,
  Sparkles,
  ShieldCheck,
  Store,
  Lightbulb,
} from 'lucide-react-native';
import { COLORS } from '../theme';
import { useVendor } from '../context/VendorAuthContext';

interface QRCodeDisplayScreenProps {
  isModal?: boolean;
}

export const QRCodeDisplayScreen: React.FC<QRCodeDisplayScreenProps> = ({ isModal = false }) => {
  const { vendor } = useVendor();
  const insets = useSafeAreaInsets();
  const qrRef = useRef<any>(null);
  const [busyAction, setBusyAction] = useState<'download' | 'print' | 'share' | null>(null);

  const vendorCode = vendor?.vendorCode || 'VND001';
  const storeName = vendor?.storeName || 'WOMART Partner Store';
  const cashback = vendor?.shoppingCoinPercent || 10;
  const qrDataText = `WOMUP-PAY-${vendorCode}`;
  const qrDeepLink = `womup://vendor/${vendorCode}`;
  const standeeUrl = `https://womup-app-uquz.onrender.com/api/v1/local-shops/vendor-qr-standee/${encodeURIComponent(vendorCode)}`;

  const getQrBase64 = (): Promise<string | null> =>
    new Promise((resolve) => {
      if (!qrRef.current || typeof qrRef.current.toDataURL !== 'function') {
        resolve(null);
        return;
      }
      qrRef.current.toDataURL((data: string) => resolve(data || null));
    });

  const handleDownload = async () => {
    setBusyAction('download');
    try {
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const base64 = await getQrBase64();
        if (base64) {
          const link = document.createElement('a');
          link.href = `data:image/png;base64,${base64}`;
          link.download = `WOMART-Counter-QR-${vendorCode}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          return;
        }
      }
      // On mobile, open the official standee page in browser with download trigger
      await Linking.openURL(`${standeeUrl}?action=download`);
    } catch {
      Alert.alert('Download Failed', 'Unable to download QR code right now. Please try again.');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePrint = async () => {
    setBusyAction('print');
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const base64 = await getQrBase64();
        const win = window.open('', '_blank', 'width=720,height=920');
        if (win) {
          win.document.write(`
            <html>
              <head><title>${storeName} - WOMART Standee</title></head>
              <body style="font-family:sans-serif;text-align:center;padding:40px;background:#fff;">
                <div style="max-width:440px;margin:0 auto;border:3px solid #05062A;border-radius:24px;padding:32px;">
                  <div style="color:#E11D48;font-weight:800;font-size:13px;letter-spacing:1.5px;">WOMART PARTNER</div>
                  <h1 style="margin:8px 0 4px;color:#05062A;">${storeName}</h1>
                  <p style="color:#64748B;margin:0 0 24px;">Scan & Pay at Counter</p>
                  ${base64 ? `<img src="data:image/png;base64,${base64}" style="width:260px;height:260px;" />` : ''}
                  <div style="margin:18px auto;display:inline-block;background:#05062A;color:#fff;padding:8px 18px;border-radius:999px;font-weight:800;letter-spacing:1px;">${qrDataText}</div>
                  <p style="background:#FEF3C7;color:#92400E;padding:10px 14px;border-radius:12px;font-weight:700;">Earn ${cashback}% Shopping Coins on every bill!</p>
                </div>
                <script>window.onload=function(){window.print();}</script>
              </body>
            </html>
          `);
          win.document.close();
          return;
        }
      }
      await Linking.openURL(`${standeeUrl}?action=print`);
    } catch {
      Alert.alert('Print Failed', 'Unable to open print standee. Please try again.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleShare = async () => {
    setBusyAction('share');
    try {
      const base64 = await getQrBase64();
      const message = `Scan & Pay at ${storeName} (${vendorCode}) on WOMART and earn ${cashback}% Shopping Coins!\n\nCounter Code: ${qrDataText}\nDirect Link: ${qrDeepLink}`;
      await Share.share({
        title: `${storeName} - WOMART Counter QR`,
        message,
        ...(Platform.OS === 'ios' && base64 ? { url: `data:image/png;base64,${base64}` } : {}),
      });
    } catch {
      Alert.alert('Share Failed', 'Unable to share QR code right now.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: (isModal ? 32 : 115) + insets.bottom },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.card}>
        <View style={styles.header}>
          <Store size={22} color={COLORS.rose} />
          <View>
            <Text style={styles.storeName}>{vendor?.storeName || 'Gokul Vegetables'}</Text>
            <Text style={styles.storeSubtitle}>
              Official In-Store Counter QR Code
            </Text>
          </View>
        </View>

        {/* Big Official QR Code Visual */}
        <View style={styles.qrFrame}>
          <QRCode
            value={qrDeepLink}
            size={200}
            backgroundColor="#FFFFFF"
            color="#0F172A"
            getRef={(c) => {
              qrRef.current = c;
            }}
          />

          <View style={styles.codePill}>
            <Text style={styles.codeText}>{qrDataText}</Text>
          </View>
        </View>

        {/* Cashback offer banner */}
        <View style={styles.cashbackBox}>
          <Sparkles size={16} color="#B45309" />
          <Text style={styles.cashbackText}>
            Customers earn <Text style={{ fontWeight: '900' }}>{cashback}% Shopping Coins</Text> on scanning!
          </Text>
        </View>

        <Text style={styles.scanInstruction}>
          Display this screen on your tablet / phone at the counter, or print the standee below.
        </Text>

        {/* Action Buttons */}
        <View style={styles.buttonsRow}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={handleDownload}
            disabled={busyAction !== null}
          >
            {busyAction === 'download' ? (
              <ActivityIndicator size="small" color={COLORS.navy} />
            ) : (
              <Download size={16} color={COLORS.navy} />
            )}
            <Text style={styles.actionBtnText}>Download</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnPrimary]}
            onPress={handlePrint}
            disabled={busyAction !== null}
          >
            {busyAction === 'print' ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Printer size={16} color="#FFFFFF" />
            )}
            <Text style={[styles.actionBtnText, { color: '#FFFFFF' }]}>Print Standee</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={handleShare}
            disabled={busyAction !== null}
          >
            {busyAction === 'share' ? (
              <ActivityIndicator size="small" color={COLORS.navy} />
            ) : (
              <Share2 size={16} color={COLORS.navy} />
            )}
            <Text style={styles.actionBtnText}>Share</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Merchant Tips Card */}
      <View style={styles.tipsCard}>
        <View style={styles.tipsHeader}>
          <Lightbulb size={18} color="#D97706" />
          <Text style={styles.tipsTitle}>Counter Billing Best Practices</Text>
        </View>
        <Text style={styles.tipItem}>
          • Print this QR standee on cardstock or laminate it next to your billing cash register.
        </Text>
        <Text style={styles.tipItem}>
          • When customer arrives, ask them to tap "Scan & Pay" in their WormUp Customer App.
        </Text>
        <Text style={styles.tipItem}>
          • When they submit bill, verify the cash amount collected before tapping "Accept".
        </Text>
        <Text style={styles.tipItem}>
          • Funds from coin redemption settle directly into your merchant wallet!
        </Text>
      </View>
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
    gap: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  storeName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  storeSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  qrFrame: {
    padding: 16,
    backgroundColor: '#F8FAFC',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  codePill: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 12,
  },
  codeText: {
    fontFamily: 'monospace',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  cashbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 6,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  cashbackText: {
    fontSize: 12,
    color: '#92400E',
    fontWeight: '600',
  },
  scanInstruction: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginVertical: 14,
    lineHeight: 16,
    maxWidth: 300,
  },
  buttonsRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    gap: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  actionBtnPrimary: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy,
  },
  tipsCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 8,
  },
  tipsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  tipsTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#92400E',
  },
  tipItem: {
    fontSize: 12,
    color: '#78350F',
    lineHeight: 17,
  },
});
