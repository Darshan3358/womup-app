import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { AppState, Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import { AppProvider } from './src/context/AppContext';
import { ToastProvider } from './src/context/ToastContext';
import { NotificationProvider } from './src/context/NotificationContext';
import { RootNavigator } from './src/navigation/RootNavigator';

// Lock web viewport to 100vw and prevent any horizontal scroll overflow
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const styleId = 'womup-viewport-lock';
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      html, body {
        width: 100% !important; 
        height: 100% !important;
        max-width: 100vw !important;
        overflow-x: hidden !important;
        margin: 0 !important;
        padding: 0 !important;
        position: relative !important;
      }
      #root {
        width: 100% !important;
        height: 100% !important;
        max-width: 100vw !important;
        overflow-x: hidden !important;
        display: flex !important;
        flex-direction: column !important;
      }
      /* Enable smooth scrolling and prevent scroll locking across all screens */
      .r-overflowY-136oiwf {
        -webkit-overflow-scrolling: touch !important;
        overscroll-behavior-y: contain !important;
        touch-action: pan-y !important;
      }
      * {
        box-sizing: border-box !important;
      }
    `;
    document.head.appendChild(style);
  }
}

import { ErrorBoundary } from './src/components/common/ErrorBoundary';
import { OtaProvider } from './src/context/OtaContext';
import { OtaUpdateBanner } from './src/components/common/OtaUpdateBanner';
import { extractReferralCode, getAndCacheInstallReferrer } from './src/utils/installReferrer';

export default function App() {
  React.useEffect(() => {
    getAndCacheInstallReferrer().catch(() => {});
    const handleDeepLinkUrl = (url?: string | null) => {
      const code = extractReferralCode(url);
      if (code) {
        AsyncStorage.setItem('@wormup_install_referrer', code).catch(() => {});
      }
    };
    Linking.getInitialURL().then(handleDeepLinkUrl).catch(() => {});
    const sub = Linking.addEventListener('url', (event) => handleDeepLinkUrl(event?.url));
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        getAndCacheInstallReferrer().catch(() => {});
      }
    });
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        window.history.replaceState(null, '', '/');
      } catch (e) {}
    }
    return () => {
      sub.remove();
      appStateSub.remove();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <AuthProvider>
          <AppProvider>
            <ToastProvider>
              <OtaProvider>
                <NotificationProvider>
                  <RootNavigator />
                  <OtaUpdateBanner />
                  <StatusBar style="dark" />
                </NotificationProvider>
              </OtaProvider>
            </ToastProvider>
          </AppProvider>
        </AuthProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

