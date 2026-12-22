import { DdRum } from '@datadog/mobile-react-native';
import { OpenFeature } from '@openfeature/react-sdk';
import { TypedInMemoryProvider } from '@openfeature/web-sdk';

import { reportFlagEvaluations } from '@/feature-flags/report-flag-evaluations';

const domain = 'report-flag-evaluations-test';

const readFlagsWithHook = async () => {
  await OpenFeature.setProviderAndWait(
    domain,
    new TypedInMemoryProvider({
      'characters-list': { variants: { on: true, off: false }, defaultVariant: 'on', disabled: false },
      'character-quiz': {
        variants: { five: 'five-questions', off: 'off' },
        defaultVariant: 'five',
        disabled: false,
      },
    }),
  );
  return OpenFeature.getClient(domain).addHooks(reportFlagEvaluations);
};

afterEach(() => {
  jest.mocked(DdRum.addFeatureFlagEvaluation).mockClear();
});

test('reports the key and value of a boolean flag', async () => {
  const client = await readFlagsWithHook();

  expect(client.getBooleanValue('characters-list', false)).toBe(true);

  expect(DdRum.addFeatureFlagEvaluation).toHaveBeenCalledWith('characters-list', true);
});

test('reports the key and value of a string flag, not the variant name', async () => {
  const client = await readFlagsWithHook();

  expect(client.getStringValue('character-quiz', 'off')).toBe('five-questions');

  expect(DdRum.addFeatureFlagEvaluation).toHaveBeenCalledWith('character-quiz', 'five-questions');
});

test('a rejected report does not break the flag read', async () => {
  const client = await readFlagsWithHook();
  jest.mocked(DdRum.addFeatureFlagEvaluation).mockRejectedValueOnce(new Error('RUM is down'));

  const details = client.getBooleanDetails('characters-list', false);
  await Promise.resolve();

  expect(details.value).toBe(true);
  expect(details.errorCode).toBeUndefined();
});

test('a report that throws at once does not break the flag read', async () => {
  const client = await readFlagsWithHook();
  jest.mocked(DdRum.addFeatureFlagEvaluation).mockImplementationOnce(() => {
    throw new Error('RUM is not started');
  });

  const details = client.getBooleanDetails('characters-list', false);

  expect(details.value).toBe(true);
  expect(details.errorCode).toBeUndefined();
});
