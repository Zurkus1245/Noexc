import {
  GolosText_400Regular,
  GolosText_500Medium,
  GolosText_600SemiBold,
  GolosText_700Bold,
} from '@expo-google-fonts/golos-text';
import { Oswald_600SemiBold } from '@expo-google-fonts/oswald';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { STATUS_BAR_STYLE } from '@noexcuse/ui';
import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { OfflineReads } from '../src/features/offline/components/OfflineReads';
import { OutboxSender } from '../src/features/offline/components/OutboxSender';
import { ApiProvider } from '../src/shared/api/api-context';
import { StaleDataBanner } from '../src/shared/components/StaleDataBanner';
import { queryClient } from '../src/shared/query/query-client';
import { hydrateSession } from '../src/shared/session/session-store';
import { navigationTheme } from '../src/shared/theme/navigation-theme';

// The family names here are the ones `fonts` in @noexcuse/ui refers to (ADR 0013).
const BRAND_FONTS = {
  GolosText_400Regular,
  GolosText_500Medium,
  GolosText_600SemiBold,
  GolosText_700Bold,
  Oswald_600SemiBold,
};

export default function RootLayout() {
  // A font that fails to load falls back to the system font: the app stays usable, so only loading blocks.
  const [fontsLoaded, fontError] = useFonts(BRAND_FONTS);
  useEffect(() => {
    void hydrateSession();
  }, []);

  if (!fontsLoaded && fontError === null) return null;
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ApiProvider>
          <ThemeProvider value={navigationTheme}>
            <StatusBar style={STATUS_BAR_STYLE} />
            <OfflineReads />
            <OutboxSender />
            <StaleDataBanner />
            {/* Measures its own insets: under the banner the screens no longer touch the status bar. */}
            <SafeAreaProvider>
              <Stack screenOptions={{ headerShown: false }} />
            </SafeAreaProvider>
          </ThemeProvider>
        </ApiProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
