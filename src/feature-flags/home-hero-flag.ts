import { useBooleanFlagValue } from '@openfeature/react-sdk';

// LOTR-10: the home screen with the hero image and cards. Default off. Removal date: 2027-03-31.
export const HOME_HERO_FLAG = 'home-hero';

export const useHomeHeroEnabled = (): boolean => useBooleanFlagValue(HOME_HERO_FLAG, false);
