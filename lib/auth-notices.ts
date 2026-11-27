export type SignInNotice = { kind: 'info' | 'error'; message: string } | null;

/**
 * Which banner the sign-in page shows. A failed verification link lands on
 * `/account/sign-in?verified=1&error=...`, so `error` must win over `verified`.
 */
export function signInNotice({ verified, reset, error }: { verified?: string; reset?: string; error?: string }): SignInNotice {
  if (error) {
    return { kind: 'error', message: "That confirmation link has expired or isn't valid. Sign in below and we'll email you a fresh one." };
  }
  if (verified === '1') return { kind: 'info', message: 'Your email is confirmed. Please sign in.' };
  if (reset === '1') return { kind: 'info', message: 'Your password was changed. Please sign in.' };
  return null;
}
