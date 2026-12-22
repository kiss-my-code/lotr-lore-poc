import { middleEarthWorks } from '@/lore/middle-earth-works';
import { workCovers } from '@/lore/work-covers';

test('has a cover for every work', () => {
  const idsWithoutCover = middleEarthWorks.map((work) => work.id).filter((id) => workCovers[id] === undefined);

  expect(idsWithoutCover).toEqual([]);
});

test('has no cover for an id that is not a work', () => {
  expect(Object.keys(workCovers).sort()).toEqual(middleEarthWorks.map((work) => work.id).sort());
});
