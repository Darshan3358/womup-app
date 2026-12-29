import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
} from 'react-native';
import { COLORS } from '../../theme/colors';
import { TYPOGRAPHY } from '../../theme/typography';
import { BlinkitHeader } from '../../components/common/BlinkitHeader';
import { ThemedScreenBackground } from '../../components/common/ThemedScreenBackground';
import { FloatingCartPill } from '../../components/common/FloatingCartPill';
import { useApp } from '../../context/AppContext';
import { API_BASE_URL } from '../../services/api';
import {
  MAIN_CATEGORY_GRID,
  SNACKS_DRINKS_GRID,
  BEAUTY_GRID,
  HOUSEHOLD_GRID,
  LIFESTYLE_PICKS,
  BlinkitIconTile,
  resolveCategoryGroup,
} from '../../data/blinkitData';

interface RemoteSection {
  id: string;
  title: string;
  subtitle: string;
  isActive: boolean;
  items: {
    id: string;
    title: string;
    imageUrl?: string;
    bgColor?: string;
    isActive?: boolean;
  }[];
}

const DEFAULT_FALLBACK_TILES: BlinkitIconTile[] = [
  ...MAIN_CATEGORY_GRID,
  ...SNACKS_DRINKS_GRID,
  ...BEAUTY_GRID,
  ...HOUSEHOLD_GRID,
  ...LIFESTYLE_PICKS,
];

let cachedSections: RemoteSection[] | null = null;

export const BlinkitCategoriesScreen: React.FC = () => {
  const {
    navigateToProductListing,
  } = useApp();
  const [remoteSections, setRemoteSections] = useState<RemoteSection[] | null>(cachedSections);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE_URL}/category-sections`)
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        if (json?.success && Array.isArray(json?.data) && json.data.length > 0) {
          cachedSections = json.data;
          setRemoteSections(json.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleTilePress = (tile: BlinkitIconTile) => {
    const categoryIds = resolveCategoryGroup(tile.id, tile.title);
    navigateToProductListing(tile.title, categoryIds);
  };

  const renderSection = (title: string, subtitle: string, items: BlinkitIconTile[]) => (
    <View key={title} style={styles.sectionBlock}>
      <Text style={[TYPOGRAPHY.headingLg, styles.sectionTitle]}>{title}</Text>
      <Text style={[TYPOGRAPHY.bodySm, styles.sectionSubtitle]}>{subtitle}</Text>
      <View style={styles.gridContainer}>
        {items.map((tile) => (
          <TouchableOpacity
            key={tile.id}
            activeOpacity={0.75}
            onPress={() => handleTilePress(tile)}
            style={styles.tileItem}
          >
            <View style={[styles.iconBox, { backgroundColor: tile.bgColor || '#f0f7f0' }]}>
              <Image
                source={tile.imageUrl ? { uri: tile.imageUrl } : tile.localImage}
                style={styles.tileImage}
                resizeMode="contain"
              />
            </View>
            <Text style={[TYPOGRAPHY.bodySmBold, styles.tileTitle]} numberOfLines={2}>
              {tile.title}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const sectionsToRender =
    remoteSections && remoteSections.length > 0
      ? remoteSections
          .filter((s) => s.isActive !== false)
          .map((s) => ({
            title: s.title,
            subtitle: s.subtitle,
            items: (s.items || [])
              .filter((it) => it.isActive !== false)
              .map((it) => {
                const fallback = DEFAULT_FALLBACK_TILES.find(
                  (f) => f.title.toLowerCase() === String(it.title || '').toLowerCase(),
                );
                return {
                  id: it.id,
                  title: it.title,
                  bgColor: it.bgColor || fallback?.bgColor || '#F4F4FC',
                  imageUrl: it.imageUrl || undefined,
                  localImage: fallback?.localImage,
                } as BlinkitIconTile;
              }),
          }))
      : [
          { title: 'Grocery & Kitchen', subtitle: 'Fresh essentials delivered to your doorstep', items: MAIN_CATEGORY_GRID },
          { title: 'Snacks & Drinks', subtitle: 'Munchies, cold beverages & sweets', items: SNACKS_DRINKS_GRID },
          { title: 'Beauty & Personal Care', subtitle: 'Skincare, haircare & hygiene favorites', items: BEAUTY_GRID },
          { title: 'Household Essentials', subtitle: 'Home, kitchen & cleaning supplies', items: HOUSEHOLD_GRID },
          { title: 'Picks for Your Lifestyle', subtitle: 'Specialty curated categories', items: LIFESTYLE_PICKS },
        ];

  return (
    <ThemedScreenBackground style={styles.container}>
      {/* Pinned Gradient Header with Search */}
      <BlinkitHeader
        variant="gradient"
        etaLabel="Standard"
        etaTime="Doorstep Delivery"
        searchPlaceholder='Search "atta, dal, snacks, milk"'
        showCategoryTabs={false}
      />

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {sectionsToRender.map((sec) => renderSection(sec.title, sec.subtitle, sec.items))}

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Floating View Cart pill above bottom navigation */}
      <FloatingCartPill bottomOffset={84} />
    </ThemedScreenBackground>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
    minHeight: 0,
  },
  scrollView: {
    flex: 1,
    width: '100%',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 110,
  },
  sectionBlock: {
    marginBottom: 24,
  },
  sectionTitle: {
    color: COLORS.navy,
    fontWeight: '700',
    marginBottom: 4,
  },
  sectionSubtitle: {
    color: COLORS.textMuted,
    marginBottom: 14,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  tileItem: {
    width: '23%',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconBox: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  tileImage: {
    width: '82%',
    height: '82%',
    resizeMode: 'contain',
  },
  tileTitle: {
    textAlign: 'center',
    marginTop: 6,
    color: COLORS.textPrimary,
    fontSize: 11,
    lineHeight: 14,
  },
});
