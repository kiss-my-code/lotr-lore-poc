import { DdRumReactNavigationTracking } from '@datadog/mobile-react-navigation';
import { act, screen, userEvent } from '@testing-library/react-native';

import { changeFlags, renderApp } from '../test-utils/render-app';

jest.mock('@/feature-flags/start-feature-flags');

// In Jest the native stack draws each header as one RNSScreenStackHeaderConfig element with props and no children.
const nativeHeaders = () => screen.container.queryAll((node) => node.type === 'RNSScreenStackHeaderConfig');

test('renders the home screen and tracks navigation as RUM views', async () => {
  const startTrackingViews = jest
    .spyOn(DdRumReactNavigationTracking, 'startTrackingViews')
    .mockImplementation(() => undefined);

  await renderApp();

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(startTrackingViews).toHaveBeenCalledTimes(1);
});

test('shows the themed header', async () => {
  await renderApp({ flags: { 'middle-earth-theme': true } });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  const homeHeader = nativeHeaders()[0];
  expect(homeHeader.props.titleFontFamily).toBe('Cinzel-Bold');
  expect(homeHeader.props.backgroundColor).toBe('#F4E9D0');
});

test('keeps the plain header when the theme flag is off', async () => {
  await renderApp();

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  const homeHeader = nativeHeaders()[0];
  expect(homeHeader.props.title).toBe('Home');
  expect(homeHeader.props.titleFontFamily).not.toBe('Cinzel-Bold');
});

test('keeps the current screen when the theme flag turns on after the app started', async () => {
  const result = await renderApp({ flags: { 'characters-list': true } });

  await userEvent.press(await screen.findByText('Characters'));
  const frodoBefore = await screen.findByText('Frodo Baggins');
  expect(nativeHeaders().at(-1)?.props.titleFontFamily).not.toBe('Cinzel-Bold');

  await act(async () => {
    await changeFlags({ 'middle-earth-theme': true });
  });

  expect(result.getPathname()).toBe('/characters');
  // The same element, so the navigator and the screen were not remounted.
  expect(screen.getByText('Frodo Baggins')).toBe(frodoBefore);
  const charactersHeader = nativeHeaders().at(-1);
  expect(charactersHeader?.props.title).toBe('Characters');
  expect(charactersHeader?.props.titleFontFamily).toBe('Cinzel-Bold');
  expect(charactersHeader?.props.backgroundColor).toBe('#F4E9D0');
});
