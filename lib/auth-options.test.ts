import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubAcademyEnv } from '@/test/stub-env';
import { AUTH_RATE_LIMIT_RULES, authIpAddressOptions, getAuth } from './auth';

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
