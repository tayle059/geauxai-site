import { afterEach, describe, expect, it, vi } from 'vitest';
import { isAdminEmail, isLearnPublic } from './access';

afterEach(() => {
  vi.unstubAllEnvs();
});

// `env` validates every variable on first read, so the tests set a full valid environment.
function stubEnv(overrides: Record<string, string>) {
  const base: Record<string, string> = {
    DATABASE_URL: 'mysql://root@127.0.0.1:3306/academy',
    BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret',
    BETTER_AUTH_URL: 'http://localhost:3000',
    STRIPE_SECRET_KEY: 'sk_test_x',
    STRIPE_WEBHOOK_SECRET: 'whsec_x',
    BUNNY_LIBRARY_ID: '1',
    BUNNY_TOKEN_KEY: 'k',
    ADMIN_EMAILS: 'owner@geauxai.tech',
    PREVIEW_KEY: 'p',
    LEARN_PUBLIC: 'false',
  };
  for (const [key, value] of Object.entries({ ...base, ...overrides })) vi.stubEnv(key, value);
}

describe('isAdminEmail', () => {
  it('matches case-insensitively', () => {
    stubEnv({ ADMIN_EMAILS: 'Owner@Geauxai.tech, x@y.z' });
    expect(isAdminEmail('owner@geauxai.tech')).toBe(true);
    expect(isAdminEmail('OWNER@GEAUXAI.TECH')).toBe(true);
    expect(isAdminEmail('x@y.z')).toBe(true);
    expect(isAdminEmail('other@a.b')).toBe(false);
  });
});

describe('isLearnPublic', () => {
  it('is false unless exactly "true"', () => {
    stubEnv({ LEARN_PUBLIC: 'false' });
    expect(isLearnPublic()).toBe(false);
    stubEnv({ LEARN_PUBLIC: '' });
    expect(isLearnPublic()).toBe(false);
    stubEnv({ LEARN_PUBLIC: 'TRUE' });
    expect(isLearnPublic()).toBe(false);
    stubEnv({ LEARN_PUBLIC: 'true' });
    expect(isLearnPublic()).toBe(true);
  });
});
