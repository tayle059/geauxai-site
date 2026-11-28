import 'server-only';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { isAdminEmail, isLearnPublic } from '@/lib/access';
import { getDb } from '@/lib/db/client';
import * as schema from '@/lib/db/schema';
import { env } from '@/lib/env';
import { existingAccountEmail, resetPasswordEmail, sendMail, verificationEmail } from '@/lib/mail';

/**
 * Stricter limits for the endpoints that send email or test a password, per client IP. Keys are
 * Better Auth paths relative to /api/auth; windows are in seconds.
 */
export const AUTH_RATE_LIMIT_RULES = {
  '/sign-up/email': { window: 60 * 60, max: 5 },
  '/request-password-reset': { window: 60 * 60, max: 5 },
  '/send-verification-email': { window: 60 * 60, max: 5 },
  '/sign-in/email': { window: 10 * 60, max: 10 },
} as const;

/**
 * Where Better Auth finds the client IP for rate limiting: AUTH_IP_HEADER (default x-forwarded-for)
 * and, when set, the AUTH_TRUSTED_PROXIES whose hops it may skip in a multi-address header.
 */
export function authIpAddressOptions(): { ipAddressHeaders: string[]; trustedProxies?: string[] } {
  const header = (env.AUTH_IP_HEADER ?? '').trim().toLowerCase() || 'x-forwarded-for';
  const proxies = (env.AUTH_TRUSTED_PROXIES ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  return { ipAddressHeaders: [header], ...(proxies.length ? { trustedProxies: proxies } : {}) };
}

/** Longest account name, after trimming. Badges print it, so it has to fit. */
export const NAME_MAX = 80;

const INVALID_NAME = () =>
  new APIError('BAD_REQUEST', { message: `Please enter a name between 1 and ${NAME_MAX} characters.`, code: 'INVALID_NAME' });

/** The trimmed name, or a clear 400 when it is empty or longer than NAME_MAX after trimming. */
function checkedName(name: unknown): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (trimmed.length < 1 || trimmed.length > NAME_MAX) throw INVALID_NAME();
  return trimmed;
}

/**
 * Before a user is created. While the academy is hidden only admins may create accounts. This is a
 * 400, not a 403: with requireEmailVerification on, Better Auth turns a 403 from this hook into a
 * fake "sign-up succeeded" response, which would hide the rejection from callers. Then the name is
 * trimmed and held to 1-80 characters, the same rule the account page enforces in the browser.
 */
export async function beforeUserCreate<T extends { email: string; name: unknown }>(user: T): Promise<{ data: T & { name: string } }> {
  if (!isLearnPublic() && !isAdminEmail(user.email)) {
    throw new APIError('BAD_REQUEST', { message: 'Sign-up is not open yet.', code: 'SIGNUP_CLOSED' });
  }
  return { data: { ...user, name: checkedName(user.name) } };
}

/** Before a user is updated: a new name is trimmed and held to 1-80 characters. Other updates pass. */
export async function beforeUserUpdate<T extends Record<string, unknown>>(data: T): Promise<{ data: T } | void> {
  if (!('name' in data) || data.name === undefined) return;
  return { data: { ...data, name: checkedName(data.name) } };
}

/** A send failure, logged without the recipient or the error text (which can echo addresses). */
function logMailFailure(error: unknown): void {
  const code = typeof error === 'object' && error !== null ? (error as { code?: unknown }).code : undefined;
  const label = typeof code === 'string' && /^[A-Z0-9_]{1,40}$/.test(code) ? code : error instanceof Error ? error.name : 'unknown error';
  console.error(`[auth] email failed to send: ${label}`);
}

function createAuth() {
  // Mail is deliberately not awaited: waiting on the mail server would make "this address has an
  // account" visible from response times. Failures are logged instead of surfacing to the caller.
  const send = (message: Parameters<typeof sendMail>[0]) => {
    sendMail(message).catch(logMailFailure);
  };

  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), { provider: 'mysql', schema }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 10,
      // A reset proves control of the inbox, so it must also end every session opened with the old password.
      revokeSessionsOnPasswordReset: true,
      // Signing up with an existing address looks like success to the caller (so addresses cannot be
      // probed), which means the owner must be told. They get a notice with a reset path, never the
      // chance to verify an account whose password they did not choose.
      onExistingUserSignUp: async ({ user }) => {
        send({
          to: user.email,
          ...existingAccountEmail({ url: `${env.BETTER_AUTH_URL.replace(/\/$/, '')}/account/forgot` }),
        });
      },
      sendResetPassword: async ({ user, url }) => {
        send({ to: user.email, ...resetPasswordEmail({ name: user.name, url }) });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      // Someone whose link expired gets a fresh one when they sign in with the right password.
      sendOnSignIn: true,
      // Deliberately no autoSignInAfterVerification: whoever clicks a verification link must still sign in
      // with a password they know, so a squatter's pre-registered password can never hand over a session.
      sendVerificationEmail: async ({ user, url }) => {
        send({ to: user.email, ...verificationEmail({ name: user.name, url }) });
      },
    },
    rateLimit: { enabled: true, storage: 'database', customRules: { ...AUTH_RATE_LIMIT_RULES } },
    advanced: { ipAddress: authIpAddressOptions() },
    databaseHooks: {
      user: {
        create: { before: beforeUserCreate },
        update: { before: beforeUserUpdate },
      },
    },
    // Keep nextCookies last so server actions can set the session cookie.
    plugins: [nextCookies()],
  });
}

type Auth = ReturnType<typeof createAuth>;

let instance: Auth | undefined;

/** Built on first use, so importing this module needs no environment (e.g. during `next build`). */
export function getAuth(): Auth {
  instance ??= createAuth();
  return instance;
}

/** The Better Auth instance. Lazy: nothing is read or connected until a member is used. */
export const auth: Auth = new Proxy({} as Auth, {
  get: (_target, prop) => Reflect.get(getAuth(), prop),
});
