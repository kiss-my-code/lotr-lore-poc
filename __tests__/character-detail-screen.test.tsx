import { act, screen, userEvent, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Platform, StyleSheet } from 'react-native';

import { characterSummaries } from '@/lore/main-character-summaries';
import { mainCharacters } from '@/lore/main-characters.generated';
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

const GANDALF_ID = '5cd99d4bde30eff6ebccfea0';

// In Jest the native stack draws each header as one RNSScreenStackHeaderConfig element with props and no children.
const nativeHeaders = () => screen.container.queryAll((node) => node.type === 'RNSScreenStackHeaderConfig');

test('shows the name, the race, then the summary, in that order', async () => {
  await renderApp({ initialUrl: `/characters/${GANDALF_ID}`, flags: { 'characters-list': true } });

  const detail = await screen.findByTestId('character-detail');
  const texts = within(detail)
    .getAllByText(/./)
    .map((text) => text.props.children);

  expect(texts).toEqual(['Gandalf', 'Maiar', characterSummaries[GANDALF_ID]]);
});

test.each(mainCharacters.map((character) => [character.name, character]))(
  'shows %s with the name and race as The One API gives them',
  async (_name, character) => {
    await renderApp({ initialUrl: `/characters/${character.id}`, flags: { 'characters-list': true } });

    const detail = await screen.findByTestId('character-detail');
    expect(within(detail).getByText(character.name)).toBeOnTheScreen();
    expect(within(detail).getByText(character.race)).toBeOnTheScreen();
    expect(within(detail).getByText(characterSummaries[character.id])).toBeOnTheScreen();
  },
);

test('opens the detail screen when a character is tapped in the list', async () => {
  const result = await renderApp({ initialUrl: '/characters', flags: { 'characters-list': true } });

  await userEvent.press(await screen.findByTestId('character-5cd99d4bde30eff6ebccfbe6'));

  expect(result.getPathname()).toBe('/characters/5cd99d4bde30eff6ebccfbe6');
  const detail = await screen.findByTestId('character-detail');
  expect(within(detail).getByText('Aragorn II Elessar')).toBeOnTheScreen();
  expect(within(detail).getByText('Human')).toBeOnTheScreen();
});

test('shows "Character not found" for an unknown id, with a link back to the list', async () => {
  const result = await renderApp({ initialUrl: '/characters/not-a-real-id', flags: { 'characters-list': true } });

  expect(await screen.findByText('Character not found')).toBeOnTheScreen();
  expect(screen.queryByTestId('character-detail')).not.toBeOnTheScreen();

  await userEvent.press(screen.getByText('Back to Characters'));

  expect(result.getPathname()).toBe('/characters');
  expect(await screen.findByText('Frodo Baggins')).toBeOnTheScreen();
});

test('replaces the not-found screen with the Characters list when it was opened by a direct link', async () => {
  const result = await renderApp({ initialUrl: '/characters/not-a-real-id', flags: { 'characters-list': true } });

  await userEvent.press(await screen.findByText('Back to Characters'));

  expect(result.getPathname()).toBe('/characters');
  expect(await screen.findByText('Frodo Baggins')).toBeOnTheScreen();
  expect(router.canGoBack()).toBe(false);
  expect(screen.queryByText('Character not found')).not.toBeOnTheScreen();
});

test('goes back to the existing Characters list when the not-found screen was opened from the list', async () => {
  const result = await renderApp({ initialUrl: '/characters', flags: { 'characters-list': true } });
  await screen.findByText('Frodo Baggins');

  await act(async () => {
    router.push('/characters/not-a-real-id');
  });
  await userEvent.press(await screen.findByText('Back to Characters'));

  expect(result.getPathname()).toBe('/characters');
  expect(router.canGoBack()).toBe(false);
  expect(screen.queryByText('Character not found')).not.toBeOnTheScreen();
});

test('goes back from a detail screen to the Characters list', async () => {
  const result = await renderApp({ initialUrl: '/characters', flags: { 'characters-list': true } });

  await userEvent.press(await screen.findByTestId('character-5cd99d4bde30eff6ebccfea0'));
  expect(await screen.findByTestId('character-detail')).toBeOnTheScreen();

  await act(async () => {
    router.back();
  });

  expect(result.getPathname()).toBe('/characters');
  expect(await screen.findByText('Frodo Baggins')).toBeOnTheScreen();
  expect(screen.queryByTestId('character-detail')).not.toBeOnTheScreen();
});

test('redirects a direct link to home when the characters-list flag is off', async () => {
  const result = await renderApp({ initialUrl: `/characters/${GANDALF_ID}`, flags: { 'characters-list': false } });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
  expect(screen.queryByText('Gandalf')).not.toBeOnTheScreen();
});

test('redirects an unknown id to home when the characters-list flag is off', async () => {
  const result = await renderApp({ initialUrl: '/characters/not-a-real-id', flags: { 'characters-list': false } });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
  expect(screen.queryByText('Character not found')).not.toBeOnTheScreen();
});

test('redirects to home when the app cannot read flags', async () => {
  const result = await renderAppWithoutFlags({ initialUrl: `/characters/${GANDALF_ID}` });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
});

test('goes back to home without a second home screen when opened from home with the flag off', async () => {
  const result = await renderApp({ flags: { 'characters-list': false } });

  await act(async () => {
    router.push(`/characters/${GANDALF_ID}`);
  });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
  expect(router.canGoBack()).toBe(false);
});

test("shows the character's name as the header title", async () => {
  await renderApp({ initialUrl: `/characters/${GANDALF_ID}`, flags: { 'characters-list': true } });

  expect(await screen.findByTestId('character-detail')).toBeOnTheScreen();

  // A direct link opens only the detail screen, so its header is the one on top.
  expect(nativeHeaders()).toHaveLength(1);
  const detailHeader = nativeHeaders().at(-1);
  expect(detailHeader?.props.title).toBe('Gandalf');
});

test('shows Not found as the header title for an unknown id', async () => {
  await renderApp({ initialUrl: '/characters/not-a-real-id', flags: { 'characters-list': true } });

  expect(await screen.findByText('Character not found')).toBeOnTheScreen();

  // A direct link opens only the not-found screen, so its header is the one on top.
  expect(nativeHeaders()).toHaveLength(1);
  const notFoundHeader = nativeHeaders().at(-1);
  expect(notFoundHeader?.props.title).toBe('Not found');
});

test('shows the race in the Middle-earth theme', async () => {
  await renderApp({
    initialUrl: '/characters/5cd99d4bde30eff6ebccfbe6',
    flags: { 'characters-list': true, 'middle-earth-theme': true },
  });

  const detail = await screen.findByTestId('character-detail');
  expect(within(detail).getByText('Aragorn II Elessar')).toBeOnTheScreen();
  const raceStyle = StyleSheet.flatten(within(detail).getByText('Human').props.style);

  expect(raceStyle.fontFamily).toBe(fonts.text);
  expect(raceStyle.color).toBe(colors.inkMuted);
});

test('keeps the end of the summary above the Android navigation bar', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  await renderApp({ initialUrl: `/characters/${GANDALF_ID}`, flags: { 'characters-list': true } });

  const scroll = await screen.findByTestId('character-detail-scroll');

  expect(StyleSheet.flatten(scroll.props.contentContainerStyle).paddingBottom).toBe(64);
});
