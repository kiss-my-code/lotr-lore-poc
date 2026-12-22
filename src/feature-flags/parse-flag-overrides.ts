import type { InMemoryFlagConfiguration } from '@openfeature/web-sdk';

type OverrideValue = boolean | string | number;

const isOverrideValue = (value: unknown): value is OverrideValue =>
  typeof value === 'boolean' || typeof value === 'string' || typeof value === 'number';

const isJsonObject = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const parseFlagOverrides = (json: string | undefined): InMemoryFlagConfiguration => {
  if (json === undefined || json === '') {
    return {};
  }
  const parsed: unknown = JSON.parse(json);
  if (!isJsonObject(parsed)) {
    throw new Error('EXPO_PUBLIC_FLAG_OVERRIDES must be a JSON object');
  }
  return Object.fromEntries(
    Object.entries(parsed).map(([key, value]) => {
      if (!isOverrideValue(value)) {
        throw new Error(`Flag override "${key}" must be a boolean, string or number`);
      }
      return [key, { variants: { override: value }, defaultVariant: 'override', disabled: false }];
    }),
  );
};
