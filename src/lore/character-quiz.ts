import type { MainCharacter } from './main-character.ts';
import { mainCharacters } from './main-characters.generated.ts';

export type QuizAnswer = {
  text: string;
  characterIds: readonly string[];
};

export type QuizQuestion = {
  id: number;
  text: string;
  answers: readonly QuizAnswer[];
};

export type QuizVariant = 'eight-questions' | 'five-questions';

// Ids from mainCharacters (main-characters.generated.ts), with the name in a comment.
const frodo = '5cd99d4bde30eff6ebccfc15'; // Frodo Baggins
const sam = '5cd99d4bde30eff6ebccfd0d'; // Samwise Gamgee
const merry = '5cd99d4bde30eff6ebccfc7c'; // Meriadoc Brandybuck
const pippin = '5cd99d4bde30eff6ebccfe2e'; // Peregrin Took
const gandalf = '5cd99d4bde30eff6ebccfea0'; // Gandalf
const aragorn = '5cd99d4bde30eff6ebccfbe6'; // Aragorn II Elessar
const legolas = '5cd99d4bde30eff6ebccfd81'; // Legolas
const gimli = '5cd99d4bde30eff6ebccfd23'; // Gimli
const boromir = '5cd99d4bde30eff6ebccfc57'; // Boromir
const gollum = '5cd99d4bde30eff6ebccfe9e'; // Gollum
const saruman = '5cd99d4bde30eff6ebccfea4'; // Saruman
const sauron = '5cd99d4bde30eff6ebccfea5'; // Sauron

// Each answer gives 1 point to each character it names.
export const quizQuestions: readonly QuizQuestion[] = [
  {
    id: 1,
    text: 'What do you do on a free afternoon?',
    answers: [
      { text: 'Read old books and maps', characterIds: [gandalf, saruman] },
      { text: 'Cook a good meal for friends', characterIds: [sam, merry] },
      { text: 'Take a long walk in the woods', characterIds: [legolas, aragorn] },
      { text: 'Look for something I have lost', characterIds: [gollum, sauron] },
    ],
  },
  {
    id: 2,
    text: 'A friend is in danger. What do you do?',
    answers: [
      { text: 'Go with them, even if I am scared', characterIds: [frodo, sam] },
      { text: 'Fight at their side', characterIds: [gimli, boromir] },
      { text: 'Make a plan before anyone moves', characterIds: [gandalf, aragorn] },
      { text: 'Make sure I come out of it fine', characterIds: [gollum, saruman] },
    ],
  },
  {
    id: 3,
    text: 'Which place feels like home?',
    answers: [
      { text: 'A quiet village with gardens', characterIds: [sam, pippin] },
      { text: 'Deep halls under a mountain', characterIds: [gimli] },
      { text: 'A forest full of old trees', characterIds: [legolas] },
      { text: 'A tall tower with a view of everything', characterIds: [saruman, sauron] },
    ],
  },
  {
    id: 4,
    text: 'What do people say about you?',
    answers: [
      { text: 'You always make us laugh', characterIds: [pippin, merry] },
      { text: 'You never give up', characterIds: [frodo, sam] },
      { text: 'You are a born leader', characterIds: [aragorn, boromir] },
      { text: 'You always want more', characterIds: [sauron, gollum] },
    ],
  },
  {
    id: 5,
    text: 'Pick a gift.',
    answers: [
      { text: 'A warm cloak', characterIds: [frodo, merry] },
      { text: 'A strong axe', characterIds: [gimli] },
      { text: 'A fine bow', characterIds: [legolas] },
      { text: 'A ring that gives power', characterIds: [sauron, boromir] },
    ],
  },
  {
    id: 6,
    text: 'How do you make a hard choice?',
    answers: [
      { text: 'I ask a wise friend', characterIds: [frodo, pippin] },
      { text: 'I trust my heart', characterIds: [sam, aragorn] },
      { text: 'I think it over for a long time', characterIds: [gandalf] },
      { text: 'I pick what gives me the most power', characterIds: [saruman, sauron] },
    ],
  },
  {
    id: 7,
    text: 'What do you fear most?',
    answers: [
      { text: 'Letting my friends down', characterIds: [boromir, sam] },
      { text: 'Losing my home', characterIds: [merry, gimli] },
      { text: 'Being alone in the dark', characterIds: [pippin, gollum] },
      { text: 'Nothing at all', characterIds: [gandalf, legolas] },
    ],
  },
  {
    id: 8,
    text: 'Pick a meal.',
    answers: [
      { text: 'Two breakfasts, then lunch', characterIds: [pippin, merry] },
      { text: 'Simple bread for the road', characterIds: [aragorn, frodo] },
      { text: 'A raw fish', characterIds: [gollum] },
      { text: 'Whatever my servants bring', characterIds: [saruman, sauron] },
    ],
  },
];

export const FIVE_QUESTION_IDS: readonly number[] = [1, 2, 3, 5, 7];

export const questionsForVariant = (variant: QuizVariant): readonly QuizQuestion[] => {
  switch (variant) {
    case 'eight-questions':
      return quizQuestions;
    case 'five-questions':
      return FIVE_QUESTION_IDS.flatMap((id) => quizQuestions.filter((question) => question.id === id));
  }
};

// answerIndexes[i] is the index of the answer picked for questions[i].
// On a tie, the character that comes first in mainCharacters wins.
export const scoreQuiz = (questions: readonly QuizQuestion[], answerIndexes: readonly number[]): MainCharacter => {
  if (answerIndexes.length !== questions.length) {
    throw new Error(`Expected ${questions.length} answers, got ${answerIndexes.length}`);
  }
  const points = new Map<string, number>();
  questions.forEach((question, questionIndex) => {
    const answer = question.answers[answerIndexes[questionIndex]];
    if (answer === undefined) {
      throw new Error(`Question ${question.id} has no answer at index ${answerIndexes[questionIndex]}`);
    }
    for (const id of answer.characterIds) {
      points.set(id, (points.get(id) ?? 0) + 1);
    }
  });
  let winner = mainCharacters[0];
  for (const character of mainCharacters) {
    if ((points.get(character.id) ?? 0) > (points.get(winner.id) ?? 0)) {
      winner = character;
    }
  }
  return winner;
};

export const quizResultSentences: Readonly<Record<MainCharacter['id'], string>> = {
  [frodo]: 'Like Frodo, you carry heavy things for others and keep going when it is hard.',
  [sam]: 'Like Sam, you are loyal and kind, the friend everyone needs on a long road.',
  [merry]: 'Like Merry, you are curious and brave, and you like a good plan with good friends.',
  [pippin]: 'Like Pippin, you bring joy and surprises, and you grow braver every day.',
  [gandalf]: 'Like Gandalf, you think before you act, and people come to you for advice.',
  [aragorn]: 'Like Aragorn, you lead quietly and put others first.',
  [legolas]: 'Like Legolas, you are calm, sharp-eyed and at home in nature.',
  [gimli]: 'Like Gimli, you are strong, proud and very loyal to your friends.',
  [boromir]: 'Like Boromir, you are brave and protective, even when you want too much.',
  [gollum]: 'Like Gollum, you are clever and hard to catch, and you never forget what you want.',
  [saruman]: 'Like Saruman, you love knowledge and power, and you like to be in charge.',
  [sauron]: 'Like Sauron, you have a strong will and big plans, so use them for good.',
};
