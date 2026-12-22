import type { ImageRequireSource } from 'react-native';

import type { MiddleEarthWork } from './middle-earth-works';

// LOTR-13: the first edition cover of each book, and the poster of each movie and of the TV show, ratio 2:3.
// Credited in src/credits/credits.ts with the id cover-<work id>.
export const workCovers: Readonly<Record<MiddleEarthWork['id'], ImageRequireSource>> = {
  'the-hobbit': require('../../assets/images/works/the-hobbit.webp'),
  'the-fellowship-of-the-ring': require('../../assets/images/works/the-fellowship-of-the-ring.webp'),
  'the-two-towers': require('../../assets/images/works/the-two-towers.webp'),
  'the-return-of-the-king': require('../../assets/images/works/the-return-of-the-king.webp'),
  'the-fellowship-of-the-ring-movie': require('../../assets/images/works/the-fellowship-of-the-ring-movie.webp'),
  'the-two-towers-movie': require('../../assets/images/works/the-two-towers-movie.webp'),
  'the-return-of-the-king-movie': require('../../assets/images/works/the-return-of-the-king-movie.webp'),
  'an-unexpected-journey': require('../../assets/images/works/an-unexpected-journey.webp'),
  'the-desolation-of-smaug': require('../../assets/images/works/the-desolation-of-smaug.webp'),
  'the-battle-of-the-five-armies': require('../../assets/images/works/the-battle-of-the-five-armies.webp'),
  'the-rings-of-power': require('../../assets/images/works/the-rings-of-power.webp'),
};
