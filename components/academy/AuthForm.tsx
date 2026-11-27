'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';

export type AuthMode = 'sign-in' | 'sign-up' | 'forgot' | 'reset';

const MIN_PASSWORD = 10;
const DEFAULT_NEXT = '/account';

/**
 * Where to go after signing in. Only same-site paths are honored: it must start with a single "/",
 * and contain no backslash or control characters (browsers treat "/\host" like "//host").
 */
export function safeNext(next?: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return DEFAULT_NEXT;
  if (/[\\\u0000-\u001f\u007f]/.test(next)) return DEFAULT_NEXT;
  return next;
}

type State = { kind: 'idle' | 'sending' | 'sent' | 'error'; message?: string };
type AuthError = { code?: string; message?: string; status?: number } | null | undefined;

const GENERIC_ERROR = 'Sorry, something went wrong. Please try again in a moment.';
const NETWORK_ERROR = 'Sorry, we couldn’t reach the server. Please check your connection and try again.';

function ErrorIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{ flex: 'none', marginTop: 2 }}>
      <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M8 4.5v4M8 11v.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function errorText(error: AuthError): string {
  switch (error?.code) {
    case 'EMAIL_NOT_VERIFIED':
      return 'Please confirm your email first. We just sent you a new link.';
    case 'SIGNUP_CLOSED':
      return "Sign-ups aren't open yet.";
    case 'INVALID_TOKEN':
      return 'That reset link has expired or was already used. Please request a new one.';
  }
  if (error?.status === 429) return 'Too many tries. Please wait a minute and try again.';
  return error?.message || GENERIC_ERROR;
}

const SUBMIT: Record<AuthMode, { label: string; busy: string }> = {
  'sign-in': { label: 'Sign in', busy: 'Signing in…' },
  'sign-up': { label: 'Create account', busy: 'Creating account…' },
  forgot: { label: 'Send reset link', busy: 'Sending…' },
  reset: { label: 'Change password', busy: 'Saving…' },
};

export default function AuthForm({ mode, token, next }: { mode: AuthMode; token?: string; next?: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get('name') ?? '').trim();
    const email = String(data.get('email') ?? '').trim();
    const password = String(data.get('password') ?? '');

    setErrors({});

    // Client-side checks: only the ones that save a round trip.
    const invalid: Record<string, string> = {};
    if (mode === 'sign-up' && !name) invalid.name = 'Please enter your name.';
    if (mode !== 'reset' && !email) invalid.email = 'Please enter your email.';
    if (mode === 'sign-in' && !password) invalid.password = 'Please enter your password.';
    if ((mode === 'sign-up' || mode === 'reset') && password.length < MIN_PASSWORD) {
      invalid.password = `Use at least ${MIN_PASSWORD} characters.`;
    }
    if (Object.keys(invalid).length) {
      setErrors(invalid);
      setState({ kind: 'error', message: 'Please check the highlighted fields.' });
      return;
    }

    setState({ kind: 'sending' });
    try {
      if (mode === 'sign-in') {
        const { error } = await authClient.signIn.email({ email, password });
        if (error) {
          // Never say which of the two was wrong. A blank message still marks the field invalid.
          setErrors({ email: ' ', password: ' ' });
          setState({ kind: 'error', message: errorText(error) });
          return;
        }
        router.push(safeNext(next));
      } else if (mode === 'sign-up') {
        const { error } = await authClient.signUp.email({ name, email, password, callbackURL: '/account/sign-in?verified=1' });
        if (error) {
          setState({ kind: 'error', message: errorText(error) });
          return;
        }
        // Identical whether or not the address already has an account.
        form.reset();
        setState({ kind: 'sent', message: 'Check your email to confirm your account.' });
      } else if (mode === 'forgot') {
        const { error } = await authClient.requestPasswordReset({ email, redirectTo: '/account/reset' });
        // Any answer except being rate limited reads the same, so the form cannot reveal who has an account.
        if (error?.status === 429) {
          setState({ kind: 'error', message: errorText(error) });
          return;
        }
        form.reset();
        setState({ kind: 'sent', message: 'If that email has an account, a reset link is on its way.' });
      } else {
        const { error } = await authClient.resetPassword({ newPassword: password, token: token ?? '' });
        if (error) {
          setState({ kind: 'error', message: errorText(error) });
          return;
        }
        router.push('/account/sign-in?reset=1');
      }
    } catch {
      setState({ kind: 'error', message: NETWORK_ERROR });
    }
  }

  const describedBy = (name: string, hint?: string) => {
    const ids = [hint, errors[name]?.trim() ? `${name}-error` : undefined].filter(Boolean).join(' ');
    return {
      ...(errors[name] ? { 'aria-invalid': true as const } : {}),
      ...(ids ? { 'aria-describedby': ids } : {}),
    };
  };
  const err = (name: string) =>
    errors[name]?.trim() ? (
      <p className="error" id={`${name}-error`}>
        <ErrorIcon />
        {errors[name]}
      </p>
    ) : null;

  const { label, busy } = SUBMIT[mode];
  const newPassword = mode === 'sign-up' || mode === 'reset';

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      {mode === 'sign-up' && (
        <div className="field">
          <label htmlFor="name">Name on your badges</label>
          <input className="input" id="name" name="name" autoComplete="name" required {...describedBy('name')} />
          {err('name')}
        </div>
      )}
      {mode !== 'reset' && (
        <div className="field">
          <label htmlFor="email">Email</label>
          <input className="input" id="email" name="email" type="email" autoComplete="email" required {...describedBy('email')} />
          {err('email')}
        </div>
      )}
      {mode !== 'forgot' && (
        <div className="field">
          <label htmlFor="password">{mode === 'reset' ? 'New password' : 'Password'}</label>
          {newPassword && (
            <span className="hint" id="password-hint">
              At least {MIN_PASSWORD} characters.
            </span>
          )}
          <input
            className="input"
            id="password"
            name="password"
            type="password"
            autoComplete={newPassword ? 'new-password' : 'current-password'}
            required
            {...describedBy('password', newPassword ? 'password-hint' : undefined)}
          />
          {err('password')}
        </div>
      )}
      <div>
        <button className="btn btn-primary" type="submit" disabled={state.kind === 'sending'}>
          {state.kind === 'sending' ? busy : label}
        </button>
      </div>
      <div aria-live="polite">
        {state.message && <p className={`status${state.kind === 'error' ? ' is-error' : ''}`}>{state.message}</p>}
      </div>
      <p className="muted" style={{ fontSize: 'var(--text-small)', display: 'grid', gap: 'var(--space-1)' }}>
        {mode === 'sign-in' && (
          <>
            <span>
              New here? <Link href="/account/sign-up">Create an account</Link>
            </span>
            <span>
              <Link href="/account/forgot">Forgot your password?</Link>
            </span>
          </>
        )}
        {mode === 'sign-up' && (
          <span>
            Already have an account? <Link href="/account/sign-in">Sign in</Link>
          </span>
        )}
        {mode === 'forgot' && (
          <span>
            Remembered it? <Link href="/account/sign-in">Back to sign in</Link>
          </span>
        )}
        {mode === 'reset' && (
          <span>
            Need a new link? <Link href="/account/forgot">Request one</Link>
          </span>
        )}
      </p>
    </form>
  );
}
