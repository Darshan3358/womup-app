import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Image,
  StyleSheet,
  Pressable,
  StatusBar,
  Animated,
  Platform,
  Linking,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { StorageService } from '../services/storageService';
import { api } from '../services/api';
import { extractReferralCode, getAndCacheInstallReferrer } from '../utils/installReferrer';

const THEME_CACHE_KEY = '@womup_app_theme_color';

export const S01_SplashScreen: React.FC = () => {
  const { setActiveScreen } = useApp();
  const { isAuthenticated, isLoading } = useAuth();
  const [themeColor, setThemeColor] = useState<'PINK' | 'ORANGE'>('PINK');

  const setActiveScreenRef = useRef(setActiveScreen);
  setActiveScreenRef.current = setActiveScreen;

  const authStateRef = useRef({ isAuthenticated, isLoading });
  authStateRef.current = { isAuthenticated, isLoading };

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasNavigatedRef = useRef<boolean>(false);

  // Smooth animation values to prevent any flash or abrupt jump
  const contentFade = useRef(new Animated.Value(0.95)).current;

  const navigateNext = async () => {
    if (hasNavigatedRef.current) return;
    hasNavigatedRef.current = true;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (setActiveScreenRef.current) {
      try {
        const isOnboardingDone = await StorageService.getItem<boolean>(
          StorageService.KEYS.ONBOARDING_DONE,
          false
        );

        if (authStateRef.current.isAuthenticated) {
          setActiveScreenRef.current('Blinkit_Home');
        } else {
          // Capture Auto-Sponsor from deep link or Play Install Referrer, then open Registration directly
          const initialUrl = await Linking.getInitialURL().catch(() => null);
          const deepLinkCode = extractReferralCode(initialUrl);
          if (deepLinkCode) {
            await getAndCacheInstallReferrer().catch(() => null);
          } else {
            for (let attempt = 0; attempt < 3; attempt++) {
              const refCode = await getAndCacheInstallReferrer(attempt > 0).catch(() => null);
              if (refCode) break;
              if (attempt < 2) {
                await new Promise((r) => setTimeout(r, 900));
              }
            }
          }
          setActiveScreenRef.current('C08_CreateAccount');
        }
      } catch (e) {
        setActiveScreenRef.current('C02_Onboarding1');
      }
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const cached = await AsyncStorage.getItem(THEME_CACHE_KEY);
        if (active && (cached === 'ORANGE' || cached === 'PINK')) {
          setThemeColor(cached);
        }
      } catch {}
      try {
        const res = await api.get<any>('/settings/public');
        const serverTheme = String(res?.data?.appThemeColor || '').toUpperCase();
        if (active && (serverTheme === 'ORANGE' || serverTheme === 'PINK')) {
          setThemeColor(serverTheme);
          AsyncStorage.setItem(THEME_CACHE_KEY, serverTheme).catch(() => {});
        }
      } catch {}
    })();

    // Smooth initial stabilization
    Animated.timing(contentFade, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();

    // 1.6-second balanced splash display
    timerRef.current = setTimeout(() => {
      navigateNext();
    }, 1600);

    return () => {
      active = false;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const isOrange = themeColor === 'ORANGE';
  const splashSource = isOrange
    ? require('../../assets/splash_orange.png')
    : require('../../assets/splash_pink.png');
  const bgColor = isOrange ? '#FFF3E6' : '#FED2EB';

  return (
    <Pressable onPress={navigateNext} style={[styles.container, { backgroundColor: bgColor }]}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={bgColor}
        translucent={Platform.OS === 'android'}
      />

      <Animated.View style={[styles.contentWrapper, { opacity: contentFade }]}>
        <Image
          source={splashSource}
          style={styles.fullSplashImage}
          resizeMode="cover"
        />
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FED2EB',
    width: '100%',
    height: '100%',
  },
  contentWrapper: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  fullSplashImage: {
    width: '100%',
    height: '100%',
  },
    backgroundColor: '#FED2EB',
  },
  centerLogoContainer: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 20,
  },
  logoImage: {
    alignSelf: 'center',
  },
  bottomIllustrationContainer: {
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  illustrationImage: {
    width: '100%',
    height: '100%',
    maxWidth: 440,
  },
});
