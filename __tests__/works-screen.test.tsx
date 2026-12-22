import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Platform, StyleSheet } from 'react-native';

import { middleEarthWorks } from '@/lore/middle-earth-works';
import { colors, fonts, shadows } from '@/theme/theme';

import { renderApp, renderAppWithoutFlags } from '../test-utils/render-app';

jest.mock('@/feature-flags/start-feature-flags');

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context/jest/mock').default,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 48, left: 0 }),
}));

afterEach(() => {
  jest.restoreAllMocks();
});

type HostElement = Awaited<ReturnType<typeof screen.findByTestId>>;

const sectionTitles = ['Books', 'Movies', 'TV shows'];
const worksOfKind = (kind: string) => middleEarthWorks.filter((work) => work.kind === kind);

const findAncestor = (element: HostElement, type: string) => {
  let current = element.parent;
  while (current && current.type !== type) {
    current = current.parent;
  }
  if (!current) {
    throw new Error(`No ${type} above ${element.props.testID}`);
  }
  return current;
};

// The list renders its first rows only, so scroll to the end, as a user does, to render the rest.
const renderAllWorks = async () => {
  await renderApp({ initialUrl: '/works', flags: { 'media-library': true } });
  const list = findAncestor(await screen.findByTestId('work-the-hobbit'), 'RCTScrollView');
  await fireEvent(list, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } } });
  await fireEvent(list, 'contentSizeChange', 400, 3000);
  await fireEvent.scroll(list, {
    nativeEvent: {
      contentOffset: { x: 0, y: 2200 },
      contentSize: { width: 400, height: 3000 },
      layoutMeasurement: { width: 400, height: 800 },
    },
  });
  await screen.findByTestId('work-the-rings-of-power');
  return list;
};

const textOf = (element: HostElement) => String(element.props.children);

test('shows a SectionList with the sections Books, Movies and TV shows, in that order', async () => {
  const list = await renderAllWorks();

  expect(list.props.data.map((section: { title: string }) => section.title)).toEqual(sectionTitles);
  expect(screen.getAllByRole('header').map(textOf)).toEqual(sectionTitles);
});

test('shows every work in its section, in the order of the data', async () => {
  await renderAllWorks();

  const order = screen
    .getAllByText(/./)
    .map(textOf)
    .filter((text) => sectionTitles.includes(text) || middleEarthWorks.some((work) => work.title === text));

  expect(order).toEqual([
    'Books',
    ...worksOfKind('book').map((work) => work.title),
    'Movies',
    ...worksOfKind('movie').map((work) => work.title),
    'TV shows',
    ...worksOfKind('tv-show').map((work) => work.title),
  ]);
  expect(screen.getAllByTestId(/^work-/).map((row) => row.props.testID)).toEqual(
    middleEarthWorks.map((work) => `work-${work.id}`),
  );
});

test('shows the title, then the year, then the summary of each work, each as its own text', async () => {
  await renderAllWorks();

  middleEarthWorks.forEach((work) => {
    const texts = within(screen.getByTestId(`work-${work.id}`))
      .getAllByText(/./)
      .map(textOf);
    expect(texts).toEqual([work.title, String(work.year), work.summary]);
  });
});

test('reads each work as one item', async () => {
  await renderAllWorks();

  middleEarthWorks.forEach((work) => {
    expect(screen.getByTestId(`work-${work.id}`).props.accessible).toBe(true);
  });
});

test('has the header title Books and screen', async () => {
  await renderApp({ initialUrl: '/works', flags: { 'media-library': true } });

  const screenView = findAncestor(await screen.findByTestId('work-the-hobbit'), 'RNSScreen');
  const headerConfig = screenView.children.find(
    (child) => typeof child !== 'string' && child.type === 'RNSScreenStackHeaderConfig',
  );

  expect(headerConfig).toBeDefined();
  expect(typeof headerConfig !== 'string' && headerConfig?.props.title).toBe('Books and screen');
});

