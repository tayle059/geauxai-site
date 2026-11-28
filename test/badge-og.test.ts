import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Viewer } from '@/lib/access';
import { stubAcademyEnv } from '@/test/stub-env';

// opengraph-image.tsx is a metadata route: the group layout never wraps it, so it gates itself (R2),
// with the badge rule: public once LEARN_PUBLIC or LEARN_LAUNCHED is true, admins only before that.
let currentViewer: Viewer | null = null;
vi.mock('@/lib/access', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/access')>()),
  getViewer: vi.fn(async () => currentViewer),
}));

const getBadge = vi.fn();
vi.mock('@/lib/learn/badges', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/learn/badges')>()),
  getBadge: (id: string) => getBadge(id),
}));

const ID = 'AbCdEfGhIjKlMnOpQrStUv';
const found = (over: Record<string, unknown> = {}) => ({
  badge: {
    id: ID,
    userId: 'u',
    courseSlug: 'fixture',
    attemptId: 'a',
    displayName: 'Ada Lovelace',
    issuedAt: new Date('2026-11-27T18:00:00Z'),
    revokedAt: null,
    revokedReason: null,
    ...over,
  },
  course: { slug: 'fixture', title: 'AI Basics for Small Business', level: 'Beginner', skills: [] },
});

const admin: Viewer = { id: 'admin', email: 'owner@geauxai.tech', name: 'Owner', emailVerified: true, isAdmin: true };

async function render(id: string) {
  const { default: image } = await import('@/app/(academy-badges)/badges/[id]/opengraph-image');
  return image({ params: Promise.resolve({ id }) });
}

beforeEach(() => {
  currentViewer = null;
  getBadge.mockReset();
  stubAcademyEnv({ LEARN_PUBLIC: 'false' });
});

describe('badge opengraph-image', () => {
  it('404s for an anonymous visitor while the academy is hidden, without touching the database', async () => {
    getBadge.mockResolvedValue(found());
    const response = await render(ID);
    expect(response.status).toBe(404);
    expect(getBadge).not.toHaveBeenCalled();
  });

  it('404s for a signed-in non-admin while hidden', async () => {
    currentViewer = { ...admin, email: 'student@example.com', isAdmin: false };
    getBadge.mockResolvedValue(found());
    expect((await render(ID)).status).toBe(404);
    expect(getBadge).not.toHaveBeenCalled();
  });

  it('404s when the session cannot be read (fails closed)', async () => {
    const access = await import('@/lib/access');
    vi.mocked(access.getViewer).mockRejectedValueOnce(new Error('db down'));
    getBadge.mockResolvedValue(found());
    expect((await render(ID)).status).toBe(404);
    expect(getBadge).not.toHaveBeenCalled();
  });

  it('404s for a malformed id and for an unknown badge, even for an admin', async () => {
    currentViewer = admin;
    expect((await render('nope')).status).toBe(404);
    expect(getBadge).not.toHaveBeenCalled();
    getBadge.mockResolvedValue(null);
    expect((await render(ID)).status).toBe(404);
  });

  it('serves a 1200x630 PNG to an admin while hidden', async () => {
    currentViewer = admin;
    getBadge.mockResolvedValue(found());
    const response = await render(ID);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('image/png');
    const png = new Uint8Array(await response.arrayBuffer());
    const view = new DataView(png.buffer, png.byteOffset);
    expect(view.getUint32(16)).toBe(1200);
    expect(view.getUint32(20)).toBe(630);
  });

  it('serves anonymous visitors once the academy is public', async () => {
    stubAcademyEnv({ LEARN_PUBLIC: 'true' });
    getBadge.mockResolvedValue(found());
    expect((await render(ID)).status).toBe(200);
  });

  it('serves anonymous visitors after launch even when LEARN_PUBLIC is switched off, without reading a session', async () => {
    stubAcademyEnv({ LEARN_PUBLIC: 'false', LEARN_LAUNCHED: 'true' });
    const access = await import('@/lib/access');
    vi.mocked(access.getViewer).mockClear();
    getBadge.mockResolvedValue(found());
    expect((await render(ID)).status).toBe(200);
    expect(access.getViewer).not.toHaveBeenCalled();
  });

  it('stays hidden when LEARN_LAUNCHED is anything but "true"', async () => {
    stubAcademyEnv({ LEARN_PUBLIC: 'false', LEARN_LAUNCHED: 'yes' });
    getBadge.mockResolvedValue(found());
    expect((await render(ID)).status).toBe(404);
    expect(getBadge).not.toHaveBeenCalled();
  });

  it('fails closed (404) when the environment is broken, even after launch', async () => {
    stubAcademyEnv({ LEARN_PUBLIC: 'false', LEARN_LAUNCHED: 'true', PREVIEW_KEY: '' });
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    getBadge.mockResolvedValue(found());
    expect((await render(ID)).status).toBe(404);
    expect(getBadge).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('renders a revoked badge without error', async () => {
    currentViewer = admin;
    getBadge.mockResolvedValue(found({ revokedAt: new Date('2026-12-02T12:00:00Z'), revokedReason: 'private' }));
    expect((await render(ID)).status).toBe(200);
  });
});
