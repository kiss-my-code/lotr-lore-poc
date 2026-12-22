import { mainCharacters } from '@/lore/main-characters.generated';
import { characterSummaries } from '@/lore/main-character-summaries';
import { countSentences, findSummaryMismatches } from '@/lore/check-character-summaries';

const frodo = { id: 'frodo-id', name: 'Frodo Baggins', race: 'Hobbit' };
const sam = { id: 'sam-id', name: 'Samwise Gamgee', race: 'Hobbit' };

test('has a summary for every main character and no other summary', () => {
  expect(findSummaryMismatches(mainCharacters, characterSummaries)).toEqual({
    idsWithoutSummary: [],
    summariesWithUnknownId: [],
  });
});

test.each(mainCharacters.map((character) => [character.name, character.id]))(
  'the summary of %s has 2 to 3 sentences',
  (_name, id) => {
    const summary = characterSummaries[id];
    expect(summary.trim()).not.toBe('');
    expect(countSentences(summary)).toBeGreaterThanOrEqual(2);
    expect(countSentences(summary)).toBeLessThanOrEqual(3);
  },
);

test('reports a main character id that has no summary', () => {
  expect(findSummaryMismatches([frodo, sam], { 'frodo-id': 'A hobbit.' })).toEqual({
    idsWithoutSummary: ['sam-id'],
    summariesWithUnknownId: [],
  });
});

test('reports a summary whose id is not a main character', () => {
  expect(findSummaryMismatches([frodo], { 'frodo-id': 'A hobbit.', 'bilbo-id': 'Another hobbit.' })).toEqual({
    idsWithoutSummary: [],
    summariesWithUnknownId: ['bilbo-id'],
  });
});

test('reports both kinds of mismatch at once', () => {
  expect(findSummaryMismatches([frodo, sam], { 'frodo-id': 'A hobbit.', 'bilbo-id': 'Another hobbit.' })).toEqual({
    idsWithoutSummary: ['sam-id'],
    summariesWithUnknownId: ['bilbo-id'],
  });
});

test('reports a main character whose summary is empty as having no summary', () => {
  expect(findSummaryMismatches([frodo], { 'frodo-id': '  ' })).toEqual({
    idsWithoutSummary: ['frodo-id'],
    summariesWithUnknownId: [],
  });
});

test.each([
  ['', 0],
  ['   ', 0],
  ['One sentence.', 1],
  ['One sentence. Two sentences!', 2],
  ['One. Two? Three.', 3],
  ['One. Two. Three. Four.', 4],
  ['No final stop', 1],
  ['First sentence. Second without a stop', 2],
  ['He said "Run." Then he ran. Then he hid. Then slept.', 4],
  ['She asked \u201cWhy?\u201d He left.', 2],
  ['(He hid.) Then slept.', 2],
  ['He waited\u2026 Then he left.', 2],
  ['He waited... Then he left.', 2],
  // Known limits: an abbreviation ends a sentence, and an end mark with no space after it does not.
  ['Mr. Baggins lives in Bag End. He is old.', 3],
  ['One.Two.', 1],
])('counts the sentences in %j as %i', (text, count) => {
  expect(countSentences(text)).toBe(count);
});
