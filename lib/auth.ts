import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { isAdminEmail, isLearnPublic } from '@/lib/access';
import { getDb } from '@/lib/db/client';
import * as schema from '@/lib/db/schema';
import { env } from '@/lib/env';
import { resetPasswordEmail, sendMail, verificationEmail } from '@/lib/mail';

function createAuth() {
  // Mail is deliberately not awaited: waiting on the mail server would make "this address has an
  // account" visible from response times. Failures are logged instead of surfacing to the caller.
  const send = (message: Parameters<typeof sendMail>[0]) => {
    sendMail(message).catch((error: unknown) => console.error('[auth] email failed to send', error));
  };

  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), { provider: 'mysql', schema }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 10,
      sendResetPassword: async ({ user, url }) => {
        send({ to: user.email, ...resetPasswordEmail({ name: user.name, url }) });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        send({ to: user.email, ...verificationEmail({ name: user.name, url }) });
      },
    },
    rateLimit: { enabled: true, storage: 'database' },
    databaseHooks: {
      user: {
        create: {
          // While the academy is hidden only admins may create accounts. This is a 400, not a 403:
          // with requireEmailVerification on, Better Auth turns a 403 from this hook into a fake
          // "sign-up succeeded" response, which would hide the rejection from callers.
          before: async (user) => {
            if (!isLearnPublic() && !isAdminEmail(user.email)) {
              throw new APIError('BAD_REQUEST', { message: 'Sign-up is not open yet.', code: 'SIGNUP_CLOSED' });
            }
          },
        },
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
