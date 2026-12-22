import { act, fireEvent, screen, userEvent, within } from '@testing-library/react-native';
import { StyleSheet, View } from 'react-native';

import { colors, fonts, gradients, shadows } from '@/theme/theme';

import { renderApp, renderAppWithoutFlags } from '../test-utils/render-app';

// Reanimated's own Jest mock fails to load here, so expo-router/testing-library mocks Reanimated with an empty module.
// Fill it in: Animated.View draws a View, and each entering animation keeps its settings so the tests can read them.
const animation = (name: string) => ({
  duration: (duration: number) => ({ name, duration, delay: (delay: number) => ({ name, duration, delay }) }),
});
Object.assign(jest.requireMock<object>('react-native-reanimated'), {
  __esModule: true,
  default: { View },
  FadeIn: animation('FadeIn'),
  FadeInDown: animation('FadeInDown'),
});

jest.mock('@/feature-flags/start-feature-flags');

// In Jest the native stack draws each header as one RNSScreenStackHeaderConfig element with props and no children.
const nativeHeaders = () => screen.container.queryAll((node) => node.type === 'RNSScreenStackHeaderConfig');

test('shows the app title', async () => {
  await renderApp({ flags: { 'characters-list': false } });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
});

test('shows Home as the header title', async () => {
  await renderApp();

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(nativeHeaders()).toHaveLength(1);
  expect(nativeHeaders()[0].props.title).toBe('Home');
});

test('shows no Characters link when the characters-list flag is off', async () => {
  await renderApp({ flags: { 'characters-list': false } });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(screen.queryByText('Characters')).not.toBeOnTheScreen();
});

test('shows no Characters link when the app cannot read flags', async () => {
  await renderAppWithoutFlags();

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(screen.queryByText('Characters')).not.toBeOnTheScreen();
});

test('links to the Characters screen when the characters-list flag is on', async () => {
  const result = await renderApp({ flags: { 'characters-list': true } });

  await userEvent.press(await screen.findByText('Characters'));

  expect(result.getPathname()).toBe('/characters');
  expect(await screen.findByText('Frodo Baggins')).toBeOnTheScreen();
});

test('shows no Characters link with the production flags', async () => {
  await renderApp();

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(screen.queryByText('Characters')).not.toBeOnTheScreen();
});

test('shows Characters before Books and screen when both flags are on', async () => {
  await renderApp({ flags: { 'characters-list': true, 'media-library': true } });

  const links = await screen.findAllByText(/^(Characters|Books and screen)$/);

  expect(links.map((link) => link.props.children)).toEqual(['Characters', 'Books and screen']);
});

test('shows only the Books and screen link when only the media-library flag is on', async () => {
  await renderApp({ flags: { 'characters-list': false, 'media-library': true } });

  expect(await screen.findByText('Books and screen')).toBeOnTheScreen();
  expect(screen.queryByText('Characters')).not.toBeOnTheScreen();
});

test('links to the Books and screen screen when the media-library flag is on', async () => {
  const result = await renderApp({ flags: { 'media-library': true } });

  await userEvent.press(await screen.findByText('Books and screen'));

  expect(result.getPathname()).toBe('/works');
  expect(await screen.findByText('The Hobbit')).toBeOnTheScreen();
});

test('shows no Books and screen link when the media-library flag is off', async () => {
  await renderApp({ flags: { 'characters-list': true, 'media-library': false } });

  expect(await screen.findByText('Characters')).toBeOnTheScreen();
  expect(screen.queryByText('Books and screen')).not.toBeOnTheScreen();
});

test('shows no Books and screen link when the app cannot read flags', async () => {
  await renderAppWithoutFlags();

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(screen.queryByText('Books and screen')).not.toBeOnTheScreen();
});

test.each(['eight-questions', 'five-questions'] as const)(
  'links to the quiz when the character-quiz flag is %s',
  async (variant) => {
    const result = await renderApp({ flags: { 'character-quiz': variant } });

    await userEvent.press(await screen.findByText('Which character are you?'));

    expect(result.getPathname()).toBe('/quiz');
    expect(await screen.findByText('What do you do on a free afternoon?')).toBeOnTheScreen();
  },
);

test('shows no quiz link when the character-quiz flag is off', async () => {
  await renderApp({ flags: { 'characters-list': true, 'media-library': true, 'character-quiz': 'off' } });

  expect(await screen.findByText('Books and screen')).toBeOnTheScreen();
  expect(screen.queryByText('Which character are you?')).not.toBeOnTheScreen();
});

test('shows no quiz link when the app cannot read flags', async () => {
  await renderAppWithoutFlags();

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(screen.queryByText('Which character are you?')).not.toBeOnTheScreen();
});

test('shows no quiz link with the production flags', async () => {
  await renderApp();

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(screen.queryByText('Which character are you?')).not.toBeOnTheScreen();
});

