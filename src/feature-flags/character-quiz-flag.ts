import { useStringFlagValue } from '@openfeature/react-sdk';

import type { QuizVariant } from '@/lore/character-quiz';

// LOTR-4: the "Which character are you?" quiz experiment. Default off. Removal date: 2027-02-28.
export const CHARACTER_QUIZ_FLAG = 'character-quiz';

export type CharacterQuizVariant = 'off' | QuizVariant;

const isQuizVariant = (value: string): value is QuizVariant =>
  value === 'eight-questions' || value === 'five-questions';

// Any value other than a quiz variant counts as off.
export const useCharacterQuizVariant = (): CharacterQuizVariant => {
  const value = useStringFlagValue(CHARACTER_QUIZ_FLAG, 'off');
  return isQuizVariant(value) ? value : 'off';
};
