// LOTR-11: the background of each race badge. colors.parchment text on each has a contrast ratio of at least 4.5.
export const raceColors: Readonly<Record<string, string>> = {
  Hobbit: '#4F6F2F',
  Maiar: '#4D5B78',
  Human: '#7E3326',
  Elf: '#2F6B5E',
  Dwarf: '#6E4A2A',
};

// A race with no color is a bug in the data, so this throws instead of using a default color.
export function raceColorOf(race: string): string {
  const color = raceColors[race];

  if (color === undefined) {
    throw new Error(`No race color for the race "${race}"`);
  }

  return color;
}
