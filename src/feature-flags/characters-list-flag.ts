import { useBooleanFlagValue } from '@openfeature/react-sdk';

// LOTR-2: the Characters list. Default off. Removal date: 2027-01-31.
export const CHARACTERS_LIST_FLAG = 'characters-list';

export const useCharactersListEnabled = (): boolean => useBooleanFlagValue(CHARACTERS_LIST_FLAG, false);