test('shows Characters, then Books and screen, then the quiz link when all flags are on', async () => {
  await renderApp({ flags: { 'characters-list': true, 'media-library': true, 'character-quiz': 'eight-questions' } });

  const links = await screen.findAllByText(/^(Characters|Books and screen|Which character are you\?)$/);

  expect(links.map((link) => link.props.children)).toEqual([
    'Characters',
    'Books and screen',
    'Which character are you?',
  ]);
});

test('shows only the quiz link when only the character-quiz flag is on', async () => {
  await renderApp({ flags: { 'characters-list': false, 'media-library': false, 'character-quiz': 'five-questions' } });

  expect(await screen.findByText('Which character are you?')).toBeOnTheScreen();
  expect(screen.queryByText('Characters')).not.toBeOnTheScreen();
  expect(screen.queryByText('Books and screen')).not.toBeOnTheScreen();
});

test('shows the home title in the Middle-earth theme', async () => {
  await renderApp({ flags: { 'middle-earth-theme': true } });

  const titleStyle = StyleSheet.flatten((await screen.findByText('Middle-earth Lore')).props.style);

  expect(titleStyle.fontFamily).toBe(fonts.title);
  expect(titleStyle.color).toBe(colors.ink);
});

// LOTR-10: the home screen with the hero image and cards, behind the home-hero flag.
const allLinksOn = { 'characters-list': true, 'media-library': true, 'character-quiz': 'eight-questions' } as const;

