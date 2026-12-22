import {
  FIVE_QUESTION_IDS,
  questionsForVariant,
  quizQuestions,
  quizResultSentences,
  scoreQuiz,
  type QuizQuestion,
  type QuizVariant,
} from '@/lore/character-quiz';
import { mainCharacters } from '@/lore/main-characters.generated';

const nameOf = (id: string) => mainCharacters.find((character) => character.id === id)?.name;

// Every set of answers for the questions: 4 to the power of the number of questions.
const allAnswerSets = (questions: readonly QuizQuestion[]): number[][] =>
  questions.reduce<number[][]>(
    (sets, question) => sets.flatMap((set) => question.answers.map((_answer, index) => [...set, index])),
    [[]],
  );

test('has 8 questions with 4 answers each', () => {
  expect(quizQuestions.map((question) => question.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  for (const question of quizQuestions) {
    expect(question.answers).toHaveLength(4);
  }
});

test('gives the points of each answer to the characters of the quiz data', () => {
  expect(
    quizQuestions.map((question) => [
      question.text,
      question.answers.map((answer) => [answer.text, answer.characterIds.map(nameOf)]),
    ]),
  ).toEqual([
    ['What do you do on a free afternoon?', [
      ['Read old books and maps', ['Gandalf', 'Saruman']],
      ['Cook a good meal for friends', ['Samwise Gamgee', 'Meriadoc Brandybuck']],
      ['Take a long walk in the woods', ['Legolas', 'Aragorn II Elessar']],
      ['Look for something I have lost', ['Gollum', 'Sauron']],
    ]],
    ['A friend is in danger. What do you do?', [
      ['Go with them, even if I am scared', ['Frodo Baggins', 'Samwise Gamgee']],
      ['Fight at their side', ['Gimli', 'Boromir']],
      ['Make a plan before anyone moves', ['Gandalf', 'Aragorn II Elessar']],
      ['Make sure I come out of it fine', ['Gollum', 'Saruman']],
    ]],
    ['Which place feels like home?', [
      ['A quiet village with gardens', ['Samwise Gamgee', 'Peregrin Took']],
      ['Deep halls under a mountain', ['Gimli']],
      ['A forest full of old trees', ['Legolas']],
      ['A tall tower with a view of everything', ['Saruman', 'Sauron']],
    ]],
    ['What do people say about you?', [
      ['You always make us laugh', ['Peregrin Took', 'Meriadoc Brandybuck']],
      ['You never give up', ['Frodo Baggins', 'Samwise Gamgee']],
      ['You are a born leader', ['Aragorn II Elessar', 'Boromir']],
      ['You always want more', ['Sauron', 'Gollum']],
    ]],
    ['Pick a gift.', [
      ['A warm cloak', ['Frodo Baggins', 'Meriadoc Brandybuck']],
      ['A strong axe', ['Gimli']],
      ['A fine bow', ['Legolas']],
      ['A ring that gives power', ['Sauron', 'Boromir']],
    ]],
    ['How do you make a hard choice?', [
      ['I ask a wise friend', ['Frodo Baggins', 'Peregrin Took']],
      ['I trust my heart', ['Samwise Gamgee', 'Aragorn II Elessar']],
      ['I think it over for a long time', ['Gandalf']],
      ['I pick what gives me the most power', ['Saruman', 'Sauron']],
    ]],
    ['What do you fear most?', [
      ['Letting my friends down', ['Boromir', 'Samwise Gamgee']],
      ['Losing my home', ['Meriadoc Brandybuck', 'Gimli']],
      ['Being alone in the dark', ['Peregrin Took', 'Gollum']],
      ['Nothing at all', ['Gandalf', 'Legolas']],
    ]],
    ['Pick a meal.', [
      ['Two breakfasts, then lunch', ['Peregrin Took', 'Meriadoc Brandybuck']],
      ['Simple bread for the road', ['Aragorn II Elessar', 'Frodo Baggins']],
      ['A raw fish', ['Gollum']],
      ['Whatever my servants bring', ['Saruman', 'Sauron']],
    ]],
  ]);
});

test('every characterIds entry is an id in mainCharacters', () => {
  const ids = new Set(mainCharacters.map((character) => character.id));
  for (const question of quizQuestions) {
    for (const answer of question.answers) {
      for (const id of answer.characterIds) {
        expect(ids).toContain(id);
      }
    }
  }
});

test('the 5-question variant has questions 1, 2, 3, 5 and 7, in that order', () => {
  expect(FIVE_QUESTION_IDS).toEqual([1, 2, 3, 5, 7]);
  expect(questionsForVariant('five-questions').map((question) => question.id)).toEqual([1, 2, 3, 5, 7]);
});

test('the 8-question variant has all 8 questions, in order', () => {
  expect(questionsForVariant('eight-questions')).toEqual(quizQuestions);
});

test('has a result sentence for every main character and no other', () => {
  expect(Object.keys(quizResultSentences).sort()).toEqual(mainCharacters.map((character) => character.id).sort());
});

test.each([
  ['Frodo Baggins', 'Like Frodo, you carry heavy things for others and keep going when it is hard.'],
  ['Samwise Gamgee', 'Like Sam, you are loyal and kind, the friend everyone needs on a long road.'],
  ['Meriadoc Brandybuck', 'Like Merry, you are curious and brave, and you like a good plan with good friends.'],
  ['Peregrin Took', 'Like Pippin, you bring joy and surprises, and you grow braver every day.'],
  ['Gandalf', 'Like Gandalf, you think before you act, and people come to you for advice.'],
  ['Aragorn II Elessar', 'Like Aragorn, you lead quietly and put others first.'],
  ['Legolas', 'Like Legolas, you are calm, sharp-eyed and at home in nature.'],
  ['Gimli', 'Like Gimli, you are strong, proud and very loyal to your friends.'],
  ['Boromir', 'Like Boromir, you are brave and protective, even when you want too much.'],
  ['Gollum', 'Like Gollum, you are clever and hard to catch, and you never forget what you want.'],
  ['Saruman', 'Like Saruman, you love knowledge and power, and you like to be in charge.'],
  ['Sauron', 'Like Sauron, you have a strong will and big plans, so use them for good.'],
])('the result sentence of %s is the one of the quiz data', (name, sentence) => {
  const character = mainCharacters.find((mainCharacter) => mainCharacter.name === name);
  expect(character).toBeDefined();
  expect(quizResultSentences[character!.id]).toBe(sentence);
});

test('returns the character with the most points', () => {
  // Gimli gets 3 points from "Fight at their side", "Deep halls under a mountain" and "A strong axe".
  expect(scoreQuiz(questionsForVariant('five-questions'), [0, 1, 1, 1, 0]).name).toBe('Gimli');
});

test('on a tie, returns the character that comes first in mainCharacters', () => {
  // "Go with them, even if I am scared" gives 1 point to Frodo and 1 point to Sam.
  const [, secondQuestion] = quizQuestions;
  expect(scoreQuiz([secondQuestion], [0]).name).toBe('Frodo Baggins');
});

test('throws when the number of answers does not match the number of questions', () => {
  expect(() => scoreQuiz(quizQuestions, [0, 0])).toThrow('Expected 8 answers, got 2');
});

test('throws when an answer index has no answer', () => {
  expect(() => scoreQuiz([quizQuestions[0]], [4])).toThrow('Question 1 has no answer at index 4');
});

test.each<[QuizVariant, number]>([
  ['eight-questions', 65536],
  ['five-questions', 1024],
])('with %s, every main character is the result of at least one set of answers', (variant, setCount) => {
  const questions = questionsForVariant(variant);
  const answerSets = allAnswerSets(questions);
  expect(answerSets).toHaveLength(setCount);
  const resultIds = new Set(answerSets.map((answerIndexes) => scoreQuiz(questions, answerIndexes).id));
  expect([...resultIds].sort()).toEqual(mainCharacters.map((character) => character.id).sort());
});
