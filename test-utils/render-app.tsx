import { InMemoryProvider, OpenFeature } from '@openfeature/react-sdk';
import { renderRouter } from 'expo-router/testing-library';

import { type FlagValues, productionFlags } from './production-flags';

type RenderAppOptions = {
  initialUrl?: string;
  // Replaces single production flag values for this test.
  flags?: Partial<FlagValues>;
};

const toInMemoryFlags = (values: FlagValues) =>
  Object.fromEntries(
    Object.entries(values).map(([key, value]) => [
      key,
      { variants: { value }, defaultVariant: 'value', disabled: false },
    ]),
  );

// The flag values of the app rendered last by renderApp.
let currentFlags: FlagValues = productionFlags;

// Renders the real app from src/app, root layout included, with the production flag values.
export const renderApp = async ({ initialUrl = '/', flags = {} }: RenderAppOptions = {}) => {
  currentFlags = { ...productionFlags, ...flags };
  await OpenFeature.clearProviders();
  await OpenFeature.setProviderAndWait(new InMemoryProvider(toInMemoryFlags(currentFlags)));

  return renderRouter('./src/app', { initialUrl });
};

// Changes flag values after renderApp, as when new values reach a running app. Wrap the call in act().
export const changeFlags = async (flags: Partial<FlagValues>) => {
  currentFlags = { ...currentFlags, ...flags };
  await (OpenFeature.getProvider() as InMemoryProvider).putConfiguration(toInMemoryFlags(currentFlags));
};

// Renders the real app with no flag provider, as when the app cannot read flags.
export const renderAppWithoutFlags = async ({ initialUrl = '/' }: Pick<RenderAppOptions, 'initialUrl'> = {}) => {
  await OpenFeature.clearProviders();

  return renderRouter('./src/app', { initialUrl });
};
