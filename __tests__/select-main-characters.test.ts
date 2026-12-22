import { selectMainCharacters, type TheOneApiCharacterResponse } from '@/lore/select-main-characters';

import fixture from './fixtures/the-one-api-characters.json';

const response: TheOneApiCharacterResponse = fixture;

const withCharacter = (name: string, change: Record<string, unknown>) => ({
  ...response,
  docs: response.docs.map((character) => (character.name === name ? { ...character, ...change } : character)),
});

const withoutField = (name: string, field: string) => ({
  ...response,
  docs: response.docs.map((character) =>
    character.name === name
      ? Object.fromEntries(Object.entries(character).filter(([key]) => key !== field))
      : character,
  ),
});

test('selects the 12 main characters in order, with id, name and race', () => {
  expect(selectMainCharacters(response)).toEqual([
    { id: '5cd99d4bde30eff6ebccfc15', name: 'Frodo Baggins', race: 'Hobbit' },
    { id: '5cd99d4bde30eff6ebccfd0d', name: 'Samwise Gamgee', race: 'Hobbit' },
    { id: '5cd99d4bde30eff6ebccfc7c', name: 'Meriadoc Brandybuck', race: 'Hobbit' },
    { id: '5cd99d4bde30eff6ebccfe2e', name: 'Peregrin Took', race: 'Hobbit' },
    { id: '5cd99d4bde30eff6ebccfea0', name: 'Gandalf', race: 'Maiar' },
    { id: '5cd99d4bde30eff6ebccfbe6', name: 'Aragorn II Elessar', race: 'Human' },
    { id: '5cd99d4bde30eff6ebccfd81', name: 'Legolas', race: 'Elf' },
    { id: '5cd99d4bde30eff6ebccfd23', name: 'Gimli', race: 'Dwarf' },
    { id: '5cd99d4bde30eff6ebccfc57', name: 'Boromir', race: 'Human' },
    { id: '5cd99d4bde30eff6ebccfe9e', name: 'Gollum', race: 'Hobbit' },
    { id: '5cd99d4bde30eff6ebccfea4', name: 'Saruman', race: 'Maiar' },
    { id: '5cd99d4bde30eff6ebccfea5', name: 'Sauron', race: 'Maiar' },
  ]);
});

test('fails when the response has more pages', () => {
  expect(() => selectMainCharacters({ ...response, total: response.docs.length + 1 })).toThrow(
    'The API has 17 characters but sent 16: the response has more pages',
  );
});

test('fails when a name matches no API character', () => {
  expect(() => selectMainCharacters(withCharacter('Gimli', { name: 'Gimli son of Glóin' }))).toThrow(
    'Expected one API character named "Gimli", found 0',
  );
});

test('fails when a name matches more than one API character', () => {
  expect(() => selectMainCharacters(withCharacter('Aragorn I', { name: 'Aragorn II Elessar' }))).toThrow(
    'Expected one API character named "Aragorn II Elessar", found 2',
  );
});

test('fails when a main character has an empty race', () => {
  expect(() => selectMainCharacters(withCharacter('Legolas', { race: '' }))).toThrow(
    'The API character "Legolas" has no race',
  );
  expect(() => selectMainCharacters(withCharacter('Legolas', { race: '  ' }))).toThrow(
    'The API character "Legolas" has no race',
  );
  expect(() => selectMainCharacters(withCharacter('Legolas', { race: null }))).toThrow(
    'The API character "Legolas" has no race',
  );
  expect(() => selectMainCharacters(withoutField('Legolas', 'race'))).toThrow(
    'The API character "Legolas" has no race',
  );
});

test('fails when a main character has the race NaN', () => {
  expect(() => selectMainCharacters(withCharacter('Gollum', { race: 'NaN' }))).toThrow(
    'The API character "Gollum" has no race',
  );
  expect(() => selectMainCharacters(withCharacter('Gollum', { race: ' NaN ' }))).toThrow(
    'The API character "Gollum" has no race',
  );
});

test('fails when a main character has a race that is not text', () => {
  expect(() => selectMainCharacters(withCharacter('Gollum', { race: 42 }))).toThrow(
    'The API character "Gollum" has a race that is not text',
  );
});

test('fails when a main character has an empty or missing _id', () => {
  expect(() => selectMainCharacters(withCharacter('Boromir', { _id: '' }))).toThrow(
    'The API character "Boromir" has no _id',
  );
  expect(() => selectMainCharacters(withoutField('Boromir', '_id'))).toThrow(
    'The API character "Boromir" has no _id',
  );
});

test('fails when total is missing or not a number', () => {
  const { docs } = response;
  expect(() => selectMainCharacters({ docs })).toThrow('The One API answer has no total number of characters');
  expect(() => selectMainCharacters({ docs, total: '16' })).toThrow(
    'The One API answer has no total number of characters',
  );
});

test('fails when the answer is not a JSON object', () => {
  expect(() => selectMainCharacters(null)).toThrow('The One API answer is not a JSON object');
  expect(() => selectMainCharacters([])).toThrow('The One API answer is not a JSON object');
});

test('fails when docs is missing or not a list', () => {
  expect(() => selectMainCharacters({ total: 16 })).toThrow('The One API answer has no docs list');
  expect(() => selectMainCharacters({ docs: {}, total: 16 })).toThrow('The One API answer has no docs list');
});

test('fails when an entry in docs is not a character with a name', () => {
  expect(() => selectMainCharacters({ ...response, docs: [...response.docs, null] })).toThrow(
    'The One API answer has an entry with no name at docs[16]',
  );
  expect(() => selectMainCharacters(withoutField('Andvír', 'name'))).toThrow(
    'The One API answer has an entry with no name at docs[15]',
  );
});
