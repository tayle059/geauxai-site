import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as schema from '@/lib/db/schema';
import { startTestDb } from '@/test/setup-db';

vi.mock('@/lib/mail', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/mail')>()),
  sendMail: vi.fn(async () => {}),
}));

const ADMIN = 'owner@geauxai.tech';
const PASSWORD = 'a-long-test-password';

type MailArg = { to: string; subject: string; text: string; html: string };

let testDb: Awaited<ReturnType<typeof startTestDb>>;
let pool: mysql.Pool;
let auth: typeof import('@/lib/auth').auth;
let sendMail: ReturnType<typeof vi.fn>;

beforeAll(async () => {
  testDb = await startTestDb();
  pool = mysql.createPool(testDb.url);
  const values = {
    DATABASE_URL: testDb.url,
    BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret',
    BETTER_AUTH_URL: 'http://localhost:3000',
    STRIPE_SECRET_KEY: 'sk_test_x',
    STRIPE_WEBHOOK_SECRET: 'whsec_x',
    BUNNY_LIBRARY_ID: '1',
    BUNNY_TOKEN_KEY: 'k',
    ADMIN_EMAILS: ADMIN,
    PREVIEW_KEY: 'p',
    LEARN_PUBLIC: 'false',
  };
  for (const [key, value] of Object.entries(values)) vi.stubEnv(key, value);
  ({ auth } = await import('@/lib/auth'));
  sendMail = vi.mocked((await import('@/lib/mail')).sendMail);
}, 180_000);

afterAll(async () => {
  vi.unstubAllEnvs();
  await pool?.end();
  await testDb?.stop();
}, 60_000);

beforeEach(() => {
  sendMail.mockClear();
});

const db = () => drizzle(pool, { schema, mode: 'default' });

/** First link in the text body of the nth sendMail call. */
function linkInMail(callIndex: number): URL {
  const arg = sendMail.mock.calls[callIndex][0] as MailArg;
  const match = arg.text.match(/https?:\/\/\S+/);
  expect(match).not.toBeNull();
  return new URL(match![0]);
}

describe('accounts', () => {
  it('sign-up while hidden rejects non-admin email', async () => {
    // a@b.c is the brief's example; the second address is well-formed, so it is the hook that rejects it.
    await expect(auth.api.signUpEmail({ body: { name: 'A', email: 'a@b.c', password: PASSWORD } })).rejects.toThrow();
    await expect(
      auth.api.signUpEmail({ body: { name: 'Sam', email: 'student@example.com', password: PASSWORD } }),
    ).rejects.toMatchObject({ body: { code: 'SIGNUP_CLOSED' } });
    const rows = await db().select().from(schema.user);
    expect(rows).toHaveLength(0);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('admin sign-up sends verification and blocks sign-in until verified', async () => {
    await auth.api.signUpEmail({ body: { name: 'Owner', email: ADMIN, password: PASSWORD } });
    expect(sendMail).toHaveBeenCalledTimes(1);
    const arg = sendMail.mock.calls[0][0] as MailArg;
    expect(arg.to).toBe(ADMIN);
    expect(arg.text).toContain('/api/auth/verify-email');
    expect(arg.html).toContain('/api/auth/verify-email');

    await expect(auth.api.signInEmail({ body: { email: ADMIN, password: PASSWORD } })).rejects.toMatchObject({
      body: { code: 'EMAIL_NOT_VERIFIED' },
    });
  });

  it('password reset email is sent', async () => {
    await db().update(schema.user).set({ emailVerified: true, updatedAt: new Date() }).where(eq(schema.user.email, ADMIN));
    await auth.api.requestPasswordReset({ body: { email: ADMIN, redirectTo: '/account/reset' } });
    expect(sendMail).toHaveBeenCalledTimes(1);
    const url = linkInMail(0);
    expect(url.pathname).toContain('/reset-password/');
    // R4: the callback target travels in the query string, so decode it before asserting.
    expect(decodeURIComponent(url.search)).toContain('/account/reset');
  });
});
