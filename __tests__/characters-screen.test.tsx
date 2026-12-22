import { act, fireEvent, screen, userEvent, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Platform, StyleSheet } from 'react-native';

import { mainCharacters } from '@/lore/main-characters.generated';
import { raceColors } from '@/theme/race-colors';
import { colors, fonts, shadows } from '@/theme/theme';

import { renderApp, renderAppWithoutFlags } from '../test-utils/render-app';

jest.mock('@/feature-flags/start-feature-flags');

// expo-router's testing library mocks Reanimated with react-native-reanimated/mock, which fails to load under
// Jest with this Reanimated version and leaves an empty module. So these tests replace that mock with a small one:
// Animated.View is a View, and FadeInDown records its duration and delay in the entering prop.
jest.mock('react-native-reanimated/mock', () => {
  const { View } = jest.requireActual('react-native');
  const fadeInDown = (durationMs?: number, delayMs?: number) => ({
    animation: 'FadeInDown',
    durationMs,
    delayMs,
    duration: (ms: number) => fadeInDown(ms, delayMs),
    delay: (ms: number) => fadeInDown(durationMs, ms),
  });
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (component: unknown) => component },
    FadeInDown: fadeInDown(),
  };
});

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context/jest/mock').default,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 48, left: 0 }),
}));

afterEach(() => {
  jest.restoreAllMocks();
});

// In Jest the native stack draws each header as one RNSScreenStackHeaderConfig element with props and no children.
const nativeHeaders = () => screen.container.queryAll((node) => node.type === 'RNSScreenStackHeaderConfig');

test('lists the 12 main characters in order, with name and race', async () => {
  await renderApp({ initialUrl: '/characters', flags: { 'characters-list': true } });

  const rows = await screen.findAllByTestId(/^character-/);

  expect(rows).toHaveLength(12);
  expect(rows.map((row) => row.props.testID)).toEqual(mainCharacters.map((character) => `character-${character.id}`));
  mainCharacters.forEach((character, index) => {
    expect(within(rows[index]).getByText(character.name)).toBeOnTheScreen();
    expect(within(rows[index]).getByText(character.race)).toBeOnTheScreen();
  });
});

test('shows names and races as The One API gives them', async () => {
  await renderApp({ initialUrl: '/characters', flags: { 'characters-list': true } });

  const gandalf = await screen.findByTestId('character-5cd99d4bde30eff6ebccfea0');
  expect(within(gandalf).getByText('Gandalf')).toBeOnTheScreen();
  expect(within(gandalf).getByText('Maiar')).toBeOnTheScreen();
  const aragorn = screen.getByTestId('character-5cd99d4bde30eff6ebccfbe6');
  expect(within(aragorn).getByText('Aragorn II Elessar')).toBeOnTheScreen();
  expect(within(aragorn).getByText('Human')).toBeOnTheScreen();
});

test('redirects a direct link to home when the characters-list flag is off', async () => {
  const result = await renderApp({ initialUrl: '/characters', flags: { 'characters-list': false } });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
  expect(screen.queryByText('Frodo Baggins')).not.toBeOnTheScreen();
});

test('redirects to home when the app cannot read flags', async () => {
  const result = await renderAppWithoutFlags({ initialUrl: '/characters' });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
});

test('goes back to home without a second home screen when opened from home with the flag off', async () => {
  const result = await renderApp({ flags: { 'characters-list': false } });

  await act(async () => {
    router.push('/characters');
  });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
  expect(router.canGoBack()).toBe(false);
});

test('reads each row as one item, with name and race', async () => {
  await renderApp({ initialUrl: '/characters', flags: { 'characters-list': true } });

  const frodo = await screen.findByTestId('character-5cd99d4bde30eff6ebccfc15');
  expect(frodo.props.accessible).toBe(true);
});

