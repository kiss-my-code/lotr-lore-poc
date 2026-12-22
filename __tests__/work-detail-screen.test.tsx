import { act, screen, userEvent, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Dimensions, Platform, StyleSheet, View } from 'react-native';

import { middleEarthWorks } from '@/lore/middle-earth-works';
import { colors, fonts, shadows } from '@/theme/theme';

import { renderApp, renderAppWithoutFlags } from '../test-utils/render-app';

jest.mock('@/feature-flags/start-feature-flags');

// Reanimated cannot load in this Jest setup, so expo-router/testing-library mocks it as an empty object.
// The detail screen gets a small stand-in on that mock: Animated.View is a plain View that keeps its entering prop,
// and FadeIn.duration(ms) returns { fadeInMs: ms }.
Object.assign(jest.requireMock<Record<string, unknown>>('react-native-reanimated'), {
  __esModule: true,
  default: { View },
  FadeIn: { duration: (ms: number) => ({ fadeInMs: ms }) },
});

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context/jest/mock').default,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 48, left: 0 }),
}));

afterEach(() => {
  jest.restoreAllMocks();
});

const galleryFlags = { 'media-library': true, 'works-gallery': true };

const TWO_TOWERS_MOVIE = 'the-two-towers-movie';

// In Jest the native stack draws each header as one RNSScreenStackHeaderConfig element with props and no children.
const nativeHeaders = () => screen.container.queryAll((node) => node.type === 'RNSScreenStackHeaderConfig');

const textOf = (element: { props: { children?: unknown } }) => String(element.props.children);

test('opens the detail screen when a movie card is tapped in the gallery', async () => {
  const result = await renderApp({ initialUrl: '/works', flags: galleryFlags });

  await userEvent.press(await screen.findByTestId(`work-${TWO_TOWERS_MOVIE}`));

  expect(result.getPathname()).toBe(`/works/${TWO_TOWERS_MOVIE}`);
  const detail = await screen.findByTestId('work-detail');
  expect(within(detail).getByText('The Lord of the Rings: The Two Towers')).toBeOnTheScreen();
  expect(within(detail).getByText('Movie, 2002')).toBeOnTheScreen();
});

test('goes back from the detail screen to the gallery', async () => {
  const result = await renderApp({ initialUrl: '/works', flags: galleryFlags });

  await userEvent.press(await screen.findByTestId(`work-${TWO_TOWERS_MOVIE}`));
  expect(await screen.findByTestId('work-detail')).toBeOnTheScreen();

  await act(async () => {
    router.back();
  });

  expect(result.getPathname()).toBe('/works');
  expect(await screen.findByTestId('works-gallery')).toBeOnTheScreen();
  expect(screen.queryByTestId('work-detail')).not.toBeOnTheScreen();
});

test.each(middleEarthWorks.map((work) => [work.id, work]))(
  'shows the title, the kind and year, then the summary of %s, in that order',
  async (_id, work) => {
    await renderApp({ initialUrl: `/works/${work.id}`, flags: galleryFlags });

    const detail = await screen.findByTestId('work-detail');
    const kind = { book: 'Book', movie: 'Movie', 'tv-show': 'TV show' }[work.kind];

    expect(
      within(detail)
        .getAllByText(/./)
        .map(textOf),
    ).toEqual([work.title, `${kind}, ${work.year}`, work.summary]);
  },
);

test.each([
  ['the-hobbit', 'Book'],
  [TWO_TOWERS_MOVIE, 'Movie'],
  ['the-rings-of-power', 'TV show'],
])('shows the kind of %s as the header title: %s', async (id, title) => {
  await renderApp({ initialUrl: `/works/${id}`, flags: galleryFlags });

  expect(await screen.findByTestId('work-detail')).toBeOnTheScreen();

  // A direct link opens only the detail screen, so its header is the one on top.
  expect(nativeHeaders()).toHaveLength(1);
  expect(nativeHeaders().at(-1)?.props.title).toBe(title);
});

test('shows the texts in the theme fonts, and the summary aligned left', async () => {
  await renderApp({ initialUrl: `/works/${TWO_TOWERS_MOVIE}`, flags: galleryFlags });

  const detail = await screen.findByTestId('work-detail');
  const style = (text: string) => StyleSheet.flatten(within(detail).getByText(text).props.style);
  const work = middleEarthWorks.find((middleEarthWork) => middleEarthWork.id === TWO_TOWERS_MOVIE);

  expect(style('The Lord of the Rings: The Two Towers')).toMatchObject({
    fontFamily: fonts.title,
    fontSize: 26,
    color: colors.ink,
  });
  expect(style('Movie, 2002')).toMatchObject({ fontFamily: fonts.text, fontSize: 16, color: colors.inkMuted });
  expect(style(work?.summary ?? '')).toMatchObject({
    fontFamily: fonts.text,
    fontSize: 18,
    lineHeight: 28,
    color: colors.ink,
    textAlign: 'left',
  });
});

