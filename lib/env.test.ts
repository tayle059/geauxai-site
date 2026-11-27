import { afterEach, describe, expect, it, vi } from 'vitest';

const REQUIRED = {
  DATABASE_URL: 'mysql://u:p@127.0.0.1:3306/db',
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  BETTER_AUTH_URL: 'http://localhost:3000',
  STRIPE_SECRET_KEY: 'sk_test_x',
  STRIPE_WEBHOOK_SECRET: 'whsec_x',
  BUNNY_LIBRARY_ID: '1',
  BUNNY_TOKEN_KEY: 'k',
  ADMIN_EMAILS: 'a@example.com',
  PREVIEW_KEY: 'preview',
};

afterEach(() => vi.unstubAllEnvs());

describe('env', () => {
  it('importing never throws and validation happens on first access', async () => {
    for (const k of Object.keys(REQUIRED)) vi.stubEnv(k, '');
    const { env } = await import('./env');
    expect(() => env.DATABASE_URL).toThrow(/DATABASE_URL/);
  });

  it('applies defaults and makes SMTP optional outside production', async () => {
    for (const [k, v] of Object.entries(REQUIRED)) vi.stubEnv(k, v);
    for (const k of ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM', 'LEARN_PUBLIC']) vi.stubEnv(k, '');
    vi.stubEnv('NODE_ENV', 'test');
    const { env } = await import('./env');
    expect(env.MAIL_FROM).toBe('Geaux AI <contact@geauxai.tech>');
    expect(env.LEARN_PUBLIC).toBe('false');
    expect(env.SMTP_HOST).toBeUndefined();
  });

  it('requires SMTP in production', async () => {
    for (const [k, v] of Object.entries(REQUIRED)) vi.stubEnv(k, v);
    for (const k of ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS']) vi.stubEnv(k, '');
    vi.stubEnv('NODE_ENV', 'production');
    const { env } = await import('./env');
    expect(() => env.SMTP_HOST).toThrow(/SMTP_HOST/);
  });
});