test('shows the Characters header title, and going back returns to home', async () => {
  const result = await renderApp({ flags: { 'characters-list': true } });

  await userEvent.press(await screen.findByText('Characters'));
  expect(await screen.findByText('Frodo Baggins')).toBeOnTheScreen();

  // The Characters screen sits on top of home, so its header is the last one.
  expect(nativeHeaders()).toHaveLength(2);
  const charactersHeader = nativeHeaders().at(-1);
  expect(charactersHeader?.props.title).toBe('Characters');
  expect(charactersHeader?.props.hidden).not.toBe(true);
  expect(charactersHeader?.props.hideBackButton).not.toBe(true);

  await act(async () => {
    router.back();
  });

  expect(result.getPathname()).toBe('/');
  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(screen.queryByText('Frodo Baggins')).not.toBeOnTheScreen();
  // router.push('/') would keep Characters mounted under a second home, with three headers; going back leaves one.
  expect(nativeHeaders()).toHaveLength(1);
});

test('shows character names in the Middle-earth theme', async () => {
  await renderApp({ initialUrl: '/characters', flags: { 'characters-list': true, 'middle-earth-theme': true } });

  const nameStyle = StyleSheet.flatten((await screen.findByText('Frodo Baggins')).props.style);

  expect(nameStyle.fontFamily).toBe(fonts.title);
  expect(nameStyle.color).toBe(colors.ink);
});

test('keeps the last row above the Android navigation bar', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  await renderApp({ initialUrl: '/characters', flags: { 'characters-list': true } });

  const list = await screen.findByTestId('characters-list');

  expect(StyleSheet.flatten(list.props.contentContainerStyle).paddingBottom).toBe(64);
});

// LOTR-11: the grid of portrait cards behind the character-grid flag.
const gridFlags = { 'characters-list': true, 'character-grid': true };

type TestInstance = ReturnType<typeof screen.getByTestId>;

// The Animated.View around a card, which is the grid cell.
const cellOf = (card: TestInstance): TestInstance => {
  let node = card.parent;
  while (node && node.props.entering === undefined) {
    node = node.parent;
  }
  if (!node) {
    throw new Error(`No cell around ${card.props.testID}`);
  }
  return node;
};

test('shows the 12 main characters as cards in order, with name and race, when the character-grid flag is on', async () => {
  await renderApp({ initialUrl: '/characters', flags: gridFlags });

  expect(await screen.findByTestId('characters-grid')).toBeOnTheScreen();
  expect(screen.queryByTestId('characters-list')).not.toBeOnTheScreen();
  const cards = screen.getAllByTestId(/^character-/);

  expect(cards).toHaveLength(12);
  expect(cards.map((card) => card.props.testID)).toEqual(mainCharacters.map((character) => `character-${character.id}`));
  mainCharacters.forEach((character, index) => {
    expect(within(cards[index]).getByText(character.name)).toBeOnTheScreen();
    expect(within(cards[index]).getByText(character.race)).toBeOnTheScreen();
  });
});

test('reads each card as one link named "<name>, <race>"', async () => {
  await renderApp({ initialUrl: '/characters', flags: gridFlags });

  const gandalf = await screen.findByRole('link', { name: 'Gandalf, Maiar' });

  expect(gandalf.props.testID).toBe('character-5cd99d4bde30eff6ebccfea0');
  expect(gandalf.props.accessible).toBe(true);
});

