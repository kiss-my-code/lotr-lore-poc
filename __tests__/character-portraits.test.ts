import { characterPortraits } from '@/lore/character-portraits';
import { mainCharacters } from '@/lore/main-characters.generated';

test.each(mainCharacters.map((character) => [character.name, character.id]))('%s has a portrait', (_name, id) => {
  expect(characterPortraits[id]).toBeDefined();
});

test('has no portrait for an id that is not a main character', () => {
  expect(Object.keys(characterPortraits).sort()).toEqual(mainCharacters.map((character) => character.id).sort());
});
