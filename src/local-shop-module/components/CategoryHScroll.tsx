import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image, useWindowDimensions } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { API_BASE_URL } from '../../services/api';

export interface CategoryItem {
  id: string;
  name: string;
  bgColor: string;
  imageUrl?: string;
  emoji?: string;
  iconName: string;
  iconType: 'ionicons' | 'material';
  iconColor: string;
}

export const LOCAL_CATEGORIES: CategoryItem[] = [
  {
    id: 'Vegetables',
    name: 'Vegetables',
    bgColor: '#D1FAE5', // Mint green
    iconName: 'carrot',
    iconType: 'material',
    iconColor: '#10B981',
  },
  {
    id: 'Grocery',
    name: 'Grocery',
    bgColor: '#FCE7F3', // Soft pink
    iconName: 'cart-outline',
    iconType: 'ionicons',
    iconColor: '#EC4899',
  },
  {
    id: 'Medical',
    name: 'Medical',
    bgColor: '#E0F2FE', // Light cyan / blue
    iconName: 'medical-outline',
    iconType: 'ionicons',
    iconColor: '#0284C7',
  },
  {
    id: 'Salon',
    name: 'Salon',
    bgColor: '#FFEDD5', // Peach
    iconName: 'cut-outline',
    iconType: 'ionicons',
    iconColor: '#EA580C',
  },
  {
    id: 'Garments',
    name: 'Garments',
    bgColor: '#F3E8FF', // Lavender
    iconName: 'tshirt-crew-outline',
    iconType: 'material',
    iconColor: '#9333EA',
  },
  {
    id: 'More',
    name: 'More',
    bgColor: '#F1F5F9', // Gray
    iconName: 'grid-outline',
    iconType: 'ionicons',
    iconColor: '#475569',
  },
];

interface CategoryHScrollProps {
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
}

// Module-level cache so returning to Local Store Home doesn't re-fetch or flash old data
let cachedLocalCategories: CategoryItem[] | null = null;