test('opens the detail screen when a card is tapped', async () => {
  const result = await renderApp({ initialUrl: '/characters', flags: gridFlags });

  await userEvent.press(await screen.findByTestId('character-5cd99d4bde30eff6ebccfea0'));

  expect(await screen.findByTestId('character-detail')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/characters/5cd99d4bde30eff6ebccfea0');
});

test('shows the old list when the character-grid flag is off', async () => {
  await renderApp({ initialUrl: '/characters', flags: { 'characters-list': true, 'character-grid': false } });

  expect(await screen.findByTestId('characters-list')).toBeOnTheScreen();
  expect(screen.queryByTestId('characters-grid')).not.toBeOnTheScreen();
});

test('redirects to home when characters-list is off, even with character-grid on', async () => {
  const result = await renderApp({ initialUrl: '/characters', flags: { 'characters-list': false, 'character-grid': true } });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
});

test('lays the cards out in 2 equal columns, with padding 16 and gap 12', async () => {
  await renderApp({ initialUrl: '/characters', flags: gridFlags });

  const grid = await screen.findByTestId('characters-grid');
  const contentStyle = StyleSheet.flatten(grid.props.contentContainerStyle);

  expect(grid.props.contentInsetAdjustmentBehavior).toBe('automatic');
  expect(contentStyle).toMatchObject({ padding: 16, gap: 12 });
  const rows = [...new Set(screen.getAllByTestId(/^character-/).map((card) => cellOf(card).parent))];
  expect(rows).toHaveLength(6);
  rows.forEach((row) => {
    expect(row?.children).toHaveLength(2);
    expect(StyleSheet.flatten(row?.props.style)).toMatchObject({ flexDirection: 'row', gap: 12 });
  });
  screen.getAllByTestId(/^character-/).forEach((card) => {
    expect(StyleSheet.flatten(cellOf(card).props.style)).toMatchObject({ flex: 1 });
  });
});

test('brings each card in with FadeInDown, 400 ms, 60 ms after the card before it', async () => {
  await renderApp({ initialUrl: '/characters', flags: gridFlags });

  const cards = await screen.findAllByTestId(/^character-/);

  cards.forEach((card, index) => {
    expect(cellOf(card).props.entering).toMatchObject({ animation: 'FadeInDown', durationMs: 400, delayMs: index * 60 });
  });
});

test('shows each card in the Middle-earth look: square portrait, then the name, then the race badge', async () => {
  await renderApp({ initialUrl: '/characters', flags: gridFlags });

  const card = await screen.findByTestId('character-5cd99d4bde30eff6ebccfc15');

  expect(StyleSheet.flatten(card.props.style)).toMatchObject({
    backgroundColor: colors.parchmentDark,
    borderRadius: 12,
    boxShadow: shadows.card,
    overflow: 'hidden',
  });
  const portrait = card.children[0];
  if (typeof portrait === 'string') {
    throw new Error('The card starts with text, not the portrait');
  }
  expect(StyleSheet.flatten(portrait.props.style)).toMatchObject({ width: '100%', aspectRatio: 1 });
  const name = within(card).getByText('Frodo Baggins');
  expect(name.props.numberOfLines).toBe(2);
  expect(StyleSheet.flatten(name.props.style)).toMatchObject({ fontFamily: fonts.title, fontSize: 16, color: colors.ink });
  expect(StyleSheet.flatten(name.parent?.props.style)).toMatchObject({ padding: 10, gap: 6 });
  const race = within(card).getByText('Hobbit');
  expect(StyleSheet.flatten(race.props.style)).toMatchObject({
    fontFamily: fonts.textBold,
    fontSize: 13,
    color: colors.parchment,
  });
  expect(StyleSheet.flatten(race.parent?.props.style)).toMatchObject({
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
    backgroundColor: raceColors.Hobbit,
  });
});

test('scales a card to 0.97 while it is pressed', async () => {
  await renderApp({ initialUrl: '/characters', flags: gridFlags });

  const card = await screen.findByTestId('character-5cd99d4bde30eff6ebccfc15');
  expect(StyleSheet.flatten(card.props.style).transform).toBeUndefined();

  await act(async () => {
    fireEvent(card, 'responderGrant', {
      nativeEvent: { touches: [], changedTouches: [], identifier: 1, locationX: 0, locationY: 0, pageX: 0, pageY: 0, timestamp: 0 },
      persist: () => {},
      currentTarget: { measure: () => {} },
    });
  });

  expect(StyleSheet.flatten(screen.getByTestId('character-5cd99d4bde30eff6ebccfc15').props.style)).toMatchObject({
    transform: [{ scale: 0.97 }],
  });
});

test('keeps the last card above the Android navigation bar', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  await renderApp({ initialUrl: '/characters', flags: gridFlags });

  const grid = await screen.findByTestId('characters-grid');

  expect(StyleSheet.flatten(grid.props.contentContainerStyle).paddingBottom).toBe(64);
});
