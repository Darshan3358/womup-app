import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { API_BASE_URL } from '../../services/api';
import { useAppThemePalette } from './ThemedScreenBackground';

export interface WomupCategoryItem {
  id: string;
  name: string;
  slug?: string;
  bgColor: string;
  imageUrl?: string;
  localImage?: any;
}

export const CATEGORIES_DATA: WomupCategoryItem[] = [
  {
    id: 'c1',
    name: 'Vegetables &\nFruits',
    bgColor: '#ECF6F8',
    localImage: require('../../../assets/categories/vegetables_fruits.png'),
  },
  {
    id: 'c2',
    name: 'Chips &\nNamkeen',
    bgColor: '#FBF6F0',
    localImage: require('../../../assets/categories/chips_namkeen.png'),
  },
  {
    id: 'c3',
    name: 'Dairy, Bread\n& ...',
    bgColor: '#F4F4FC',
    localImage: require('../../../assets/categories/dairy_bread.png'),
  },
  {
    id: 'c4',
    name: 'Oil, Ghee &\nMasala',
    bgColor: '#FEF7ED',
    localImage: require('../../../assets/categories/oil_ghee_masala.png'),
  },
  {
    id: 'c5',
    name: 'Bakery &\nBiscuits',
    bgColor: '#F7F1FB',
    localImage: require('../../../assets/categories/bakery_biscuits.png'),
  },
  {
    id: 'c6',
    name: 'Drinks &\nJuices',
    bgColor: '#FBF0F4',
    localImage: require('../../../assets/categories/drinks_juices.png'),
  },
  {
    id: 'c7',
    name: 'Household\nEssentials',
    bgColor: '#E8F2FB',
    localImage: require('../../../assets/categories/household_essentials.png'),
  },
  {
    id: 'c8',
    name: 'Personal\nCare',
    bgColor: '#F4EFFB',
    localImage: require('../../../assets/categories/personal_care.png'),
  },
  {
    id: 'c9',
    name: 'Baby\nCare',
    bgColor: '#F4F0FE',
    localImage: require('../../../assets/categories/baby_care.png'),
  },
  {
    id: 'c12',
    name: 'More',
    bgColor: '#FBF0F8',
    localImage: require('../../../assets/categories/more.png'),
  },
];

export const ALL_CATEGORIES_DATA: WomupCategoryItem[] = [
  ...CATEGORIES_DATA.slice(0, 9),
  {
    id: 'c10',
    name: 'Pet\nCare',
    bgColor: '#EFF9F6',
    localImage: require('../../../assets/cat_10_trans.png'),
  },
  {
    id: 'c11',
    name: 'Frozen\nFoods',
    bgColor: '#EAF1FD',
    localImage: require('../../../assets/cat_11_trans.png'),
  },
  CATEGORIES_DATA[9], // More
];

interface WomupCategoryGridProps {
  onSelectCategory: (name: string, id: string) => void;
  onViewAll?: () => void;
}