export const CategoryHScroll: React.FC<CategoryHScrollProps> = ({
  selectedCategory,
  onSelectCategory,
}) => {
  const { width } = useWindowDimensions();
  const [categories, setCategories] = useState<CategoryItem[]>(cachedLocalCategories || []);
  const [isLoading, setIsLoading] = useState<boolean>(cachedLocalCategories === null);

  const availW = Math.min(width, 1200);
  const colGap = 10;
  const sidePad = 14;
  // Exactly 4 columns visible on mobile/tablet; proportional on wider screens
  const visibleCols = width >= 900 ? Math.min(8, Math.max(4, Math.floor(availW / 96))) : 4;
  const colWidth = Math.floor((availW - sidePad * 2 - colGap * (visibleCols - 1)) / visibleCols);
  const tileSize = Math.min(76, Math.max(58, colWidth - 6));

  useEffect(() => {
    if (cachedLocalCategories !== null) return;
    let active = true;
    fetch(`${API_BASE_URL}/vendor/business-categories`)
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        const rows = Array.isArray(json?.data) ? json.data : [];
        if (rows.length === 0) {
          cachedLocalCategories = LOCAL_CATEGORIES;
          setCategories(LOCAL_CATEGORIES);
          setIsLoading(false);
          return;
        }

        const mapped: CategoryItem[] = rows
          .filter((c: any) => c.isActive !== false)
          .map((c: any) => {
            const name = String(c.name || '').trim();
            const fallback = LOCAL_CATEGORIES.find(
              (f) => f.name.toLowerCase() === name.toLowerCase(),
            );
            return {
              id: name,
              name,
              bgColor: c.bgColor || fallback?.bgColor || '#F8FAFC',
              imageUrl: c.imageUrl || undefined,
              emoji: c.icon || undefined,
              iconName: fallback?.iconName || 'storefront-outline',
              iconType: fallback?.iconType || 'ionicons',
              iconColor: fallback?.iconColor || '#FF3B98',
            };
          });

        const finalList = mapped.length > 0 ? mapped : LOCAL_CATEGORIES;
        cachedLocalCategories = finalList;
        setCategories(finalList);
        setIsLoading(false);
      })
      .catch(() => {
        if (!active) return;
        cachedLocalCategories = LOCAL_CATEGORIES;
        setCategories(LOCAL_CATEGORIES);
        setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Group into 2-row columns so it scrolls horizontally with 4 columns visible
  const columns: CategoryItem[][] = [];
  for (let i = 0; i < categories.length; i += 2) {
    columns.push(categories.slice(i, i + 2));
  }

  const renderTile = (cat: CategoryItem) => {
    const isSelected = selectedCategory === cat.id;
    return (
      <TouchableOpacity
        key={cat.id}
        style={[styles.categoryItem, { width: colWidth }]}
        activeOpacity={0.8}
        onPress={() => onSelectCategory(isSelected ? '' : cat.id)}
      >
        <View
          style={[
            styles.tileWrapper,
            {
              width: tileSize,
              height: tileSize,
              backgroundColor: cat.imageUrl ? '#FFFFFF' : cat.bgColor,
            },
            isSelected && styles.tileSelected,
          ]}
        >
          {cat.imageUrl ? (
            <Image
              source={{ uri: cat.imageUrl }}
              style={styles.tileImage}
              resizeMode="contain"
            />
          ) : cat.emoji ? (
            <Text style={styles.tileEmoji}>{cat.emoji}</Text>
          ) : cat.iconType === 'material' ? (
            <MaterialCommunityIcons
              name={cat.iconName as any}
              size={26}
              color={cat.iconColor}
            />
          ) : (
            <Ionicons
              name={cat.iconName as any}
              size={24}
              color={cat.iconColor}
            />
          )}
        </View>
        <Text
          style={[
            styles.categoryLabel,
            isSelected && styles.categoryLabelSelected,
          ]}
          numberOfLines={2}
        >
          {cat.name}
        </Text>
      </TouchableOpacity>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.container}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.scrollContent, { paddingHorizontal: sidePad, gap: colGap }]}
        >
          {[0, 1, 2, 3].map((colIdx) => (
            <View key={colIdx} style={styles.gridColumn}>
              {[0, 1].map((rowIdx) => (
                <View key={rowIdx} style={[styles.categoryItem, { width: colWidth }]}>
                  <View
                    style={[
                      styles.tileWrapper,
                      {
                        width: tileSize,
                        height: tileSize,
                        backgroundColor: '#F1F5F9',
                        borderColor: '#E2E8F0',
                      },
                    ]}
                  />
                  <View
                    style={{
                      width: Math.round(tileSize * 0.72),
                      height: 10,
                      borderRadius: 5,
                      backgroundColor: '#E2E8F0',
                      marginTop: 2,
                    }}
                  />
                </View>
              ))}
            </View>
          ))}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingHorizontal: sidePad, gap: colGap }]}
      >
        {columns.map((col, idx) => (
          <View key={idx} style={styles.gridColumn}>
            {col.map(renderTile)}
          </View>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
  },
  scrollContent: {
    alignItems: 'flex-start',
  },
  gridColumn: {
    gap: 12,
  },
  categoryItem: {
    alignItems: 'center',
  },
  tileWrapper: {
    width: 70,
    height: 70,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
    overflow: 'hidden',
  },
  tileImage: {
    width: 50,
    height: 50,
    borderRadius: 8,
  },
  tileEmoji: {
    fontSize: 28,
  },
  tileSelected: {
    borderColor: '#FF3B98',
    borderWidth: 2,
    transform: [{ scale: 1.04 }],
  },
  categoryLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
    textAlign: 'center',
  },
  categoryLabelSelected: {
    fontWeight: '800',
    color: '#E11D48',
  },
});
