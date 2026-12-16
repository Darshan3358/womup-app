import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  Platform,
  TextInput,
} from 'react-native';
import { Calendar, X, Check, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { COLORS, RADIUS, SPACING } from '../../theme';

export type DatePreset = 'All Time' | 'Today' | 'Yesterday' | 'This Week' | 'This Month' | 'Custom';

export interface DateFilterRange {
  preset: DatePreset;
  startDate?: string; // YYYY-MM-DD
  endDate?: string;   // YYYY-MM-DD
}

interface DateRangeFilterProps {
  currentPreset?: DatePreset;
  onFilterChange: (range: DateFilterRange) => void;
  compact?: boolean;
  inlineDateInputs?: boolean;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DateRangeFilter: React.FC<DateRangeFilterProps> = ({
  currentPreset = 'All Time',
  onFilterChange,
  compact = false,
  inlineDateInputs = false,
}) => {
  const [selectedPreset, setSelectedPreset] = useState<DatePreset>(currentPreset);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());

  const PRESETS: DatePreset[] = ['All Time', 'Today', 'Yesterday', 'This Week', 'This Month', 'Custom'];
  const todayStr = useMemo(() => formatYMD(new Date()), []);

  const getRangeForPreset = (preset: DatePreset): DateFilterRange => {
    const now = new Date();
    const today = formatYMD(now);

    if (preset === 'All Time') {
      return { preset: 'All Time' };
    }
    if (preset === 'Today') {
      return { preset: 'Today', startDate: today, endDate: today };
    }
    if (preset === 'Yesterday') {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      const yStr = formatYMD(y);
      return { preset: 'Yesterday', startDate: yStr, endDate: yStr };
    }
    if (preset === 'This Week') {
      const monday = new Date(now);
      const day = monday.getDay();
      const diff = monday.getDate() - day + (day === 0 ? -6 : 1);
      monday.setDate(diff);
      return { preset: 'This Week', startDate: formatYMD(monday), endDate: today };
    }
    if (preset === 'This Month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      return { preset: 'This Month', startDate: formatYMD(firstDay), endDate: today };
    }
    return { preset: 'Custom', startDate: customStart, endDate: customEnd || customStart };
  };

  const handleSelectPreset = (preset: DatePreset) => {
    if (preset === 'Custom') {
      if (customStart) {
        const [y, m] = customStart.split('-').map(Number);
        if (y && m) {
          setViewYear(y);
          setViewMonth(m - 1);
        }
      } else {
        const now = new Date();
        setViewYear(now.getFullYear());
        setViewMonth(now.getMonth());
      }
      setShowCustomModal(true);
      return;
    }
    setSelectedPreset(preset);
    const range = getRangeForPreset(preset);
    onFilterChange(range);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleDayPress = (dateStr: string) => {
    if (!customStart || (customStart && customEnd)) {
      setCustomStart(dateStr);
      setCustomEnd('');
      return;
    }
    if (dateStr < customStart) {
      setCustomEnd(customStart);
      setCustomStart(dateStr);
    } else {
      setCustomEnd(dateStr);
    }
  };

  const applyCustomDates = () => {
    if (!customStart) {
      setSelectedPreset('All Time');
      setShowCustomModal(false);
      onFilterChange({ preset: 'All Time' });
      return;
    }
    setSelectedPreset('Custom');
    setShowCustomModal(false);
    onFilterChange({
      preset: 'Custom',
      startDate: customStart,
      endDate: customEnd || customStart,
    });
  };

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ key: string; day: number | null; dateStr: string }> = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ key: `empty-${i}`, day: null, dateStr: '' });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mStr = String(viewMonth + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      const dateStr = `${viewYear}-${mStr}-${dStr}`;
      cells.push({ key: dateStr, day: d, dateStr });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ key: `trail-${cells.length}`, day: null, dateStr: '' });
    }
    return cells;
  }, [viewYear, viewMonth]);

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <TouchableOpacity
          style={styles.iconBox}
          onPress={() => handleSelectPreset('Custom')}
          activeOpacity={0.7}
        >
          <Calendar size={13} color={COLORS.purple} />
          <Text style={styles.filterLabel}>Period:</Text>
        </TouchableOpacity>

        {PRESETS.filter((p) => !(inlineDateInputs && p === 'Custom')).map((preset) => {
          const isSelected = selectedPreset === preset;
          return (
            <TouchableOpacity
              key={preset}
              style={[
                styles.pill,
                isSelected && styles.pillActive,
                compact && styles.pillCompact,
              ]}
              onPress={() => handleSelectPreset(preset)}
              activeOpacity={0.7}
            >
              <Text style={[styles.pillText, isSelected && styles.pillTextActive]}>
                {preset === 'Custom' && selectedPreset === 'Custom' && customStart
                  ? `${customStart.slice(5)} → ${(customEnd || customStart).slice(5)}`
                  : preset === 'Custom'
                  ? 'Calendar'
                  : preset}
              </Text>
            </TouchableOpacity>
          );
        })}

        {inlineDateInputs && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 4 }}>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: '#CBD5E1',
                borderRadius: 14,
                paddingHorizontal: 10,
                paddingVertical: compact ? 4 : 5,
                fontSize: 12,
                color: '#0F172A',
                backgroundColor: '#FFFFFF',
                minWidth: 122,
              }}
              placeholder="From (YYYY-MM-DD)"
              placeholderTextColor="#94A3B8"
              value={customStart}
              onChangeText={(val: string) => {
                setCustomStart(val);
                if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
                  setSelectedPreset('Custom');
                  onFilterChange({
                    preset: 'Custom',
                    startDate: val,
                    endDate: /^\d{4}-\d{2}-\d{2}$/.test(customEnd) ? customEnd : val,
                  });
                }
              }}
            />
            <Text style={{ fontSize: 12, color: '#64748B', fontWeight: '600' }}>to</Text>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: '#CBD5E1',
                borderRadius: 14,
                paddingHorizontal: 10,
                paddingVertical: compact ? 4 : 5,
                fontSize: 12,
                color: '#0F172A',
                backgroundColor: '#FFFFFF',
                minWidth: 122,
              }}
              placeholder="To (YYYY-MM-DD)"
              placeholderTextColor="#94A3B8"
              value={customEnd}
              onChangeText={(val: string) => {
                setCustomEnd(val);
                if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
                  setSelectedPreset('Custom');
                  onFilterChange({
                    preset: 'Custom',
                    startDate: /^\d{4}-\d{2}-\d{2}$/.test(customStart) ? customStart : val,
                    endDate: val,
                  });
                }
              }}
            />
          </View>
        )}
      </ScrollView>

      {/* Interactive Calendar Date Range Picker Modal */}
      <Modal
        visible={showCustomModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCustomModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Calendar size={18} color={COLORS.purple} />
                <Text style={styles.modalTitle}>Select Date Range</Text>
              </View>
              <TouchableOpacity onPress={() => setShowCustomModal(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Selected Range Preview */}
            <View style={styles.rangePreviewRow}>
              <View style={styles.rangeChip}>
                <Text style={styles.rangeChipLabel}>FROM</Text>
                <Text style={styles.rangeChipValue}>{customStart || 'Tap start'}</Text>
              </View>
              <Text style={styles.rangeArrow}>→</Text>
              <View style={styles.rangeChip}>
                <Text style={styles.rangeChipLabel}>TO</Text>
                <Text style={styles.rangeChipValue}>{customEnd || customStart || 'Tap end'}</Text>
              </View>
            </View>

            {/* Month Header */}
            <View style={styles.monthHeader}>
              <TouchableOpacity style={styles.monthNavBtn} onPress={handlePrevMonth}>
                <ChevronLeft size={18} color={COLORS.navy} />
              </TouchableOpacity>
              <Text style={styles.monthTitle}>
                {MONTHS[viewMonth]} {viewYear}
              </Text>
              <TouchableOpacity style={styles.monthNavBtn} onPress={handleNextMonth}>
                <ChevronRight size={18} color={COLORS.navy} />
              </TouchableOpacity>
            </View>

            {/* Weekday Row */}
            <View style={styles.weekRow}>
              {WEEKDAYS.map((day) => (
                <Text key={day} style={styles.weekDayText}>
                  {day}
                </Text>
              ))}
            </View>

            {/* Calendar Grid */}
            <View style={styles.daysGrid}>
              {calendarCells.map((cell) => {
                if (!cell.day) {
                  return <View key={cell.key} style={styles.dayCell} />;
                }
                const isStart = customStart === cell.dateStr;
                const isEnd = (customEnd || customStart) === cell.dateStr && Boolean(customStart);
                const isInRange =
                  Boolean(customStart && customEnd) &&
                  cell.dateStr > customStart &&
                  cell.dateStr < customEnd;
                const isToday = cell.dateStr === todayStr;

                return (
                  <TouchableOpacity
                    key={cell.key}
                    style={[
                      styles.dayCell,
                      isInRange && styles.dayCellInRange,
                      (isStart || isEnd) && styles.dayCellSelected,
                      isToday && !isStart && !isEnd && styles.dayCellToday,
                    ]}
                    onPress={() => handleDayPress(cell.dateStr)}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        isInRange && styles.dayTextInRange,
                        (isStart || isEnd) && styles.dayTextSelected,
                        isToday && !isStart && !isEnd && styles.dayTextToday,
                      ]}
                    >
                      {cell.day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Quick Presets */}
            <View style={styles.quickDateRow}>
              <TouchableOpacity
                style={styles.quickDateBtn}
                onPress={() => {
                  const t = formatYMD(new Date());
                  setCustomStart(t);
                  setCustomEnd(t);
                }}
              >
                <Text style={styles.quickDateText}>Today</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.quickDateBtn}
                onPress={() => {
                  const d = new Date();
                  d.setDate(d.getDate() - 6);
                  setCustomStart(formatYMD(d));
                  setCustomEnd(formatYMD(new Date()));
                }}
              >
                <Text style={styles.quickDateText}>Last 7 Days</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.quickDateBtn}
                onPress={() => {
                  const d = new Date();
                  d.setDate(d.getDate() - 29);
                  setCustomStart(formatYMD(d));
                  setCustomEnd(formatYMD(new Date()));
                }}
              >
                <Text style={styles.quickDateText}>Last 30 Days</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.quickDateBtn, { backgroundColor: '#F3F4F6' }]}
                onPress={() => {
                  setCustomStart('');
                  setCustomEnd('');
                }}
              >
                <Text style={[styles.quickDateText, { color: '#4B5563' }]}>Clear</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.applyBtn} onPress={applyCustomDates}>
              <Check size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
              <Text style={styles.applyBtnText}>
                {customStart ? 'Apply Date Filter' : 'Show All Dates'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 6,
  },
  scrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 2,
  },
  iconBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginRight: 2,
  },
  filterLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
    textTransform: 'uppercase',
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  pillCompact: {
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  pillActive: {
    backgroundColor: COLORS.purple,
    borderColor: COLORS.purple,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
  },
  pillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    ...Platform.select({
      web: { boxShadow: '0 16px 36px rgba(0,0,0,0.25)' },
      default: { elevation: 8 },
    }),
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy,
  },
  rangePreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  rangeChip: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: RADIUS.sm,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  rangeChipLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
  },
  rangeChipValue: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy,
    marginTop: 1,
  },
  rangeArrow: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.purple,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  monthNavBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.navy,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  weekDayText: {
    width: '14.285%',
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    paddingVertical: 4,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.285%',
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    marginVertical: 1,
  },
  dayCellInRange: {
    backgroundColor: '#EDE9FE',
    borderRadius: 0,
  },
  dayCellSelected: {
    backgroundColor: COLORS.purple,
    borderRadius: 10,
  },
  dayCellToday: {
    borderWidth: 1.5,
    borderColor: COLORS.purple,
  },
  dayText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
  },
  dayTextInRange: {
    color: '#5B21B6',
    fontWeight: '700',
  },
  dayTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  dayTextToday: {
    color: COLORS.purple,
    fontWeight: '800',
  },
  quickDateRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 12,
  },
  quickDateBtn: {
    flex: 1,
    paddingVertical: 6,
    backgroundColor: '#EDE9FE',
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  quickDateText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.purple,
  },
  applyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.purple,
    borderRadius: RADIUS.md,
    paddingVertical: 11,
    marginTop: 12,
  },
  applyBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
