import type { ImageRequireSource } from 'react-native';

import type { MainCharacter } from './main-character.ts';

// LOTR-11: one film portrait for each id in mainCharacters (main-characters.generated.ts).
// Their credits are in src/credits/credits.ts, with id portrait-<character id>.
export const characterPortraits: Readonly<Record<MainCharacter['id'], ImageRequireSource>> = {
  // Frodo Baggins
  '5cd99d4bde30eff6ebccfc15': require('../../assets/images/characters/5cd99d4bde30eff6ebccfc15.webp'),
  // Samwise Gamgee
  '5cd99d4bde30eff6ebccfd0d': require('../../assets/images/characters/5cd99d4bde30eff6ebccfd0d.webp'),
  // Meriadoc Brandybuck
  '5cd99d4bde30eff6ebccfc7c': require('../../assets/images/characters/5cd99d4bde30eff6ebccfc7c.webp'),
  // Peregrin Took
  '5cd99d4bde30eff6ebccfe2e': require('../../assets/images/characters/5cd99d4bde30eff6ebccfe2e.webp'),
  // Gandalf
  '5cd99d4bde30eff6ebccfea0': require('../../assets/images/characters/5cd99d4bde30eff6ebccfea0.webp'),
  // Aragorn II Elessar
  '5cd99d4bde30eff6ebccfbe6': require('../../assets/images/characters/5cd99d4bde30eff6ebccfbe6.webp'),
  // Legolas
  '5cd99d4bde30eff6ebccfd81': require('../../assets/images/characters/5cd99d4bde30eff6ebccfd81.webp'),
  // Gimli
  '5cd99d4bde30eff6ebccfd23': require('../../assets/images/characters/5cd99d4bde30eff6ebccfd23.webp'),
  // Boromir
  '5cd99d4bde30eff6ebccfc57': require('../../assets/images/characters/5cd99d4bde30eff6ebccfc57.webp'),
  // Gollum
  '5cd99d4bde30eff6ebccfe9e': require('../../assets/images/characters/5cd99d4bde30eff6ebccfe9e.webp'),
  // Saruman
  '5cd99d4bde30eff6ebccfea4': require('../../assets/images/characters/5cd99d4bde30eff6ebccfea4.webp'),
  // Sauron
  '5cd99d4bde30eff6ebccfea5': require('../../assets/images/characters/5cd99d4bde30eff6ebccfea5.webp'),
};
