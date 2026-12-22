import * as Application from 'expo-application';
import { Platform } from 'react-native';

import { readInstallId } from '@/feature-flags/read-install-id';

jest.mock('expo-application');

test('uses the Android id on Android', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.mocked(Application.getAndroidId).mockReturnValue('android-id');

  await expect(readInstallId()).resolves.toBe('android-id');
});

test('uses the vendor id on iOS', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  jest.mocked(Application.getIosIdForVendorAsync).mockResolvedValue('vendor-id');

  await expect(readInstallId()).resolves.toBe('vendor-id');
});

test('fails when the iOS vendor id is not available', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  jest.mocked(Application.getIosIdForVendorAsync).mockResolvedValue(null);

  await expect(readInstallId()).rejects.toThrow('iOS vendor id is not available yet');
});

test('fails on platforms without an install id', async () => {
  jest.replaceProperty(Platform, 'OS', 'web');

  await expect(readInstallId()).rejects.toThrow('Install id is not supported on web');
});