test('shows the hero image and the cards in order when the home-hero flag is on', async () => {
  await renderApp({ flags: { ...allLinksOn, 'home-hero': true } });

  expect(await screen.findByTestId('home-hero-image', { includeHiddenElements: true })).toBeOnTheScreen();
  expect(screen.queryByTestId('home-hero-image')).not.toBeOnTheScreen();
  expect(screen.getByTestId('home-scroll')).toBeOnTheScreen();
  expect(screen.getByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(screen.getByText('Characters, books, movies and shows.')).toBeOnTheScreen();

  const cards = screen.getAllByRole('link');

  expect(cards.map((card) => card.props.testID)).toEqual(['home-card-characters', 'home-card-works', 'home-card-quiz']);
  expect(within(cards[0]).getByText('Characters')).toBeOnTheScreen();
  expect(within(cards[0]).getByText('The heroes and villains of the War of the Ring.')).toBeOnTheScreen();
  expect(within(cards[1]).getByText('Books and screen')).toBeOnTheScreen();
  expect(within(cards[1]).getByText('The books, the movies and the TV show.')).toBeOnTheScreen();
  expect(within(cards[2]).getByText('Which character are you?')).toBeOnTheScreen();
  expect(within(cards[2]).getByText('Answer a few questions and find out.')).toBeOnTheScreen();
});

test('shows the cards in the Middle-earth look when the home-hero flag is on', async () => {
  await renderApp({ flags: { ...allLinksOn, 'home-hero': true } });

  const card = await screen.findByTestId('home-card-characters');
  const cardStyle = StyleSheet.flatten(card.props.style);
  const titleStyle = StyleSheet.flatten(screen.getByText('Middle-earth Lore').props.style);
  const cardTitleStyle = StyleSheet.flatten(screen.getByText('Characters').props.style);
  const subtitleStyle = StyleSheet.flatten(screen.getByText('Characters, books, movies and shows.').props.style);
  const cardDescriptionStyle = StyleSheet.flatten(
    screen.getByText('The heroes and villains of the War of the Ring.').props.style,
  );

  expect(cardStyle).toMatchObject({ backgroundColor: colors.cardOnImage, borderRadius: 16, padding: 16 });
  expect(cardStyle.boxShadow).toBe(shadows.card);
  expect(cardStyle.transform).toBeUndefined();
  expect(titleStyle).toMatchObject({ fontFamily: fonts.title, fontSize: 40, color: colors.parchment });
  expect(cardTitleStyle).toMatchObject({ fontFamily: fonts.title, fontSize: 20, color: colors.ink });
  expect(subtitleStyle).toMatchObject({ fontFamily: fonts.text, fontSize: 18, color: colors.parchment });
  expect(cardDescriptionStyle).toMatchObject({ fontFamily: fonts.text, fontSize: 15, color: colors.inkMuted });
});

test('shows only the cards of the links that are on when the home-hero flag is on', async () => {
  await renderApp({ flags: { 'characters-list': false, 'media-library': true, 'character-quiz': 'off', 'home-hero': true } });

  expect(await screen.findByTestId('home-card-works')).toBeOnTheScreen();
  expect(screen.queryByTestId('home-card-characters')).not.toBeOnTheScreen();
  expect(screen.queryByTestId('home-card-quiz')).not.toBeOnTheScreen();
});

test.each([
  ['home-card-characters', '/characters', 'Frodo Baggins'],
  ['home-card-works', '/works', 'The Hobbit'],
  ['home-card-quiz', '/quiz', 'What do you do on a free afternoon?'],
])('goes from the %s card to %s when the home-hero flag is on', async (testID, pathname, text) => {
  const result = await renderApp({ flags: { ...allLinksOn, 'home-hero': true } });

  await userEvent.press(await screen.findByTestId(testID));

  expect(result.getPathname()).toBe(pathname);
  expect(await screen.findByText(text)).toBeOnTheScreen();
});

test('keeps Home as the header title, with a transparent header, when the home-hero flag is on', async () => {
  await renderApp({ flags: { 'home-hero': true } });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(nativeHeaders()).toHaveLength(1);
  expect(nativeHeaders()[0].props).toMatchObject({
    title: 'Home',
    translucent: true,
    backgroundColor: 'transparent',
    color: colors.parchment,
    titleColor: colors.parchment,
    hideShadow: true,
  });
});

test('keeps the header transparent over the photo when the home-hero and middle-earth-theme flags are on', async () => {
  await renderApp({ flags: { 'home-hero': true, 'middle-earth-theme': true } });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(nativeHeaders()).toHaveLength(1);
  expect(nativeHeaders()[0].props).toMatchObject({
    title: 'Home',
    translucent: true,
    backgroundColor: 'transparent',
    color: colors.parchment,
    titleColor: colors.parchment,
    hideShadow: true,
  });
});

test('shows no hero image and no card when the home-hero flag is off', async () => {
  await renderApp({ flags: { ...allLinksOn, 'home-hero': false } });

  expect(await screen.findByText('Characters')).toBeOnTheScreen();
  expect(screen.queryByTestId('home-hero-image', { includeHiddenElements: true })).not.toBeOnTheScreen();
  expect(screen.queryByTestId('home-scroll')).not.toBeOnTheScreen();
  expect(screen.queryByTestId('home-card-characters')).not.toBeOnTheScreen();
  expect(screen.queryByTestId('home-card-works')).not.toBeOnTheScreen();
  expect(screen.queryByTestId('home-card-quiz')).not.toBeOnTheScreen();
});

test('shows no hero image and no card when the app cannot read flags', async () => {
  await renderAppWithoutFlags();

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(screen.queryByTestId('home-hero-image', { includeHiddenElements: true })).not.toBeOnTheScreen();
  expect(screen.queryByTestId('home-card-characters')).not.toBeOnTheScreen();
});

test('fades in the title, then slides in the cards one after the other, when the home-hero flag is on', async () => {
  await renderApp({ flags: { ...allLinksOn, 'home-hero': true } });

  const enteringOf = (element: ReturnType<typeof screen.getByText>) => element.parent?.props.entering;

  expect(enteringOf(await screen.findByText('Middle-earth Lore'))).toEqual({ name: 'FadeIn', duration: 600, delay: expect.any(Function) });
  expect(
    ['home-card-characters', 'home-card-works', 'home-card-quiz'].map((testID) => {
      let node = screen.getByTestId(testID).parent;
      while (node && node.props.entering === undefined) {
        node = node.parent;
      }
      return node?.props.entering;
    }),
  ).toEqual([
    { name: 'FadeInDown', duration: 500, delay: 200 },
    { name: 'FadeInDown', duration: 500, delay: 320 },
    { name: 'FadeInDown', duration: 500, delay: 440 },
  ]);
});

test('scales a pressed card to 0.97 when the home-hero flag is on', async () => {
  await renderApp({ flags: { ...allLinksOn, 'home-hero': true } });

  const card = await screen.findByTestId('home-card-works');

  await act(async () => {
    fireEvent(card, 'responderGrant', { nativeEvent: { timestamp: 0 }, persist: () => {} });
  });

  expect(StyleSheet.flatten(screen.getByTestId('home-card-works').props.style).transform).toEqual([{ scale: 0.97 }]);
});

test('keeps the photo and its overlay fixed behind the scrolling content when the home-hero flag is on', async () => {
  await renderApp({ flags: { ...allLinksOn, 'home-hero': true } });

  const fillsTheScreen = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 };
  const image = await screen.findByTestId('home-hero-image', { includeHiddenElements: true });
  const overlays = screen.container.queryAll(
    (node) => typeof node.type === 'string' && StyleSheet.flatten(node.props.style)?.backgroundImage === gradients.heroOverlay,
  );

  expect(StyleSheet.flatten(image.props.style)).toMatchObject(fillsTheScreen);
  expect(overlays).toHaveLength(1);
  expect(StyleSheet.flatten(overlays[0].props.style)).toMatchObject(fillsTheScreen);

  const scroll = screen.getByTestId('home-scroll');

  expect(scroll.props.contentInsetAdjustmentBehavior).toBe('automatic');
  expect(StyleSheet.flatten(scroll.props.contentContainerStyle)).toMatchObject({
    flexGrow: 1,
    justifyContent: 'flex-end',
    padding: 24,
    gap: 12,
    paddingBottom: 24,
  });
});
