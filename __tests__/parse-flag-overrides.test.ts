import { TypedInMemoryProvider } from '@openfeature/web-sdk';

import { parseFlagOverrides } from '@/feature-flags/parse-flag-overrides';

test('returns no overrides when the variable is not set', () => {
  expect(parseFlagOverrides(undefined)).toEqual({});
  expect(parseFlagOverrides('')).toEqual({});
});

test('resolves each override to its value', () => {
  const provider = new TypedInMemoryProvider(
    parseFlagOverrides('{"characters-list": true, "character-quiz": "five-questions", "max-items": 3}'),
  );

  expect(provider.resolveBooleanEvaluation('characters-list', false, {}).value).toBe(true);
  expect(provider.resolveStringEvaluation('character-quiz', 'off', {}).value).toBe('five-questions');
  expect(provider.resolveNumberEvaluation('max-items', 0, {}).value).toBe(3);
});

test('rejects overrides that are not a JSON object', () => {
  expect(() => parseFlagOverrides('[true]')).toThrow('EXPO_PUBLIC_FLAG_OVERRIDES must be a JSON object');
  expect(() => parseFlagOverrides('"on"')).toThrow('EXPO_PUBLIC_FLAG_OVERRIDES must be a JSON object');
  expect(() => parseFlagOverrides('null')).toThrow('EXPO_PUBLIC_FLAG_OVERRIDES must be a JSON object');
});

test('rejects override values that are not a boolean, string or number', () => {
  expect(() => parseFlagOverrides('{"characters-list": {"on": true}}')).toThrow(
    'Flag override "characters-list" must be a boolean, string or number',
  );
});
