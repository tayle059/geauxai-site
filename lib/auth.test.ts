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
const SECOND_ADMIN = 'second@geauxai.tech';
const THIRD_ADMIN = 'third@geauxai.tech';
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
    ADMIN_EMAILS: `${ADMIN}, ${SECOND_ADMIN}, ${THIRD_ADMIN}`,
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

  // The tests below run after the one above, so ADMIN is a verified account with PASSWORD.

  it('a second sign-up with an existing email tells the owner and creates no new user', async () => {
    const before = await db().select().from(schema.user).where(eq(schema.user.email, ADMIN));
    const res = await auth.api.signUpEmail({ body: { name: 'Squatter', email: ADMIN, password: 'squatter-password-1' } });
    expect(res.token).toBeNull(); // looks like a normal sign-up to the caller
    expect(sendMail).toHaveBeenCalledTimes(1);
    const arg = sendMail.mock.calls[0][0] as MailArg;
    expect(arg.to).toBe(ADMIN);
    expect(arg.text).toContain('/account/forgot');
    expect(arg.text).not.toContain('Squatter');
    expect(arg.text).not.toContain('/api/auth/verify-email');
    const after = await db().select().from(schema.user).where(eq(schema.user.email, ADMIN));
    expect(after).toHaveLength(1);
    expect(after[0].id).toBe(before[0].id);
    // The squatter's password was not stored: the real one still works, theirs does not.
    await expect(
      auth.api.signInEmail({ body: { email: ADMIN, password: 'squatter-password-1' } }),
    ).rejects.toMatchObject({ status: 'UNAUTHORIZED' });
  });

  it('sign-in with an unverified account sends a fresh verification email', async () => {
    await auth.api.signUpEmail({ body: { name: 'Second', email: SECOND_ADMIN, password: PASSWORD } });
    sendMail.mockClear(); // drop the sign-up email; its link is treated as expired
    await expect(auth.api.signInEmail({ body: { email: SECOND_ADMIN, password: PASSWORD } })).rejects.toMatchObject({
      body: { code: 'EMAIL_NOT_VERIFIED' },
    });
    expect(sendMail).toHaveBeenCalledTimes(1);
    const arg = sendMail.mock.calls[0][0] as MailArg;
    expect(arg.to).toBe(SECOND_ADMIN);
    expect(arg.text).toContain('/api/auth/verify-email');
  });

  it('verifying an email does not create a session', async () => {
    const [second] = await db().select().from(schema.user).where(eq(schema.user.email, SECOND_ADMIN));
    await auth.api.sendVerificationEmail({ body: { email: SECOND_ADMIN } });
    expect(sendMail).toHaveBeenCalledTimes(1);
    const token = linkInMail(0).searchParams.get('token');
    expect(token).toBeTruthy();
    const { headers } = await auth.api.verifyEmail({ query: { token: token! }, returnHeaders: true });
    expect(headers.get('set-cookie')).toBeNull();
    const [verified] = await db().select().from(schema.user).where(eq(schema.user.id, second.id));
    expect(verified.emailVerified).toBe(true);
    expect(await db().select().from(schema.session).where(eq(schema.session.userId, second.id))).toHaveLength(0);
  });

  it('a password reset revokes existing sessions', async () => {
    const [owner] = await db().select().from(schema.user).where(eq(schema.user.email, ADMIN));
    await auth.api.signInEmail({ body: { email: ADMIN, password: PASSWORD } });
    expect(await db().select().from(schema.session).where(eq(schema.session.userId, owner.id))).toHaveLength(1);

    await auth.api.requestPasswordReset({ body: { email: ADMIN, redirectTo: '/account/reset' } });
    const resetToken = linkInMail(sendMail.mock.calls.length - 1).pathname.split('/').pop();
    await auth.api.resetPassword({ body: { newPassword: 'a-brand-new-password', token: resetToken! } });

    expect(await db().select().from(schema.session).where(eq(schema.session.userId, owner.id))).toHaveLength(0);
    await expect(auth.api.signInEmail({ body: { email: ADMIN, password: 'a-brand-new-password' } })).resolves.toBeTruthy();
  });
});

describe('names are 1-80 characters after trimming, enforced on the server', () => {
  it('sign-up rejects an empty or over-long name with a clear 400 and creates no user', async () => {
    for (const name of ['   ', 'x'.repeat(81)]) {
      await expect(auth.api.signUpEmail({ body: { name, email: THIRD_ADMIN, password: PASSWORD } })).rejects.toMatchObject({
        status: 'BAD_REQUEST',
        body: { code: 'INVALID_NAME', message: 'Please enter a name between 1 and 80 characters.' },
      });
    }
    expect(await db().select().from(schema.user).where(eq(schema.user.email, THIRD_ADMIN))).toHaveLength(0);
  });

  it('sign-up stores the trimmed name', async () => {
    await auth.api.signUpEmail({ body: { name: `  ${'y'.repeat(80)}  `, email: THIRD_ADMIN, password: PASSWORD } });
    const [third] = await db().select().from(schema.user).where(eq(schema.user.email, THIRD_ADMIN));
    expect(third.name).toBe('y'.repeat(80));
  });

  it('updating the name is held to the same rule; other updates pass', async () => {
    const { headers } = await auth.api.signInEmail({ body: { email: ADMIN, password: 'a-brand-new-password' }, returnHeaders: true });
    const cookie = (headers.get('set-cookie') ?? '')
      .split(/,(?=\s*[\w.-]+=)/)
      .map((part) => part.split(';')[0].trim())
      .join('; ');
    const asOwner = new Headers({ cookie });
    for (const name of ['', '   ', 'z'.repeat(81)]) {
      await expect(auth.api.updateUser({ body: { name }, headers: asOwner })).rejects.toMatchObject({ body: { code: 'INVALID_NAME' } });
    }
    await auth.api.updateUser({ body: { name: '  Pat Owner  ' }, headers: asOwner });
    const [owner] = await db().select().from(schema.user).where(eq(schema.user.email, ADMIN));
    expect(owner.name).toBe('Pat Owner');
    await auth.api.updateUser({ body: { image: 'https://example.com/a.png' }, headers: asOwner });
    expect((await db().select().from(schema.user).where(eq(schema.user.email, ADMIN)))[0].name).toBe('Pat Owner');
  });
});

describe('mail failures', () => {
  it('are logged with the error code only: no recipient and no error text', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failure = Object.assign(new Error(`Can't send mail - all recipients were rejected: 550 <${ADMIN}> unknown`), { code: 'EENVELOPE' });
    sendMail.mockRejectedValueOnce(failure);
    await auth.api.requestPasswordReset({ body: { email: ADMIN, redirectTo: '/account/reset' } });
    await vi.waitFor(() => expect(errors).toHaveBeenCalled());
    const logged = errors.mock.calls.flat().map(String).join(' ');
    expect(logged).toBe('[auth] email failed to send: EENVELOPE');
    expect(logged).not.toContain('@');
    errors.mockRestore();
  });
});

describe('rate limits', () => {
  // Through the HTTP handler, as a browser would call it: the limiter keys on the client IP header.
  const resetRequest = (ip: string) =>
    auth.handler(
      new Request('http://localhost:3000/api/auth/request-password-reset', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000', 'x-forwarded-for': ip },
        body: JSON.stringify({ email: 'nobody@example.com', redirectTo: '/account/reset' }),
      }),
    );

  it('allows five password-reset requests an hour per client IP, then answers 429', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await resetRequest('203.0.113.7')).status);
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
    expect((await resetRequest('203.0.113.8')).status).toBe(200); // another client is unaffected
  });
});