test('redirects a direct link to home when the media-library flag is off', async () => {
  const result = await renderApp({ initialUrl: '/works', flags: { 'media-library': false } });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
  expect(screen.queryByText('The Hobbit')).not.toBeOnTheScreen();
});

test('redirects to home when the app cannot read flags', async () => {
  const result = await renderAppWithoutFlags({ initialUrl: '/works' });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
  expect(screen.queryByText('The Hobbit')).not.toBeOnTheScreen();
});

test('redirects to home with the production flags', async () => {
  const result = await renderApp({ initialUrl: '/works' });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
});

test('goes back to home without a second home screen when opened from home with the flag off', async () => {
  const result = await renderApp({ flags: { 'media-library': false } });

  await act(async () => {
    router.push('/works');
  });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
  expect(router.canGoBack()).toBe(false);
});

test('shows section headers in the Middle-earth theme', async () => {
  await renderApp({ initialUrl: '/works', flags: { 'media-library': true, 'middle-earth-theme': true } });

  const sectionStyle = StyleSheet.flatten((await screen.findByText('Books')).props.style);

  expect(sectionStyle.fontFamily).toBe(fonts.title);
  expect(sectionStyle.color).toBe(colors.ink);
});

test('keeps the last work above the Android navigation bar', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  await renderApp({ initialUrl: '/works', flags: { 'media-library': true } });

  const list = await screen.findByTestId('works-list');

  expect(StyleSheet.flatten(list.props.contentContainerStyle).paddingBottom).toBe(64);
});

// LOTR-13: the works gallery, behind the works-gallery flag.
const galleryFlags = { 'media-library': true, 'works-gallery': true };

const kindOfSection: Record<string, string> = { Books: 'book', Movies: 'movie', 'TV shows': 'tv-show' };

test('shows the old list when the works-gallery flag is off', async () => {
  await renderApp({ initialUrl: '/works', flags: { 'media-library': true, 'works-gallery': false } });

  expect(await screen.findByTestId('works-list')).toBeOnTheScreen();
  expect(screen.queryByTestId('works-gallery')).not.toBeOnTheScreen();
  expect(screen.getByText(middleEarthWorks[0].summary)).toBeOnTheScreen();
});

test('shows the gallery in a vertical ScrollView when the works-gallery flag is on', async () => {
  await renderApp({ initialUrl: '/works', flags: galleryFlags });

  const gallery = await screen.findByTestId('works-gallery');

  expect(gallery.type).toBe('RCTScrollView');
  expect(gallery.props.horizontal).toBeFalsy();
  expect(gallery.props.contentInsetAdjustmentBehavior).toBe('automatic');
  expect(screen.queryByTestId('works-list')).not.toBeOnTheScreen();
  expect(screen.queryByText(middleEarthWorks[0].summary)).not.toBeOnTheScreen();
});

test('shows the 3 section titles in order, as headers in the theme title font', async () => {
  await renderApp({ initialUrl: '/works', flags: galleryFlags });
  await screen.findByTestId('works-gallery');

  const headers = screen.getAllByRole('header');

  expect(headers.map(textOf)).toEqual(sectionTitles);
  headers.forEach((header) => {
    const style = StyleSheet.flatten(header.props.style);
    expect(style.fontFamily).toBe(fonts.title);
    expect(style.fontSize).toBe(24);
    expect(style.color).toBe(colors.ink);
  });
});

test('shows the 11 cards in order', async () => {
  await renderApp({ initialUrl: '/works', flags: galleryFlags });
  await screen.findByTestId('works-gallery');

  expect(screen.getAllByTestId(/^work-/).map((card) => card.props.testID)).toEqual(
    middleEarthWorks.map((work) => `work-${work.id}`),
  );
});

