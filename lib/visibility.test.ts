import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  canSeeAcademy,
  canSeeAuthPages,
  failClosed,
  gateErrorMessage,
  isPreviewKeyValid,
  previewCookieValue,
  resetFailClosedLog,
} from './visibility';
import type { Viewer } from './access';

const admin: Viewer = { id: 'a', email: 'owner@geauxai.tech', name: 'Owner', emailVerified: true, isAdmin: true };
const learner: Viewer = { id: 'l', email: 'learner@example.com', name: 'Learner', emailVerified: true, isAdmin: false };

// `env` validates every variable on first read, so the tests set a full valid environment.
function stubEnv(overrides: Record<string, string> = {}) {
  const base: Record<string, string> = {
    DATABASE_URL: 'mysql://root@127.0.0.1:3306/academy',
    BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret',
    BETTER_AUTH_URL: 'http://localhost:3000',
    STRIPE_SECRET_KEY: 'sk_test_x',
    STRIPE_WEBHOOK_SECRET: 'whsec_x',
    BUNNY_LIBRARY_ID: '1',
    BUNNY_TOKEN_KEY: 'k',
    ADMIN_EMAILS: 'owner@geauxai.tech',
    PREVIEW_KEY: 'preview-key-123',
    LEARN_PUBLIC: 'false',
  };
  for (const [key, value] of Object.entries({ ...base, ...overrides })) vi.stubEnv(key, value);
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('hidden (LEARN_PUBLIC=false)', () => {
  beforeEach(() => stubEnv());

  it('hidden: anonymous cannot see academy or auth pages', () => {
    expect(canSeeAcademy(null)).toBe(false);
    expect(canSeeAuthPages(null)).toBe(false);
    expect(canSeeAuthPages(null, undefined)).toBe(false);
    expect(canSeeAcademy(learner)).toBe(false);
    expect(canSeeAuthPages(learner)).toBe(false);
  });

  it('hidden: admin can see both', () => {
    expect(canSeeAcademy(admin)).toBe(true);
    expect(canSeeAuthPages(admin)).toBe(true);
  });

  it('hidden: valid preview cookie opens auth pages only', () => {
    const cookie = previewCookieValue();
    expect(canSeeAuthPages(null, cookie)).toBe(true);
    expect(canSeeAuthPages(learner, cookie)).toBe(true);
    expect(canSeeAcademy(null)).toBe(false);
    expect(canSeeAcademy(learner)).toBe(false);
  });

  it('hidden: wrong preview cookie opens nothing', () => {
    for (const bad of ['', 'nope', 'preview-key-123', previewCookieValue().slice(0, -1), `${previewCookieValue()}0`]) {
      expect(canSeeAuthPages(null, bad)).toBe(false);
    }
    expect(canSeeAcademy(null)).toBe(false);
  });
});

describe('public (LEARN_PUBLIC=true)', () => {
  beforeEach(() => stubEnv({ LEARN_PUBLIC: 'true' }));

  it('public: anonymous can see both', () => {
    expect(canSeeAcademy(null)).toBe(true);
    expect(canSeeAuthPages(null)).toBe(true);
  });
});

describe('previewCookieValue', () => {
  it('is a 64-char hex HMAC that changes with the secret', () => {
    stubEnv();
    const a = previewCookieValue();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(previewCookieValue()).toBe(a);
    stubEnv({ BETTER_AUTH_SECRET: 'another-secret-another-secret-xx' });
    expect(previewCookieValue()).not.toBe(a);
  });
});

describe('isPreviewKeyValid', () => {
  it('accepts only the exact key', () => {
    stubEnv();
    expect(isPreviewKeyValid('preview-key-123')).toBe(true);
    expect(isPreviewKeyValid('preview-key-12')).toBe(false);
    expect(isPreviewKeyValid('')).toBe(false);
    expect(isPreviewKeyValid(null)).toBe(false);
    expect(isPreviewKeyValid(undefined)).toBe(false);
  });
});

describe('fails closed', () => {
  it('a missing required env var hides everything instead of throwing', () => {
    resetFailClosedLog();
    stubEnv();
    vi.stubEnv('PREVIEW_KEY', ''); // blank counts as unset, so env validation throws
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => canSeeAuthPages(null, 'x')).not.toThrow();
    expect(canSeeAuthPages(null, 'x')).toBe(false);
    expect(canSeeAcademy(null)).toBe(false);
    expect(canSeeAcademy(admin)).toBe(false);
    expect(isPreviewKeyValid('x')).toBe(false);
    expect(spy).toHaveBeenCalled();
    expect(spy.mock.calls.flat().join(' ')).not.toContain('preview-key-123');
    spy.mockRestore();
  });
});

describe('the failed-closed log', () => {
  beforeEach(() => {
    resetFailClosedLog();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-28T12:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('logs the underlying cause, never Drizzle\'s query parameters', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const wrapped = new Error('Failed query: select * from `session` where `token` = ?\nparams: tok_123,pat@example.com', {
      cause: new Error('connect ECONNREFUSED 127.0.0.1:3306'),
    });
    expect(failClosed('getViewer', wrapped)).toBe(false);
    expect(spy.mock.calls.flat().join(' ')).toBe('[academy gate] getViewer failed closed: connect ECONNREFUSED 127.0.0.1:3306');
    spy.mockRestore();
  });

  it('drops anything from "params:" on when there is no cause', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    failClosed('getViewer', new Error('Failed query: select 1\nparams: pat@example.com,secret'));
    const logged = spy.mock.calls.flat().join(' ');
    expect(logged).toBe('[academy gate] getViewer failed closed: Failed query: select 1');
    expect(gateErrorMessage('a string')).toBe('unknown error');
    expect(gateErrorMessage(null)).toBe('unknown error');
    spy.mockRestore();
  });

  it('logs the same failure at most once a minute per process', () => {
    stubEnv();
    vi.stubEnv('PREVIEW_KEY', '');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    for (let i = 0; i < 20; i++) {
      canSeeAcademy(null);
      canSeeAuthPages(null, 'x');
    }
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toMatch(/^\[academy gate\] \w+ failed closed: Invalid environment: PREVIEW_KEY/);

    vi.advanceTimersByTime(59_000);
    canSeeAcademy(null);
    expect(spy).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1_000);
    canSeeAcademy(null);
    expect(spy).toHaveBeenCalledTimes(2);

    failClosed('other', new Error('a different failure')); // a different failure is not held back
    expect(spy).toHaveBeenCalledTimes(3);
    spy.mockRestore();
  });
});
