import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const repoRoot = join(__dirname, '..');

type SplashScreenOptions = Record<string, unknown>;
type PluginEntry = string | [string, SplashScreenOptions];

const { expo } = JSON.parse(readFileSync(join(repoRoot, 'app.json'), 'utf8')) as {
  expo: {
    icon: string;
    ios: { icon: string };
    android: {
      adaptiveIcon: {
        backgroundColor: string;
        foregroundImage: string;
        backgroundImage: string;
        monochromeImage: string;
      };
    };
    web: { favicon: string };
    plugins: PluginEntry[];
  };
};

const splashScreenEntry = expo.plugins.find(
  (plugin): plugin is [string, SplashScreenOptions] => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen',
);
const splashScreen = splashScreenEntry?.[1] ?? {};

// LOTR-9: the gold ring on dark ink, from assets/images/app-icon/.
test('uses the app icon for the app and for iOS', () => {
  expect(expo.icon).toBe('./assets/images/app-icon/icon.png');
  expect(expo.ios.icon).toBe('./assets/images/app-icon/icon.png');
});

test('uses the app icon files for the Android adaptive icon', () => {
  expect(expo.android.adaptiveIcon).toEqual({
    backgroundColor: '#2B2118',
    foregroundImage: './assets/images/app-icon/android-icon-foreground.png',
    backgroundImage: './assets/images/app-icon/android-icon-background.png',
    monochromeImage: './assets/images/app-icon/android-icon-monochrome.png',
  });
});

test('uses the app icon favicon on the web', () => {
  expect(expo.web.favicon).toBe('./assets/images/app-icon/favicon.png');
});

test('shows the gold ring on dark ink in the splash screen', () => {
  expect(splashScreenEntry).toBeDefined();
  expect(splashScreen.image).toBe('./assets/images/app-icon/splash-icon.png');
  expect(splashScreen.backgroundColor).toBe('#2B2118');
  expect(splashScreen.imageWidth).toBe(120);
});

test('has no dark block in the splash screen, so dark mode shows the same background', () => {
  expect(splashScreen).not.toHaveProperty('dark');
});

test('points only to image files that exist', () => {
  const imagePaths = [
    expo.icon,
    expo.ios.icon,
    expo.android.adaptiveIcon.foregroundImage,
    expo.android.adaptiveIcon.backgroundImage,
    expo.android.adaptiveIcon.monochromeImage,
    expo.web.favicon,
    splashScreen.image as string,
  ];
  expect(imagePaths.filter((path) => !existsSync(join(repoRoot, path)))).toEqual([]);
});