const WomupCategoryGridComponent: React.FC<WomupCategoryGridProps> = ({
  onSelectCategory,
  onViewAll,
}) => {
  const { width } = useWindowDimensions();
  const { isOrange, accent } = useAppThemePalette();
  const [liveCategories, setLiveCategories] = useState<WomupCategoryItem[]>(CATEGORIES_DATA);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE_URL}/categories`)
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        const rows = Array.isArray(json) ? json : (json?.data || json?.categories || []);
        if (!Array.isArray(rows) || rows.length === 0) return;

        // Update matching Shop-by-Category tiles with Admin-managed imageUrl/bgColor/name
        const updated = CATEGORIES_DATA.map((def) => {
          const cleanDefName = def.name.replace('\n', ' ').trim().toLowerCase();
          const match = rows.find((c: any) => {
            const cName = String(c.name || '').trim().toLowerCase();
            const cSlug = String(c.slug || '').trim().toLowerCase();
            return (
              cName === cleanDefName ||
              (def.id === 'c3' && cSlug === 'dairy-bread-eggs') ||
              (def.id === 'c12' && cSlug === 'more')
            );
          });
          if (!match) return def;
          return {
            ...def,
            id: String(match.id || match._id || def.id),
            slug: match.slug,
            bgColor: match.bgColor || def.bgColor,
            imageUrl: match.imageUrl || match.image || undefined,
          };
        });
        setLiveCategories(updated);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const containerWidth = Math.min(width - 24, 1400);

  // Exactly 5 columns x 2 rows (9 categories + 1 More = 10 items)
  const isSmall = width < 480;
  // Inside white card padding (24 total horizontal padding inside containerWidth)
  const innerWidth = containerWidth - 24;
  const gap = isSmall ? 6 : 8;
  const cardWidth = Math.floor((innerWidth - 4 * gap) / 5);

  return (
    <View style={styles.sectionContainer}>
      <View style={styles.cardContainer}>
        {/* Header Row with Pink Bag Icon */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeftGroup}>
            <View style={[styles.headerBagBadge, isOrange && { backgroundColor: '#FF6900' }]}>
              <Ionicons name="bag-handle" size={15} color="#FFFFFF" />
            </View>
            <Text style={styles.sectionTitle}>Shop by Category</Text>
          </View>
          <TouchableOpacity activeOpacity={0.8} onPress={onViewAll} style={styles.viewAllRow}>
            <Text style={[styles.viewAllText, isOrange && { color: accent }]}>View All →</Text>
          </TouchableOpacity>
        </View>

        {/* Grid: 5 columns x 2 rows = 10 items */}
        <View style={styles.gridContainer}>
          {liveCategories.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              activeOpacity={0.85}
              onPress={() => {
                if (cat.id === 'c12' || cat.slug === 'more' || cat.name.toLowerCase().includes('more')) {
                  if (onViewAll) {
                    onViewAll();
                  } else {
                    onSelectCategory(cat.name.replace('\n', ' '), cat.id);
                  }
                } else {
                  onSelectCategory(cat.name.replace('\n', ' '), cat.id);
                }
              }}
              style={[
                styles.card,
                {
                  width: cardWidth,
                  height: Math.round(cardWidth * 1.22),
                  backgroundColor: cat.bgColor,
                  paddingVertical: isSmall ? 6 : 8,
                  paddingHorizontal: 2,
                  borderRadius: isSmall ? 12 : 14,
                  marginBottom: gap,
                },
              ]}
              accessibilityLabel={cat.name.replace('\n', ' ')}
            >
              <Image
                source={
                  cat.id === 'c12' || cat.slug === 'more' || cat.name.toLowerCase().trim() === 'more'
                    ? isOrange
                      ? require('../../../assets/categories/more_orange.png')
                      : require('../../../assets/categories/more_pink.png')
                    : cat.imageUrl
                    ? { uri: cat.imageUrl }
                    : cat.localImage
                }
                style={[
                  styles.categoryImage,
                  {
                    width: cat.id === 'c12' || cat.slug === 'more' ? Math.round(cardWidth * 0.38) : Math.round(cardWidth * 0.70),
                    height: cat.id === 'c12' || cat.slug === 'more' ? Math.round(cardWidth * 0.38) : Math.round(cardWidth * 0.58),
                    marginBottom: isSmall ? 3 : 5,
                  },
                ]}
                resizeMode="contain"
              />

              <Text
                style={[
                  styles.categoryName,
                  isSmall && { fontSize: 9.5, lineHeight: 11.5 },
                ]}
                numberOfLines={2}
              >
                {cat.name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  sectionContainer: {
    maxWidth: 1440,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 12,
    marginTop: 10,
    marginBottom: 4,
    overflow: 'hidden',
  },
  cardContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F3E8FF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerBagBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#E11D88',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: -0.2,
  },
  viewAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#E11D88',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    width: '100%',
    maxWidth: '100%',
  },
  card: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreIconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  categoryImage: {
    backgroundColor: 'transparent',
  },
  categoryName: {
    fontSize: 10,
    fontWeight: '600',
    color: '#111827',
    textAlign: 'center',
    lineHeight: 12.5,
  },
});

export const WomupCategoryGrid = React.memo(WomupCategoryGridComponent);
