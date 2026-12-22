import { middleEarthWorks, type MiddleEarthWork } from '@/lore/middle-earth-works';

const idsOfKind = (kind: MiddleEarthWork['kind']) =>
  middleEarthWorks.filter((work) => work.kind === kind).map((work) => work.id);

test('has 11 works', () => {
  expect(middleEarthWorks).toHaveLength(11);
});

test('has a unique id for each work', () => {
  const ids = middleEarthWorks.map((work) => work.id);
  expect(new Set(ids).size).toBe(ids.length);
});

test('has the 4 books in order', () => {
  expect(idsOfKind('book')).toEqual([
    'the-hobbit',
    'the-fellowship-of-the-ring',
    'the-two-towers',
    'the-return-of-the-king',
  ]);
});

test('has the 6 movies in order', () => {
  expect(idsOfKind('movie')).toEqual([
    'the-fellowship-of-the-ring-movie',
    'the-two-towers-movie',
    'the-return-of-the-king-movie',
    'an-unexpected-journey',
    'the-desolation-of-smaug',
    'the-battle-of-the-five-armies',
  ]);
});

test('has the 1 TV show', () => {
  expect(idsOfKind('tv-show')).toEqual(['the-rings-of-power']);
});
