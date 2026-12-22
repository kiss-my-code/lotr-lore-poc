import * as Application from 'expo-application';
import { Platform } from 'react-native';

export const readInstallId = async (): Promise<string> => {
  if (Platform.OS === 'android') {
    return Application.getAndroidId();
  }
  if (Platform.OS === 'ios') {
    const vendorId = await Application.getIosIdForVendorAsync();
    if (vendorId === null) {
      throw new Error('iOS vendor id is not available yet');
    }
    return vendorId;
  }
  throw new Error(`Install id is not supported on ${Platform.OS}`);
};
