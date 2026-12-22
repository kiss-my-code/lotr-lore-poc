import { useBooleanFlagValue } from '@openfeature/react-sdk';

// LOTR-13: the works gallery on Books and screen, and the work detail screen. Default off. Removal date: 2027-03-31.
export const WORKS_GALLERY_FLAG = 'works-gallery';

export const useWorksGalleryEnabled = (): boolean => useBooleanFlagValue(WORKS_GALLERY_FLAG, false);
