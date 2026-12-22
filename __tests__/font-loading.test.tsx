import { screen } from '@testing-library/react-native';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';

import { renderApp } from '../test-utils/render-app';

jest.mock('@/feature-flags/start-feature-flags');
jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: jest.fn(),
}));
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve(true)),
  hideAsync: jest.fn(() => Promise.resolve()),
}));

beforeEach(() => {
  jest.mocked(SplashScreen.hideAsync).mockClear();
});

test('opens the app when the fonts fail to load', async () => {
  jest.mocked(useFonts).mockReturnValue([false, new Error('Font failed')]);

  await renderApp({ flags: { 'middle-earth-theme': true } });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(SplashScreen.hideAsync).toHaveBeenCalled();
});

test('waits for the fonts before showing the screen', async () => {
  jest.mocked(useFonts).mockReturnValue([false, null]);

  await renderApp({ flags: { 'middle-earth-theme': true } });

  expect(screen.queryByText('Middle-earth Lore')).not.toBeOnTheScreen();
  expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
});
