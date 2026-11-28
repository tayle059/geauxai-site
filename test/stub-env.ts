import { vi } from 'vitest';

/** Stubs every variable the academy env contract requires; pass overrides (e.g. DATABASE_URL). */
export function stubAcademyEnv(overrides: Record<string, string> = {}): void {
  const values: Record<string, string> = {
    DATABASE_URL: 'mysql://u:p@127.0.0.1:3306/db',
    BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret',
    BETTER_AUTH_URL: 'http://localhost:3000',
    STRIPE_SECRET_KEY: 'sk_test_x',
    STRIPE_WEBHOOK_SECRET: 'whsec_x',
    BUNNY_LIBRARY_ID: '1',
    BUNNY_TOKEN_KEY: 'k',
    ADMIN_EMAILS: 'owner@geauxai.tech',
    PREVIEW_KEY: 'p',
    LEARN_PUBLIC: 'false',
    LEARN_LAUNCHED: 'false',
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) vi.stubEnv(key, value);
}
