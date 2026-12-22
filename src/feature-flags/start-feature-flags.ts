import { DdFlags } from '@datadog/mobile-react-native';
import { DatadogOpenFeatureProvider } from '@datadog/mobile-react-native-openfeature';
import { OpenFeature } from '@openfeature/react-sdk';
import { FirstMatchStrategy, MultiProvider, TypedInMemoryProvider } from '@openfeature/web-sdk';
import type { InMemoryFlagConfiguration, Provider } from '@openfeature/web-sdk';

import { parseFlagOverrides } from '@/feature-flags/parse-flag-overrides';
import { readDevelopmentFlagOverrides } from '@/feature-flags/read-development-flag-overrides';
import { readInstallId } from '@/feature-flags/read-install-id';
import { reportFlagEvaluations } from '@/feature-flags/report-flag-evaluations';

const createFlagProvider = (overrides: InMemoryFlagConfiguration): Provider =>
  Object.keys(overrides).length === 0
    ? new DatadogOpenFeatureProvider()
    : new MultiProvider(
        [
          { provider: new TypedInMemoryProvider(overrides), name: 'development-overrides' },
          { provider: new DatadogOpenFeatureProvider(), name: 'datadog' },
        ],
        new FirstMatchStrategy(),
      );

export const startFeatureFlags = async (): Promise<void> => {
  OpenFeature.addHooks(reportFlagEvaluations);
  const [targetingKey] = await Promise.all([readInstallId(), DdFlags.enable()]);
  await OpenFeature.setContext({ targetingKey });
  await OpenFeature.setProviderAndWait(createFlagProvider(parseFlagOverrides(readDevelopmentFlagOverrides())));
};