test('shows the cover fading in over 400 ms', async () => {
  await renderApp({ initialUrl: `/works/${TWO_TOWERS_MOVIE}`, flags: galleryFlags });

  const detail = await screen.findByTestId('work-detail');
  const animated = detail.children.find((child) => typeof child !== 'string' && child.props.entering);

  expect(typeof animated !== 'string' && animated?.props.entering).toEqual({ fadeInMs: 400 });
});

test('shows the cover at 60% of the screen width, ratio 2:3, with rounded corners and a shadow', async () => {
  await renderApp({ initialUrl: `/works/${TWO_TOWERS_MOVIE}`, flags: galleryFlags });

  const detail = await screen.findByTestId('work-detail');
  const covers = screen.container.queryAll((node) => node.type.includes('ExpoImage'));

  expect(covers).toHaveLength(1);
  expect(within(detail).getByText('Movie, 2002')).toBeOnTheScreen();
  expect(StyleSheet.flatten(covers[0].props.style)).toMatchObject({
    width: Dimensions.get('window').width * 0.6,
    aspectRatio: 2 / 3,
    borderRadius: 12,
    boxShadow: shadows.card,
  });
});

test('centers the content', async () => {
  await renderApp({ initialUrl: `/works/${TWO_TOWERS_MOVIE}`, flags: galleryFlags });

  const detail = await screen.findByTestId('work-detail');

  expect(StyleSheet.flatten(detail.props.style).alignItems).toBe('center');
});

test('shows the content in a vertical ScrollView above the Android navigation bar', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  await renderApp({ initialUrl: `/works/${TWO_TOWERS_MOVIE}`, flags: galleryFlags });

  const scroll = await screen.findByTestId('work-detail-scroll');

  expect(scroll.type).toBe('RCTScrollView');
  expect(scroll.props.horizontal).toBeFalsy();
  expect(scroll.props.contentInsetAdjustmentBehavior).toBe('automatic');
  expect(StyleSheet.flatten(scroll.props.contentContainerStyle).paddingBottom).toBe(64);
});

test('shows "Work not found" for an unknown id, with a link back to Books and screen', async () => {
  const result = await renderApp({ initialUrl: '/works/not-a-real-id', flags: galleryFlags });

  const notFound = await screen.findByText('Work not found');
  expect(StyleSheet.flatten(notFound.props.style)).toMatchObject({ fontFamily: fonts.title, fontSize: 26 });
  expect(screen.queryByTestId('work-detail')).not.toBeOnTheScreen();

  await userEvent.press(screen.getByText('Back to Books and screen'));

  expect(result.getPathname()).toBe('/works');
  expect(await screen.findByTestId('works-gallery')).toBeOnTheScreen();
  expect(router.canGoBack()).toBe(false);
  expect(screen.queryByText('Work not found')).not.toBeOnTheScreen();
});

test('goes back to the existing gallery when the not-found screen was opened from it', async () => {
  const result = await renderApp({ initialUrl: '/works', flags: galleryFlags });
  await screen.findByTestId('works-gallery');

  await act(async () => {
    router.push('/works/not-a-real-id');
  });
  await userEvent.press(await screen.findByText('Back to Books and screen'));

  expect(result.getPathname()).toBe('/works');
  expect(router.canGoBack()).toBe(false);
  expect(screen.queryByText('Work not found')).not.toBeOnTheScreen();
});

test('shows Not found as the header title for an unknown id', async () => {
  await renderApp({ initialUrl: '/works/not-a-real-id', flags: galleryFlags });

  expect(await screen.findByText('Work not found')).toBeOnTheScreen();

  // A direct link opens only the not-found screen, so its header is the one on top.
  expect(nativeHeaders()).toHaveLength(1);
  expect(nativeHeaders().at(-1)?.props.title).toBe('Not found');
});

test.each([
  ['media-library', { 'media-library': false, 'works-gallery': true }],
  ['works-gallery', { 'media-library': true, 'works-gallery': false }],
])('redirects a direct link to home when the %s flag is off', async (_flag, flags) => {
  const result = await renderApp({ initialUrl: `/works/${TWO_TOWERS_MOVIE}`, flags });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
  expect(screen.queryByTestId('work-detail')).not.toBeOnTheScreen();
});

test('redirects an unknown id to home when the works-gallery flag is off', async () => {
  const result = await renderApp({
    initialUrl: '/works/not-a-real-id',
    flags: { 'media-library': true, 'works-gallery': false },
  });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
  expect(screen.queryByText('Work not found')).not.toBeOnTheScreen();
});

test('redirects to home with the production flags', async () => {
  const result = await renderApp({ initialUrl: `/works/${TWO_TOWERS_MOVIE}` });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
});

test('redirects to home when the app cannot read flags', async () => {
  const result = await renderAppWithoutFlags({ initialUrl: `/works/${TWO_TOWERS_MOVIE}` });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
  expect(screen.queryByTestId('work-detail')).not.toBeOnTheScreen();
});

test('goes back to home without a second home screen when opened from home with the flag off', async () => {
  const result = await renderApp({ flags: { 'media-library': true, 'works-gallery': false } });

  await act(async () => {
    router.push(`/works/${TWO_TOWERS_MOVIE}`);
  });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
  expect(router.canGoBack()).toBe(false);
});
