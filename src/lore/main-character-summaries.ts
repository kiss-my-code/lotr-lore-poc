import type { MainCharacter } from './main-character.ts';

// Draft summaries, one for each id in mainCharacters (main-characters.generated.ts).
// The Assigned Engineer approves the wording in the PR review.
export const characterSummaries: Readonly<Record<MainCharacter['id'], string>> = {
  // Frodo Baggins
  '5cd99d4bde30eff6ebccfc15':
    'Frodo is a hobbit of the Shire who inherits the One Ring from his older cousin Bilbo. He agrees to carry the Ring to Mordor so that it can be destroyed in the fires of Mount Doom. The long journey wears him down in body and mind.',
  // Samwise Gamgee
  '5cd99d4bde30eff6ebccfd0d':
    'Sam is a hobbit gardener who travels with Frodo from the Shire all the way to Mount Doom. He looks after Frodo, carries him when he can no longer walk, and briefly bears the Ring himself. After the quest he returns home, marries and becomes mayor of the Shire.',
  // Meriadoc Brandybuck
  '5cd99d4bde30eff6ebccfc7c':
    'Merry is a hobbit of Buckland and one of Frodo\'s closest friends. He joins the Fellowship, later serves the King of Rohan, and helps defeat the leader of the Ringwraiths in battle.',
  // Peregrin Took
  '5cd99d4bde30eff6ebccfe2e':
    'Pippin is the youngest hobbit of the Fellowship and a close friend of Merry and Frodo. His curiosity often gets him into trouble, but he grows brave during the war. He serves as a guard of the citadel of Minas Tirith and fights at the Black Gate.',
  // Gandalf
  '5cd99d4bde30eff6ebccfea0':
    'Gandalf is a wizard, one of the Maiar sent to Middle-earth to help its peoples resist Sauron. He guides the Fellowship, falls while fighting a Balrog in Moria, and returns as Gandalf the White. He leads the defense of the West until Sauron is defeated.',
  // Aragorn II Elessar
  '5cd99d4bde30eff6ebccfbe6':
    'Aragorn is a Ranger of the North and the heir of Isildur and of the ancient line of kings. He guides the hobbits, leads the Fellowship after Gandalf falls, and fights in the great battles of the war. After Sauron\'s defeat he is crowned King Elessar of Gondor and Arnor.',
  // Legolas
  '5cd99d4bde30eff6ebccfd81':
    'Legolas is an elf of the Woodland Realm in Mirkwood and the son of its king, Thranduil. He represents the elves in the Fellowship and is a skilled archer with keen sight. Despite the old distrust between their peoples, he becomes a close friend of Gimli.',
  // Gimli
  '5cd99d4bde30eff6ebccfd23':
    'Gimli is a dwarf warrior and the son of Gloin, and he represents the dwarves in the Fellowship. He fights with an axe at Helm\'s Deep and in the later battles of the war. His friendship with Legolas grows into one of the strongest bonds of the quest.',
  // Boromir
  '5cd99d4bde30eff6ebccfc57':
    'Boromir is the elder son of Denethor, the Steward of Gondor, and a proud and capable soldier. He joins the Fellowship but is tempted by the Ring and tries to take it from Frodo. He regrets it at once and dies defending Merry and Pippin from orcs.',
  // Gollum
  '5cd99d4bde30eff6ebccfe9e':
    'Gollum was once a river hobbit named Smeagol, who killed a friend to take the Ring and was twisted by it over centuries. He follows the Ring for years and later guides Frodo and Sam toward Mordor. At Mount Doom he seizes the Ring and falls with it into the fire.',
  // Saruman
  '5cd99d4bde30eff6ebccfea4':
    'Saruman is a wizard, one of the Maiar, and at first the head of the order that opposes Sauron. From his tower of Orthanc in Isengard he turns to his own pursuit of power and builds an army of orcs. He is defeated by the Ents and later dies in the Shire.',
  // Sauron
  '5cd99d4bde30eff6ebccfea5':
    'Sauron is one of the Maiar and the Dark Lord of Mordor, who forged the One Ring to control the other Rings of Power. His strength is bound to the Ring, so he seeks it throughout the war. When the Ring is destroyed at Mount Doom, his power is broken for good.',
};
