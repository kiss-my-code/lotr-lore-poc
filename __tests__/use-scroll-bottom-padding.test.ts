import { renderHook } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { useScrollBottomPadding } from '@/navigation/use-scroll-bottom-padding';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context/jest/mock').default,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 48, left: 0 }),
}));

afterEach(() => {
  jest.restoreAllMocks();
});

test('adds the bottom inset to the padding on Android', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');

  expect((await renderHook(() => useScrollBottomPadding(16))).result.current).toBe(64);
});

test('keeps the padding unchanged on iOS', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');

  expect((await renderHook(() => useScrollBottomPadding(16))).result.current).toBe(16);
});
