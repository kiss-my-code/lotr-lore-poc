import { DatadogProvider } from '@datadog/mobile-react-native';
import { DdRumReactNavigationTracking } from '@datadog/mobile-react-navigation';
import { OpenFeatureProvider } from '@openfeature/react-sdk';
import { useFonts } from 'expo-font';
import { Stack, useNavigationContainerRef } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { useMiddleEarthThemeEnabled } from '@/feature-flags/middle-earth-theme-flag';
import { startFeatureFlags } from '@/feature-flags/start-feature-flags';
import { datadogConfiguration } from '@/observability/datadog-configuration';
import { colors, fonts } from '@/theme/theme';

// Keep the splash screen until the fonts are loaded or failed.
SplashScreen.preventAutoHideAsync();

const themedScreenOptions = {
  headerStyle: { backgroundColor: colors.parchment },
  headerTintColor: colors.ink,
  headerTitleStyle: { fontFamily: fonts.title },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.parchment },
};

function ThemedStack() {
  const themeEnabled = useMiddleEarthThemeEnabled();

  // The same tree with the flag on or off, so the navigator stays mounted when the flag changes.
  return (
    <>
      <Stack screenOptions={themeEnabled ? themedScreenOptions : undefined} />
      {/* One fixed light theme, so the status bar stays dark in the phone's dark mode too. */}
      {themeEnabled && <StatusBar style="dark" />}
    </>
  );
}

export default function RootLayout() {
  const navigationRef = useNavigationContainerRef();
  // Fonts load for every user, flag on or off. When loading fails, texts use the system font.
  const [fontsLoaded, fontError] = useFonts({
    [fonts.title]: require('../../assets/fonts/Cinzel-Bold.ttf'),
    [fonts.text]: require('../../assets/fonts/EBGaramond-Regular.ttf'),
    [fonts.textBold]: require('../../assets/fonts/EBGaramond-SemiBold.ttf'),
  });
  const fontsDone = fontsLoaded || fontError !== null;

  useEffect(() => {
    DdRumReactNavigationTracking.startTrackingViews(navigationRef);
  }, [navigationRef]);

  useEffect(() => {
    if (fontsDone) {
      SplashScreen.hideAsync();
    }
  }, [fontsDone]);

  return (
    <DatadogProvider configuration={datadogConfiguration} onInitialization={startFeatureFlags}>
      <OpenFeatureProvider>{fontsDone && <ThemedStack />}</OpenFeatureProvider>
    </DatadogProvider>
  );
}
