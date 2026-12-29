import React, { useEffect, useState } from 'react';
import { ImageBackground, StyleProp, View, ViewStyle } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../../services/api';

const THEME_CACHE_KEY = '@womup_app_theme_color';

export type AppThemeColor = 'PINK' | 'ORANGE';

let latestThemeColor: AppThemeColor = 'PINK';
const themeListeners = new Set<(t: AppThemeColor) => void>();

function notifyThemeListeners(next: AppThemeColor) {
  latestThemeColor = next;
  themeListeners.forEach((cb) => cb(next));
}

export function useAppThemeColor(): AppThemeColor {
  const [themeColor, setThemeColor] = useState<AppThemeColor>(latestThemeColor);

  useEffect(() => {
    let active = true;
    const listener = (next: AppThemeColor) => {
      if (active) setThemeColor(next);
    };
    themeListeners.add(listener);

    (async () => {
      try {
        const cached = await AsyncStorage.getItem(THEME_CACHE_KEY);
        if (active && (cached === 'ORANGE' || cached === 'PINK')) {
          notifyThemeListeners(cached);
        }
      } catch {}
      try {
        const res = await api.get<any>('/settings/public');
        const serverTheme = String(res?.data?.appThemeColor || '').toUpperCase();
        if (active && (serverTheme === 'ORANGE' || serverTheme === 'PINK')) {
          notifyThemeListeners(serverTheme);
          AsyncStorage.setItem(THEME_CACHE_KEY, serverTheme).catch(() => {});
        }
      } catch {}
    })();
    return () => {
      active = false;
      themeListeners.delete(listener);
    };
  }, []);

  return themeColor;
}

export function useAppThemePalette() {
  const themeColor = useAppThemeColor();
  const isOrange = themeColor === 'ORANGE';
  return {
    themeColor,
    isOrange,
    accent: isOrange ? '#FF6900' : '#F20B87',
    badgeAccent: isOrange ? '#FF6900' : '#EC4A9D',
    softBg: isOrange ? '#FCE7F3' : '#FFF1F7',
    cardBg: '#FFFFFF',
    textPrimary: isOrange ? '#171717' : '#0F172A',
    border: isOrange ? '#FED7AA' : '#FBCFE8',
  };
}

interface ThemedScreenBackgroundProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const ThemedScreenBackground: React.FC<ThemedScreenBackgroundProps> = ({
  children,
  style,
}) => {
  const themeColor = useAppThemeColor();

  if (themeColor === 'ORANGE') {
    return (
      <ImageBackground
        source={require('../../../assets/top_header_orange.png')}
        style={[{ flex: 1 }, style, { backgroundColor: 'transparent' }]}
        imageStyle={{ width: '100%', height: '100%', resizeMode: 'stretch' }}
        resizeMode="stretch"
      >
        {children}
      </ImageBackground>
    );
  }

  return <View style={[{ flex: 1 }, style]}>{children}</View>;
};
