import { useBooleanFlagValue } from '@openfeature/react-sdk';

// LOTR-5: the Middle-earth theme. Default off. Removal date: 2027-03-31.
export const MIDDLE_EARTH_THEME_FLAG = 'middle-earth-theme';

export const useMiddleEarthThemeEnabled = (): boolean => useBooleanFlagValue(MIDDLE_EARTH_THEME_FLAG, false);
