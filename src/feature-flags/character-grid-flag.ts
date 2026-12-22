import { useBooleanFlagValue } from '@openfeature/react-sdk';

// LOTR-11: the Characters screen as a grid of portrait cards. Default off. Removal date: 2027-03-31.
export const CHARACTER_GRID_FLAG = 'character-grid';

export const useCharacterGridEnabled = (): boolean => useBooleanFlagValue(CHARACTER_GRID_FLAG, false);
