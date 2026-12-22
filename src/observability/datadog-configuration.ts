import { DatadogProviderConfiguration, TrackingConsent } from '@datadog/mobile-react-native';

export const datadogConfiguration = new DatadogProviderConfiguration(
  'pub118065c4e0a9a5144c53cbd786e5a3fe',
  'poc-mobile',
  TrackingConsent.GRANTED,
  {
    site: 'US1',
    rumConfiguration: {
      applicationId: 'ced52ea6-5edb-408c-8d3e-f88afc8197be',
      trackInteractions: true,
      trackResources: true,
      trackErrors: true,
      nativeCrashReportEnabled: true,
    },
    logsConfiguration: {},
    traceConfiguration: {},
  },
);
