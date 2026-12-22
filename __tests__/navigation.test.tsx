import { act, screen, userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderApp } from '../test-utils/render-app';

jest.mock('@/feature-flags/start-feature-flags');

const GANDALF_ID = '5cd99d4bde30eff6ebccfea0';

test("goes from home to Gandalf's detail screen and back", async () => {
  const result = await renderApp({ flags: { 'characters-list': true } });

  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/');

  await userEvent.press(await screen.findByText('Characters'));
  expect(await screen.findByText('Frodo Baggins')).toBeOnTheScreen();
  expect(result.getPathname()).toBe('/characters');

  await userEvent.press(screen.getByTestId(`character-${GANDALF_ID}`));
  expect(await screen.findByTestId('character-detail')).toBeOnTheScreen();
  expect(result.getPathname()).toBe(`/characters/${GANDALF_ID}`);

  await act(async () => {
    router.back();
  });
  expect(result.getPathname()).toBe('/characters');
  expect(screen.queryByTestId('character-detail')).not.toBeOnTheScreen();
  expect(await screen.findByText('Frodo Baggins')).toBeOnTheScreen();

  await act(async () => {
    router.back();
  });
  expect(result.getPathname()).toBe('/');
  expect(await screen.findByText('Middle-earth Lore')).toBeOnTheScreen();
  expect(screen.queryByText('Frodo Baggins')).not.toBeOnTheScreen();
});
