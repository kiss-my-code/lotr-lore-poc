import { mainCharacters } from '@/lore/main-characters.generated';
import { raceColorOf, raceColors } from '@/theme/race-colors';
import { colors } from '@/theme/theme';

// WCAG 2 relative luminance of a #RRGGBB color.
const relativeLuminance = (hex: string): number => {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

// WCAG 2 contrast ratio between two #RRGGBB colors, from 1 to 21.
const contrastRatio = (first: string, second: string): number => {
  const [lighter, darker] = [relativeLuminance(first), relativeLuminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
};

const races = [...new Set(mainCharacters.map((character) => character.race))];

test('computes the WCAG contrast ratio', () => {
  expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21);
  expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1);
  expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
});

test('has exactly the five race colors of the ticket', () => {
  expect(raceColors).toEqual({
    Hobbit: '#4F6F2F',
    Maiar: '#4D5B78',
    Human: '#7E3326',
    Elf: '#2F6B5E',
    Dwarf: '#6E4A2A',
  });
});

test.each(races)('the %s race has a color', (race) => {
  expect(raceColorOf(race)).toBe(raceColors[race]);
});

test('throws an error naming a race that has no color', () => {
  expect(() => raceColorOf('Ent')).toThrow(/Ent/);
});

test.each(Object.entries(raceColors))('parchment text on the %s color has a contrast ratio of at least 4.5', (_race, color) => {
  expect(contrastRatio(colors.parchment, color)).toBeGreaterThanOrEqual(4.5);
});
