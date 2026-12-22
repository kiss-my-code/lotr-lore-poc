import { useBooleanFlagValue } from '@openfeature/react-sdk';

// LOTR-3: the Books and screen list. Default off. Removal date: 2027-01-31.
export const MEDIA_LIBRARY_FLAG = 'media-library';

export const useMediaLibraryEnabled = (): boolean => useBooleanFlagValue(MEDIA_LIBRARY_FLAG, false);
