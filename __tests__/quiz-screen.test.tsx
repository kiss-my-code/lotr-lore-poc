import { DdRum, RumActionType } from '@datadog/mobile-react-native';
import { act, screen, userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Platform, StyleSheet } from 'react-native';

import { type QuizVariant, questionsForVariant, quizResultSentences } from '@/lore/character-quiz';
import { colors, fonts } from '@/theme/theme';

import { renderApp, renderAppWithoutFlags } from '../test-utils/render-app';

jest.mock('@/feature-flags/start-feature-flags');

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context/jest/mock').default,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 48, left: 0 }),
}));

afterEach(() => {
  jest.restoreAllMocks();
});

const SAM_ID = '5cd99d4bde30eff6ebccfd0d';
const PIPPIN_ID = '5cd99d4bde30eff6ebccfe2e';

// In Jest the native stack draws each header as one RNSScreenStackHeaderConfig element with props and no children.
const nativeHeaders = () => screen.container.queryAll((node) => node.type === 'RNSScreenStackHeaderConfig');

const textOf = (element: { props: { children?: unknown } }) => String(element.props.children);

const addAction = () => jest.spyOn(DdRum, 'addAction');

const quizActions = (spy: ReturnType<typeof addAction>) =>
  spy.mock.calls.filter(([, name]) => name === 'quiz_started' || name === 'quiz_completed');

// Taps the first answer of every question, checking each question as it shows.
const answerAllWithFirstAnswer = async (variant: QuizVariant) => {
  const questions = questionsForVariant(variant);
  for (const [index, question] of questions.entries()) {
    expect(await screen.findByText(`Question ${index + 1} of ${questions.length}`)).toBeOnTheScreen();
    expect(screen.getByText(question.text)).toBeOnTheScreen();
    expect(screen.getAllByRole('button')).toHaveLength(question.answers.length);
    await userEvent.press(screen.getByRole('button', { name: question.answers[0].text }));
  }
};

beforeEach(() => {
  jest.clearAllMocks();
});

test('shows question 1 of 5 with its answers as buttons, in the order of the data', async () => {
  await renderApp({ initialUrl: '/quiz', flags: { 'character-quiz': 'five-questions' } });

  const [first] = questionsForVariant('five-questions');
  expect(await screen.findByText('Question 1 of 5')).toBeOnTheScreen();
  expect(screen.getByText(first.text)).toBeOnTheScreen();
  const order = screen
    .getAllByText(/./)
    .map(textOf)
    .filter((text) => text.startsWith('Question ') || text === first.text || first.answers.some((a) => a.text === text));
  expect(order).toEqual(['Question 1 of 5', first.text, ...first.answers.map((answer) => answer.text)]);
  first.answers.forEach((answer) => {
    expect(screen.getByRole('button', { name: answer.text })).toBeOnTheScreen();
  });
});

test('shows question 1 of 8 with the eight-questions variant', async () => {
  await renderApp({ initialUrl: '/quiz', flags: { 'character-quiz': 'eight-questions' } });

  expect(await screen.findByText('Question 1 of 8')).toBeOnTheScreen();
  expect(screen.getByText(questionsForVariant('eight-questions')[0].text)).toBeOnTheScreen();
});

test('goes through the 5 questions of the five-questions variant to the result', async () => {
  await renderApp({ initialUrl: '/quiz', flags: { 'character-quiz': 'five-questions' } });

  await answerAllWithFirstAnswer('five-questions');

  expect(await screen.findByText('You are Samwise Gamgee!')).toBeOnTheScreen();
  expect(screen.getByText(quizResultSentences[SAM_ID])).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Retake quiz' })).toBeOnTheScreen();
  expect(screen.queryByText(/^Question /)).not.toBeOnTheScreen();
  const order = screen
    .getAllByText(/./)
    .map(textOf)
    .filter((text) => ['You are Samwise Gamgee!', quizResultSentences[SAM_ID], 'Retake quiz'].includes(text));
  expect(order).toEqual(['You are Samwise Gamgee!', quizResultSentences[SAM_ID], 'Retake quiz']);
});

test('goes through the 8 questions of the eight-questions variant to the result', async () => {
  await renderApp({ initialUrl: '/quiz', flags: { 'character-quiz': 'eight-questions' } });

  await answerAllWithFirstAnswer('eight-questions');

  expect(await screen.findByText('You are Peregrin Took!')).toBeOnTheScreen();
  expect(screen.getByText(quizResultSentences[PIPPIN_ID])).toBeOnTheScreen();
});

test('Retake quiz starts over at question 1', async () => {
  await renderApp({ initialUrl: '/quiz', flags: { 'character-quiz': 'five-questions' } });
  await answerAllWithFirstAnswer('five-questions');

  await userEvent.press(await screen.findByRole('button', { name: 'Retake quiz' }));

  expect(await screen.findByText('Question 1 of 5')).toBeOnTheScreen();
  expect(screen.queryByText('You are Samwise Gamgee!')).not.toBeOnTheScreen();
  await answerAllWithFirstAnswer('five-questions');
  expect(await screen.findByText('You are Samwise Gamgee!')).toBeOnTheScreen();
});

