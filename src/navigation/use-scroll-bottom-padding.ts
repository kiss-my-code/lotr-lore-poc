import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// LOTR-20: React Native draws Android apps edge to edge, and contentInsetAdjustmentBehavior only works on iOS,
// so on Android the bottom inset is added to the padding to keep the last line above the navigation bar.
export function useScrollBottomPadding(padding: number): number {
  const { bottom } = useSafeAreaInsets();

  return Platform.OS === 'android' ? padding + bottom : padding;
}