test.each(sectionTitles)('shows the %s cards in a horizontal FlatList that snaps card by card', async (title) => {
  await renderApp({ initialUrl: '/works', flags: galleryFlags });
  await screen.findByTestId('works-gallery');

  const works = worksOfKind(kindOfSection[title]);
  const row = findAncestor(screen.getByTestId(`work-${works[0].id}`), 'RCTScrollView');

  expect(row.props.horizontal).toBe(true);
  expect(row.props.data.map((work: { id: string }) => work.id)).toEqual(works.map((work) => work.id));
  expect(row.props.showsHorizontalScrollIndicator).toBe(false);
  expect(row.props.snapToInterval).toBe(140 + 12);
  expect(row.props.decelerationRate).toBe('fast');
  expect(StyleSheet.flatten(row.props.contentContainerStyle)).toMatchObject({ gap: 12, paddingHorizontal: 16 });
});

test('shows each card as a link with its title and year', async () => {
  await renderApp({ initialUrl: '/works', flags: galleryFlags });
  await screen.findByTestId('works-gallery');

  middleEarthWorks.forEach((work) => {
    const card = screen.getByTestId(`work-${work.id}`);
    expect(card.props.accessibilityRole).toBe('link');
    expect(card.props.accessibilityLabel).toBe(`${work.title}, ${work.year}`);
    expect(StyleSheet.flatten(card.props.style).width).toBe(140);
    expect(
      within(card)
        .getAllByText(/./)
        .map(textOf),
    ).toEqual([work.title, String(work.year)]);
  });
});

test('shows the card title and year in the theme fonts', async () => {
  await renderApp({ initialUrl: '/works', flags: galleryFlags });

  const card = await screen.findByTestId('work-the-hobbit');
  const title = within(card).getByText('The Hobbit');
  const titleStyle = StyleSheet.flatten(title.props.style);
  const yearStyle = StyleSheet.flatten(within(card).getByText('1937').props.style);

  expect(title.props.numberOfLines).toBe(2);
  expect(titleStyle).toMatchObject({ fontFamily: fonts.title, fontSize: 14, color: colors.ink });
  expect(yearStyle).toMatchObject({ fontFamily: fonts.text, fontSize: 13, color: colors.inkMuted });
});

test('scales a card to 0.97 while it is pressed', async () => {
  await renderApp({ initialUrl: '/works', flags: galleryFlags });

  const card = await screen.findByTestId('work-the-hobbit');
  expect(StyleSheet.flatten(card.props.style).transform).toBeUndefined();

  await fireEvent(card, 'responderGrant', { nativeEvent: { timestamp: Date.now() }, persist: () => {} });

  expect(StyleSheet.flatten(screen.getByTestId('work-the-hobbit').props.style).transform).toEqual([{ scale: 0.97 }]);
});

test('keeps the end of the gallery above the Android navigation bar', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  await renderApp({ initialUrl: '/works', flags: galleryFlags });

  const gallery = await screen.findByTestId('works-gallery');

  expect(StyleSheet.flatten(gallery.props.contentContainerStyle).paddingBottom).toBe(64);
});

test('redirects to home when the works-gallery flag is on but the media-library flag is off', async () => {
  const result = await renderApp({ initialUrl: '/works', flags: { 'media-library': false, 'works-gallery': true } });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');
});

test('shows each card cover as a 140x210 expo-image with rounded corners, a shadow and a 200 ms transition', async () => {
  await renderApp({ initialUrl: '/works', flags: galleryFlags });
  await screen.findByTestId('works-gallery');

  middleEarthWorks.forEach((work) => {
    const card = screen.getByTestId(`work-${work.id}`);
    const cover = card.children.find((child) => typeof child !== 'string' && child.type.includes('ExpoImage'));

    expect(cover).toBeDefined();
    if (cover === undefined || typeof cover === 'string') {
      return;
    }
    expect(cover.props.transition).toEqual({ duration: 200 });
    expect(StyleSheet.flatten(cover.props.style)).toMatchObject({
      width: 140,
      height: 210,
      borderRadius: 8,
      boxShadow: shadows.card,
    });
  });
});
