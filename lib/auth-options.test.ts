import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubAcademyEnv } from '@/test/stub-env';
import { AUTH_RATE_LIMIT_RULES, authIpAddressOptions, beforeUserCreate, beforeUserUpdate, getAuth } from './auth';

// Building the Better Auth instance opens no connection (the pool is lazy), so its options can be
// checked without a database.
beforeEach(() => stubAcademyEnv({ AUTH_IP_HEADER: '', AUTH_TRUSTED_PROXIES: '' }));
afterEach(() => vi.unstubAllEnvs());

describe('auth abuse limits', () => {
  it('has stricter per-IP limits for the endpoints that send email or test a password', () => {
    expect(AUTH_RATE_LIMIT_RULES).toEqual({
      '/sign-up/email': { window: 3600, max: 5 },
      '/request-password-reset': { window: 3600, max: 5 },
      '/send-verification-email': { window: 3600, max: 5 },
      '/sign-in/email': { window: 600, max: 10 },
    });
  });

  it('the Better Auth instance carries the custom rules, database storage and the IP header', () => {
    const { options } = getAuth();
    expect(options.rateLimit).toMatchObject({ enabled: true, storage: 'database', customRules: AUTH_RATE_LIMIT_RULES });
    expect(options.advanced?.ipAddress).toEqual({ ipAddressHeaders: ['x-forwarded-for'] });
  });
});

describe('authIpAddressOptions', () => {
  it('defaults to x-forwarded-for with no trusted proxies', () => {
    expect(authIpAddressOptions()).toEqual({ ipAddressHeaders: ['x-forwarded-for'] });
  });

  it('reads AUTH_IP_HEADER (lower-cased) and a comma-separated AUTH_TRUSTED_PROXIES', () => {
    vi.stubEnv('AUTH_IP_HEADER', ' X-Real-IP ');
    vi.stubEnv('AUTH_TRUSTED_PROXIES', '10.0.0.1, 192.0.2.0/24 ,');
    expect(authIpAddressOptions()).toEqual({ ipAddressHeaders: ['x-real-ip'], trustedProxies: ['10.0.0.1', '192.0.2.0/24'] });
  });
});

describe('user hooks', () => {
  const admin = (name: unknown) => ({ email: 'owner@geauxai.tech', name, emailVerified: false });

  it('are the hooks Better Auth runs', () => {
    const hooks = getAuth().options.databaseHooks?.user;
    expect(hooks?.create?.before).toBe(beforeUserCreate);
    expect(hooks?.update?.before).toBe(beforeUserUpdate);
  });

  it('create: trims the name and holds it to 1-80 characters', async () => {
    await expect(beforeUserCreate(admin('  Pat Lee  '))).resolves.toEqual({ data: admin('Pat Lee') });
    await expect(beforeUserCreate(admin('x'.repeat(80)))).resolves.toEqual({ data: admin('x'.repeat(80)) });
    for (const bad of ['', '   ', 'x'.repeat(81), undefined, 42]) {
      await expect(beforeUserCreate(admin(bad))).rejects.toMatchObject({
        status: 'BAD_REQUEST',
        body: { code: 'INVALID_NAME', message: 'Please enter a name between 1 and 80 characters.' },
      });
    }
  });

  it('create: while hidden, a non-admin is refused before the name is looked at', async () => {
    await expect(beforeUserCreate({ email: 'student@example.com', name: 'x'.repeat(200) })).rejects.toMatchObject({
      body: { code: 'SIGNUP_CLOSED' },
    });
    vi.stubEnv('LEARN_PUBLIC', 'true');
    await expect(beforeUserCreate({ email: 'student@example.com', name: ' Sam ' })).resolves.toEqual({
      data: { email: 'student@example.com', name: 'Sam' },
    });
  });

  it('update: checks a new name, and lets updates without one through untouched', async () => {
    await expect(beforeUserUpdate({ name: '  Pat  ', updatedAt: 1 })).resolves.toEqual({ data: { name: 'Pat', updatedAt: 1 } });
    await expect(beforeUserUpdate({ emailVerified: true })).resolves.toBeUndefined();
    await expect(beforeUserUpdate({ name: undefined, image: 'x' })).resolves.toBeUndefined();
    for (const bad of ['', '  ', 'x'.repeat(81), null]) {
      await expect(beforeUserUpdate({ name: bad })).rejects.toMatchObject({ body: { code: 'INVALID_NAME' } });
    }
  });
});
