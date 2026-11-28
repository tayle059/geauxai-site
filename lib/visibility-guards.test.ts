import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Viewer } from './access';

const NOT_FOUND = new Error('NEXT_NOT_FOUND');
const mocks = vi.hoisted(() => ({
  notFound: vi.fn(),
  cookieValue: undefined as string | undefined,
  getViewer: vi.fn(),
}));

vi.mock('next/navigation', () => ({ notFound: mocks.notFound }));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (name === 'geaux_preview' && mocks.cookieValue ? { name, value: mocks.cookieValue } : undefined),
  }),
}));
// getViewerOrNull (in lib/visibility) wraps access.getViewer, so mocking that controls the viewer.
vi.mock('@/lib/access', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./access')>()),
  getViewer: mocks.getViewer,
}));

import { previewCookieValue, requireAcademy, requireAuthPages, requireBadgeVisibility } from './visibility';

const admin: Viewer = { id: 'a', email: 'owner@geauxai.tech', name: 'Owner', emailVerified: true, isAdmin: true };
const learner: Viewer = { id: 'l', email: 'learner@example.com', name: 'L', emailVerified: true, isAdmin: false };

function stubEnv(learnPublic: string, learnLaunched = 'false') {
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
    LEARN_PUBLIC: learnPublic,
    LEARN_LAUNCHED: learnLaunched,
  };
  for (const [key, value] of Object.entries(base)) vi.stubEnv(key, value);
}

beforeEach(() => {
  mocks.notFound.mockImplementation(() => {
    throw NOT_FOUND;
  });
  mocks.cookieValue = undefined;
  mocks.getViewer.mockResolvedValue(null);
  stubEnv('false');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('requireAcademy', () => {
  it('calls notFound when hidden and the visitor is anonymous or not an admin', async () => {
    await expect(requireAcademy()).rejects.toBe(NOT_FOUND);
    mocks.getViewer.mockResolvedValue(learner);
    await expect(requireAcademy()).rejects.toBe(NOT_FOUND);
    expect(mocks.notFound).toHaveBeenCalledTimes(2);
  });

  it('ignores the preview cookie', async () => {
    mocks.cookieValue = previewCookieValue();
    await expect(requireAcademy()).rejects.toBe(NOT_FOUND);
  });

  it('returns the viewer for an admin', async () => {
    mocks.getViewer.mockResolvedValue(admin);
    await expect(requireAcademy()).resolves.toBe(admin);
    expect(mocks.notFound).not.toHaveBeenCalled();
  });

  it('lets anyone in once public', async () => {
    stubEnv('true');
    await expect(requireAcademy()).resolves.toBeNull();
    mocks.getViewer.mockResolvedValue(learner);
    await expect(requireAcademy()).resolves.toBe(learner);
  });

  it('calls notFound (not an error page) when the session cannot be read', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.getViewer.mockRejectedValue(new Error('db down'));
    await expect(requireAcademy()).rejects.toBe(NOT_FOUND);
    spy.mockRestore();
  });
});

describe('requireAuthPages', () => {
  it('calls notFound when hidden with no cookie or a wrong cookie', async () => {
    await expect(requireAuthPages()).rejects.toBe(NOT_FOUND);
    mocks.cookieValue = 'wrong';
    await expect(requireAuthPages()).rejects.toBe(NOT_FOUND);
  });

  it('returns for a valid preview cookie, and for an admin', async () => {
    mocks.cookieValue = previewCookieValue();
    await expect(requireAuthPages()).resolves.toBeNull();
    mocks.cookieValue = undefined;
    mocks.getViewer.mockResolvedValue(admin);
    await expect(requireAuthPages()).resolves.toBe(admin);
    expect(mocks.notFound).not.toHaveBeenCalled();
  });

  it('lets anyone in once public', async () => {
    stubEnv('true');
    await expect(requireAuthPages()).resolves.toBeNull();
  });

  it('fails closed on a broken environment', async () => {
    vi.stubEnv('PREVIEW_KEY', '');
    mocks.cookieValue = 'x';
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(requireAuthPages()).rejects.toBe(NOT_FOUND);
    spy.mockRestore();
  });
});

describe('requireBadgeVisibility', () => {
  it('calls notFound for anonymous visitors and non-admins while hidden and not launched', async () => {
    await expect(requireBadgeVisibility()).rejects.toBe(NOT_FOUND);
    mocks.getViewer.mockResolvedValue(learner);
    await expect(requireBadgeVisibility()).rejects.toBe(NOT_FOUND);
    mocks.cookieValue = previewCookieValue(); // the preview cookie opens sign-in pages, not badges
    mocks.getViewer.mockResolvedValue(null);
    await expect(requireBadgeVisibility()).rejects.toBe(NOT_FOUND);
  });

  it('lets an admin in while hidden', async () => {
    mocks.getViewer.mockResolvedValue(admin);
    await expect(requireBadgeVisibility()).resolves.toBeUndefined();
    expect(mocks.notFound).not.toHaveBeenCalled();
  });

  it('lets anyone in once public, or once launched even with LEARN_PUBLIC switched off, without reading a session', async () => {
    stubEnv('true');
    await expect(requireBadgeVisibility()).resolves.toBeUndefined();
    stubEnv('false', 'true');
    await expect(requireBadgeVisibility()).resolves.toBeUndefined();
    expect(mocks.getViewer).not.toHaveBeenCalled();
    expect(mocks.notFound).not.toHaveBeenCalled();
  });

  it('treats any LEARN_LAUNCHED value but "true" as not launched', async () => {
    stubEnv('false', 'TRUE');
    await expect(requireBadgeVisibility()).rejects.toBe(NOT_FOUND);
  });

  it('fails closed on a broken environment, even after launch', async () => {
    stubEnv('false', 'true');
    vi.stubEnv('PREVIEW_KEY', '');
    mocks.getViewer.mockResolvedValue(admin);
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(requireBadgeVisibility()).rejects.toBe(NOT_FOUND);
    spy.mockRestore();
  });
});
