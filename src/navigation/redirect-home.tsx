import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';

// Like <Redirect href="/" />, but goes back to home when home is already in the stack,
// so a direct link opened from home does not leave a second home screen behind it.
export function RedirectHome() {
  const router = useRouter();

  useFocusEffect(
    useCallback(() => {
      router.dismissTo('/');
    }, [router]),
  );

  return null;
}
