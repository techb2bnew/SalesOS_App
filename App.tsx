import {
  QueryClient,
  QueryClientProvider,
  focusManager,
} from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { AppState, StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from './src/api/client';
import { AuthProvider } from './src/auth/AuthContext';
import { ConfirmHost } from './src/components/ConfirmDialog';
import { InAppBanner } from './src/components/InAppBanner';
import { setUpPush } from './src/fcm';
import { OfflineBanner } from './src/components/OfflineBanner';
import { RootNavigator } from './src/navigation/RootNavigator';
import { AppBackground, SplashOverlay } from './src/screens/SplashOverlay';

const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        // Retry a dropped connection or server error once, never a 4xx.
        retry: (count, error) =>
          count < 1 &&
          error instanceof ApiError &&
          (error.status === 0 || error.status >= 500),
      },
    },
  });

export default function App() {
  const [queryClient] = useState(createQueryClient);

  useEffect(() => setUpPush(), []);

  // Refresh stale data when the app comes back to the front.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state =>
      focusManager.setFocused(state === 'active'),
    );
    return () => subscription.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <AppBackground>
            <RootNavigator />
            <OfflineBanner />
            <InAppBanner />
            <ConfirmHost />
            <SplashOverlay />
          </AppBackground>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
