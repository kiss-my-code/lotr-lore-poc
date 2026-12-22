export const readDevelopmentFlagOverrides = (): string | undefined =>
  __DEV__ ? process.env.EXPO_PUBLIC_FLAG_OVERRIDES : undefined;
