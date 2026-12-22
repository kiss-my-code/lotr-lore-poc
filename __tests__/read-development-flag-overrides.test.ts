import { readDevelopmentFlagOverrides } from '@/feature-flags/read-development-flag-overrides';

test('ignores overrides outside development builds', () => {
  const wasDevelopment: unknown = Reflect.get(globalThis, '__DEV__');
  Reflect.set(globalThis, '__DEV__', false);
  try {
    expect(readDevelopmentFlagOverrides()).toBeUndefined();
  } finally {
    Reflect.set(globalThis, '__DEV__', wasDevelopment);
  }
});