test('sends quiz_started when question 1 shows and quiz_completed when the result shows', async () => {
  const spy = addAction();
  await renderApp({ initialUrl: '/quiz', flags: { 'character-quiz': 'five-questions' } });

  await screen.findByText('Question 1 of 5');
  expect(quizActions(spy)).toEqual([[RumActionType.CUSTOM, 'quiz_started', { variant: 'five-questions' }]]);

  await answerAllWithFirstAnswer('five-questions');
  await screen.findByText('You are Samwise Gamgee!');

  expect(quizActions(spy)).toEqual([
    [RumActionType.CUSTOM, 'quiz_started', { variant: 'five-questions' }],
    [RumActionType.CUSTOM, 'quiz_completed', { variant: 'five-questions', result: SAM_ID }],
  ]);
});

test('sends quiz_started again after Retake quiz, with the eight-questions variant', async () => {
  const spy = addAction();
  await renderApp({ initialUrl: '/quiz', flags: { 'character-quiz': 'eight-questions' } });
  await answerAllWithFirstAnswer('eight-questions');

  await userEvent.press(await screen.findByRole('button', { name: 'Retake quiz' }));
  await screen.findByText('Question 1 of 8');

  expect(quizActions(spy)).toEqual([
    [RumActionType.CUSTOM, 'quiz_started', { variant: 'eight-questions' }],
    [RumActionType.CUSTOM, 'quiz_completed', { variant: 'eight-questions', result: PIPPIN_ID }],
    [RumActionType.CUSTOM, 'quiz_started', { variant: 'eight-questions' }],
  ]);
});

test('shows the header title Which character are you?', async () => {
  await renderApp({ initialUrl: '/quiz', flags: { 'character-quiz': 'five-questions' } });

  await screen.findByText('Question 1 of 5');
  const quizHeader = nativeHeaders().at(-1);
  expect(quizHeader?.props.title).toBe('Which character are you?');
});

test('shows the progress in the Middle-earth theme', async () => {
  await renderApp({ initialUrl: '/quiz', flags: { 'character-quiz': 'five-questions', 'middle-earth-theme': true } });

  const progressStyle = StyleSheet.flatten((await screen.findByText('Question 1 of 5')).props.style);

  expect(progressStyle.fontFamily).toBe(fonts.text);
  expect(progressStyle.color).toBe(colors.inkMuted);
});

test('loses the answers when the user leaves the quiz', async () => {
  const result = await renderApp({ flags: { 'character-quiz': 'five-questions' } });
  await screen.findByText('Middle-earth Lore');

  await act(async () => {
    router.push('/quiz');
  });
  const [first, second] = questionsForVariant('five-questions');
  await userEvent.press(await screen.findByRole('button', { name: first.answers[0].text }));
  await userEvent.press(await screen.findByRole('button', { name: second.answers[0].text }));
  expect(await screen.findByText('Question 3 of 5')).toBeOnTheScreen();

  await act(async () => {
    router.back();
  });
  expect(result.getPathname()).toBe('/');

  await act(async () => {
    router.push('/quiz');
  });
  expect(await screen.findByText('Question 1 of 5')).toBeOnTheScreen();
  expect(screen.queryByText('Question 3 of 5')).not.toBeOnTheScreen();
});

test('redirects a direct link to home when the character-quiz flag is off', async () => {
  const spy = addAction();
  const result = await renderApp({ initialUrl: '/quiz', flags: { 'character-quiz': 'off' } });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
  expect(screen.queryByText(/^Question /)).not.toBeOnTheScreen();
  expect(quizActions(spy)).toEqual([]);
});

test('redirects to home when the character-quiz flag has an unknown value', async () => {
  const result = await renderApp({ initialUrl: '/quiz', flags: { 'character-quiz': 'three-questions' } });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
});

test('redirects to home when the app cannot read flags', async () => {
  const spy = addAction();
  const result = await renderAppWithoutFlags({ initialUrl: '/quiz' });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
  expect(quizActions(spy)).toEqual([]);
});

test('redirects to home with the production flags', async () => {
  const result = await renderApp({ initialUrl: '/quiz' });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
});

test('goes back to home without a second home screen when opened from home with the flag off', async () => {
  const result = await renderApp({ flags: { 'character-quiz': 'off' } });

  await act(async () => {
    router.push('/quiz');
  });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
  expect(router.canGoBack()).toBe(false);
});

test('keeps the end of the questions and of the result above the Android navigation bar', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  await renderApp({ initialUrl: '/quiz', flags: { 'character-quiz': 'five-questions' } });

  const questions = await screen.findByTestId('quiz-questions');
  expect(StyleSheet.flatten(questions.props.contentContainerStyle).paddingBottom).toBe(64);

  await answerAllWithFirstAnswer('five-questions');

  const result = await screen.findByTestId('quiz-result');
  expect(StyleSheet.flatten(result.props.contentContainerStyle).paddingBottom).toBe(64);
});
