import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { COLORS, RADIUS } from '../../theme';

interface PaginationBarProps {
  page: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
  isLoading?: boolean;
  label?: string;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  page,
  totalItems,
  pageSize = 20,
  onPageChange,
  isLoading = false,
  label = 'items',
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= 0) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  const getPageNumbers = (): (number | 'ellipsis')[] => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | 'ellipsis')[] = [1];
    const windowStart = Math.max(2, safePage - 1);
    const windowEnd = Math.min(totalPages - 1, safePage + 1);

    if (windowStart > 2) pages.push('ellipsis');
    for (let i = windowStart; i <= windowEnd; i++) pages.push(i);
    if (windowEnd < totalPages - 1) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  };

  return (
    <View style={styles.container}>
      <View style={styles.infoRow}>
        <Text style={styles.infoText}>
          Showing <Text style={styles.bold}>{start.toLocaleString()}–{end.toLocaleString()}</Text> of{' '}
          <Text style={styles.bold}>{totalItems.toLocaleString()}</Text> {label}
        </Text>
        {isLoading && <ActivityIndicator size="small" color={COLORS.primary} style={{ marginLeft: 8 }} />}
      </View>

      {totalPages > 1 && (
        <View style={styles.controlsRow}>
          <TouchableOpacity
            style={[styles.navBtn, (safePage <= 1 || isLoading) && styles.navBtnDisabled]}
            onPress={() => onPageChange(safePage - 1)}
            disabled={safePage <= 1 || isLoading}
            activeOpacity={0.7}
          >
            <ChevronLeft size={16} color={safePage <= 1 || isLoading ? '#9CA3AF' : COLORS.primary} />
            <Text style={[styles.navBtnText, (safePage <= 1 || isLoading) && styles.navBtnTextDisabled]}>
              Prev
            </Text>
          </TouchableOpacity>

          <View style={styles.pageNumsRow}>
            {getPageNumbers().map((item, idx) =>
              item === 'ellipsis' ? (
                <Text key={`e-${idx}`} style={styles.ellipsis}>…</Text>
              ) : (
                <TouchableOpacity
                  key={item}
                  style={[styles.pageChip, item === safePage && styles.pageChipActive]}
                  onPress={() => onPageChange(item)}
                  disabled={isLoading || item === safePage}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.pageChipText, item === safePage && styles.pageChipTextActive]}>
                    {item}
                  </Text>
                </TouchableOpacity>
              ),
            )}
          </View>

          <TouchableOpacity
            style={[styles.navBtn, (safePage >= totalPages || isLoading) && styles.navBtnDisabled]}
            onPress={() => onPageChange(safePage + 1)}
            disabled={safePage >= totalPages || isLoading}
            activeOpacity={0.7}
          >
            <Text style={[styles.navBtnText, (safePage >= totalPages || isLoading) && styles.navBtnTextDisabled]}>
              Next
            </Text>
            <ChevronRight size={16} color={safePage >= totalPages || isLoading ? '#9CA3AF' : COLORS.primary} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 14,
    marginBottom: 20,
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.md || 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 10,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoText: {
    fontSize: 12,
    color: '#6B7280',
  },
  bold: {
    fontWeight: '700',
    color: '#111827',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E7FF',
    backgroundColor: '#EEF2FF',
    gap: 2,
  },
  navBtnDisabled: {
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  navBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primary,
  },
  navBtnTextDisabled: {
    color: '#9CA3AF',
  },
  pageNumsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 4,
    flex: 1,
  },
  pageChip: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: 6,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
  },
  pageChipActive: {
    backgroundColor: COLORS.primary,
  },
  pageChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  pageChipTextActive: {
    color: '#FFFFFF',
  },
  ellipsis: {
    fontSize: 12,
    color: '#9CA3AF',
    paddingHorizontal: 2,
  },
});
