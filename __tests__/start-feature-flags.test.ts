import { DdFlags } from '@datadog/mobile-react-native';
import { DatadogOpenFeatureProvider } from '@datadog/mobile-react-native-openfeature';
import { OpenFeature } from '@openfeature/react-sdk';
import { MultiProvider } from '@openfeature/web-sdk';

import * as developmentOverrides from '@/feature-flags/read-development-flag-overrides';
import * as installId from '@/feature-flags/read-install-id';
import { reportFlagEvaluations } from '@/feature-flags/report-flag-evaluations';
import { startFeatureFlags } from '@/feature-flags/start-feature-flags';

jest.mock('@/feature-flags/read-install-id');
jest.mock('@/feature-flags/read-development-flag-overrides');

const setUpStart = (overrides: string | undefined) => {
  jest.mocked(installId.readInstallId).mockResolvedValue('install-id');
  jest.mocked(developmentOverrides.readDevelopmentFlagOverrides).mockReturnValue(overrides);
  return {
    enable: jest.spyOn(DdFlags, 'enable').mockResolvedValue(),
    setContext: jest.spyOn(OpenFeature, 'setContext').mockResolvedValue(),
    setProviderAndWait: jest.spyOn(OpenFeature, 'setProviderAndWait').mockResolvedValue(),
  };
};

test('enables Datadog flags and targets the install id', async () => {
  const { enable, setContext, setProviderAndWait } = setUpStart(undefined);

  await startFeatureFlags();

  expect(enable).toHaveBeenCalledTimes(1);
  expect(setContext).toHaveBeenCalledWith({ targetingKey: 'install-id' });
  expect(setProviderAndWait).toHaveBeenCalledWith(expect.any(DatadogOpenFeatureProvider));
});

test('puts development overrides in front of Datadog', async () => {
  const { setProviderAndWait } = setUpStart('{"characters-list": true}');

  await startFeatureFlags();

  expect(setProviderAndWait).toHaveBeenCalledWith(expect.any(MultiProvider));
});

test('adds the flag evaluation hook before it sets the provider', async () => {
  const { setProviderAndWait } = setUpStart(undefined);
  const addHooks = jest.spyOn(OpenFeature, 'addHooks');

  await startFeatureFlags();

  expect(addHooks).toHaveBeenCalledWith(reportFlagEvaluations);
  expect(addHooks.mock.invocationCallOrder.at(-1)).toBeLessThan(
    setProviderAndWait.mock.invocationCallOrder.at(-1) ?? 0,
  );
});
