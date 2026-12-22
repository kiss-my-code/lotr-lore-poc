import type { MainCharacter } from './main-character.ts';

export type TheOneApiCharacter = {
  _id: string;
  name: string;
  race: string | null;
};

export type TheOneApiCharacterResponse = {
  docs: readonly TheOneApiCharacter[];
  total: number;
};

export const mainCharacterNames: readonly string[] = [
  'Frodo Baggins',
  'Samwise Gamgee',
  'Meriadoc Brandybuck',
  'Peregrin Took',
  'Gandalf',
  'Aragorn II Elessar',
  'Legolas',
  'Gimli',
  'Boromir',
  'Gollum',
  'Saruman',
  'Sauron',
];

type JsonObject = Readonly<Record<string, unknown>>;

const isJsonObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readDocs = (response: unknown): readonly JsonObject[] => {
  if (!isJsonObject(response)) {
    throw new Error('The One API answer is not a JSON object');
  }
  const { docs, total } = response;
  if (!Array.isArray(docs)) {
    throw new Error('The One API answer has no docs list');
  }
  if (typeof total !== 'number' || !Number.isFinite(total)) {
    throw new Error('The One API answer has no total number of characters');
  }
  if (total > docs.length) {
    throw new Error(`The API has ${total} characters but sent ${docs.length}: the response has more pages`);
  }
  return docs.map((character: unknown, index) => {
    if (!isJsonObject(character) || typeof character.name !== 'string') {
      throw new Error(`The One API answer has an entry with no name at docs[${index}]`);
    }
    return character;
  });
};

const readRace = (name: string, race: unknown): string => {
  if (race === undefined || race === null) {
    throw new Error(`The API character "${name}" has no race`);
  }
  if (typeof race !== 'string') {
    throw new Error(`The API character "${name}" has a race that is not text`);
  }
  const trimmed = race.trim();
  if (trimmed === '' || trimmed === 'NaN') {
    throw new Error(`The API character "${name}" has no race`);
  }
  return race;
};

export const selectMainCharacters = (response: unknown): MainCharacter[] => {
  const docs = readDocs(response);
  return mainCharacterNames.map((name) => {
    const matches = docs.filter((character) => character.name === name);
    if (matches.length !== 1) {
      throw new Error(`Expected one API character named "${name}", found ${matches.length}`);
    }
    const [match] = matches;
    if (typeof match._id !== 'string' || match._id.trim() === '') {
      throw new Error(`The API character "${name}" has no _id`);
    }
    return { id: match._id, name, race: readRace(name, match.race) };
  });
};
