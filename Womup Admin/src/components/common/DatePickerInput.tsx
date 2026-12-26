import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  TextInput,
  StyleSheet,
  Platform,
} from 'react-native';
import { Calendar } from 'lucide-react-native';

interface DatePickerInputProps {
  value: string; // DD-MM-YYYY
  onChange: (val: string) => void;
  placeholder?: string;
}

const dmyToIso = (dmy: string): string => {
  const m = (dmy || '').trim().match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!m) return '';
  return `${m[3]}-${m[2]}-${m[1]}`;
};

const isoToDmy = (iso: string): string => {
  const m = (iso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${m[3]}-${m[2]}-${m[1]}`;
};

export const DatePickerInput: React.FC<DatePickerInputProps> = ({
  value,
  onChange,
  placeholder = 'DD-MM-YYYY',
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState(value);

  if (Platform.OS === 'web') {
    const isoVal = dmyToIso(value);
    return (
      <View style={styles.webWrap}>
        <input
          type="date"
          value={isoVal}
          onChange={(e: any) => {
            const v = e?.target?.value;
            if (v) onChange(isoToDmy(v));
          }}
          style={{
            width: '100%',
            height: 38,
            borderRadius: 8,
            border: '1px solid #E2E8F0',
            paddingLeft: 10,
            paddingRight: 10,
            fontSize: 12.5,
            color: '#0F172A',
            backgroundColor: '#FFFFFF',
            outline: 'none',
            boxSizing: 'border-box',
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        />
      </View>
    );
  }

  return (
    <>
      <TouchableOpacity
        style={styles.nativeBtn}
        onPress={() => {
          setDraft(value);
          setModalOpen(true);
        }}
        activeOpacity={0.8}
      >
        <Text style={styles.nativeText}>{value || placeholder}</Text>
        <Calendar size={15} color="#64748B" />
      </TouchableOpacity>

      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select Date (DD-MM-YYYY)</Text>
            <TextInput
              style={styles.modalInput}
              value={draft}
              onChangeText={setDraft}
              placeholder="DD-MM-YYYY"
              placeholderTextColor="#64748B"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalOpen(false)}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.applyBtn}
                onPress={() => {
                  onChange(draft);
                  setModalOpen(false);
                }}
              >
                <Text style={styles.applyText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  webWrap: {
    width: '100%',
    height: 38,
    position: 'relative',
    zIndex: 5,
  },
  nativeBtn: {
    height: 38,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 10,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nativeText: {
    fontSize: 12.5,
    color: '#0F172A',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  modalTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#071B52',
  },
  modalInput: {
    height: 40,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 13,
    color: '#0F172A',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
  },
  cancelText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748B',
  },
  applyBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#FF3B98',
  },
  applyText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
