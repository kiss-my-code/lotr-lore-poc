import type { MainCharacter } from './main-character.ts';

export type SummaryMismatches = {
  idsWithoutSummary: string[];
  summariesWithUnknownId: string[];
};

export const findSummaryMismatches = (
  characters: readonly MainCharacter[],
  summaries: Readonly<Record<string, string>>,
): SummaryMismatches => {
  const characterIds = new Set(characters.map((character) => character.id));
  return {
    idsWithoutSummary: characters
      .map((character) => character.id)
      .filter((id) => !Object.hasOwn(summaries, id) || summaries[id].trim() === ''),
    summariesWithUnknownId: Object.keys(summaries).filter((id) => !characterIds.has(id)),
  };
};

// A sentence ends with . ! ? or …, maybe followed by closing quotes or brackets,
// then a space or the end of the text.
// Known limits: an abbreviation such as "Mr." counts as the end of a sentence,
// and an end mark with no space after it (as in "One.Two.") does not.
export const countSentences = (text: string): number =>
  text
    .split(/[.!?…]+["'”’)\]]*(?:\s+|$)/u)
    .filter((sentence) => sentence.trim() !== '').length;
