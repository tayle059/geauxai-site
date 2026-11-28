import { randomUUID } from 'node:crypto';
import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Viewer } from '@/lib/access';
import * as schema from '@/lib/db/schema';
import { startTestDb } from '@/test/setup-db';
import { stubAcademyEnv } from '@/test/stub-env';

// The session lookup is the only part of auth replaced: visibility, access and the database are real.
let currentViewer: Viewer | null = null;
vi.mock('@/lib/access', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/access')>()),
  getViewer: vi.fn(async () => currentViewer),
}));

// One published course and one draft (the real registry only holds a draft sample).
vi.mock('@/content/courses', () => {
  const lesson = { slug: 'a', title: 'A', minutes: 5, file: 'a.mdx', load: async () => ({ default: () => null }) };
  const base = { subtitle: '', summary: '', level: 'Beginner', hours: 1, skills: [], examSize: 5 };
  const modules = [{ slug: 'm1', title: 'M1', recap: [], lessons: [lesson] }];
  return {
    courses: [
      { ...base, modules, slug: 'fixture', title: 'Fixture Course', priceCents: 4900, draft: false },
      { ...base, modules, slug: 'draft-course', title: 'Draft Course', priceCents: 4900, draft: true },
    ],
  };
});

const viewer = (id: string, over: Partial<Viewer> = {}): Viewer => ({
  id,
  email: `${id}@example.com`,
  name: id,
  emailVerified: true,
  isAdmin: false,
  ...over,
});

let testDb: Awaited<ReturnType<typeof startTestDb>>;
let pool: mysql.Pool;
let route: typeof import('./route');
let stripe: typeof import('@/lib/stripe').stripe;
let create: ReturnType<typeof vi.fn>;

const buy = (slug: string, method = 'POST') => {
  const handler = route[method as 'POST'];
  return handler(new Request(`http://localhost/learn/${slug}/buy`, { method }), { params: Promise.resolve({ course: slug }) });
};
const publicAcademy = () => stubAcademyEnv({ DATABASE_URL: testDb.url, LEARN_PUBLIC: 'true', BETTER_AUTH_URL: 'https://geauxai.tech' });

beforeAll(async () => {
  testDb = await startTestDb();
  pool = mysql.createPool(testDb.url);
  stubAcademyEnv({ DATABASE_URL: testDb.url });
  route = await import('./route');
  ({ stripe } = await import('@/lib/stripe'));
}, 180_000);

afterAll(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await pool?.end();
  await testDb?.stop();
}, 60_000);

beforeEach(() => {
  currentViewer = null;
  stubAcademyEnv({ DATABASE_URL: testDb.url });
  vi.restoreAllMocks();
  create = vi.fn(async () => ({ id: 'cs_new', url: 'https://checkout.stripe.com/c/pay/cs_new' }));
  vi.spyOn(stripe.checkout.sessions, 'create').mockImplementation(create as never);
});

describe('POST /learn/[course]/buy', () => {
  it('buy returns 404 while hidden for a non-admin', async () => {
    currentViewer = viewer('hidden-user');
    expect((await buy('fixture')).status).toBe(404);
    currentViewer = null;
    expect((await buy('fixture')).status).toBe(404);
    expect(create).not.toHaveBeenCalled();
  });

  it('404s for an unknown course, and for a draft unless admin', async () => {
    publicAcademy();
    currentViewer = viewer('plain');
    expect((await buy('no-such-course')).status).toBe(404);
    expect((await buy('draft-course')).status).toBe(404);
    expect(create).not.toHaveBeenCalled();
  });

  it('404s for every method but POST', async () => {
    publicAcademy();
    currentViewer = viewer('plain');
    for (const method of ['GET', 'HEAD', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
      expect((await buy('fixture', method)).status, method).toBe(404);
    }
    expect(create).not.toHaveBeenCalled();
  });

  it('sends a signed-out or unverified visitor to sign in first', async () => {
    publicAcademy();
    for (const who of [null, viewer('unverified', { emailVerified: false })]) {
      currentViewer = who;
      const res = await buy('fixture');
      expect(res.status).toBe(303);
      expect(res.headers.get('location')).toBe('/account/sign-in?next=/learn/fixture');
    }
    expect(create).not.toHaveBeenCalled();
  });

  it('buy redirects an already-enrolled user to the course without calling Stripe', async () => {
    publicAcademy();
    await drizzle(pool, { schema, mode: 'default' })
      .insert(schema.enrollments)
      .values({ id: randomUUID(), userId: 'owner-1', courseSlug: 'fixture', orderId: randomUUID(), status: 'active', createdAt: new Date() });
    currentViewer = viewer('owner-1');
    const res = await buy('fixture');
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('/learn/fixture');
    expect(create).not.toHaveBeenCalled();

    // An admin already has access too, even to a draft, while the academy is hidden.
    stubAcademyEnv({ DATABASE_URL: testDb.url });
    currentViewer = viewer('boss', { email: 'owner@geauxai.tech', isAdmin: true });
    expect((await buy('draft-course')).headers.get('location')).toBe('/learn/draft-course');
    expect(create).not.toHaveBeenCalled();
  });

  it('creates a Checkout Session from the course and redirects to it', async () => {
    publicAcademy();
    currentViewer = viewer('buyer-1');
    const res = await buy('fixture');
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('https://checkout.stripe.com/c/pay/cs_new');
    expect(create).toHaveBeenCalledTimes(1);
    const [params, options] = create.mock.calls[0];
    expect(params).toEqual({
      mode: 'payment',
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: 4900,
            product_data: { name: 'Fixture Course', tax_code: 'txcd_20060158' },
          },
        },
      ],
      automatic_tax: { enabled: true },
      customer_email: 'buyer-1@example.com',
      client_reference_id: 'buyer-1',
      metadata: { courseSlug: 'fixture', userId: 'buyer-1', priceCents: '4900' },
      expires_at: expect.any(Number),
      success_url: 'https://geauxai.tech/account?purchased=fixture',
      cancel_url: 'https://geauxai.tech/learn/fixture',
    });
    expect(options.idempotencyKey).toMatch(/^checkout-buyer-1-fixture-4900-\d+$/);
    // About an hour (60-70 minutes, from the end of the click window): well above Stripe's 30-minute minimum.
    const minutesLeft = (params.expires_at - Date.now() / 1000) / 60;
    expect(minutesLeft).toBeGreaterThan(59);
    expect(minutesLeft).toBeLessThanOrEqual(70);
  });

  it('a double click reuses the same idempotency key', async () => {
    publicAcademy();
    currentViewer = viewer('buyer-2');
    // Pin the clock mid-window so the two clicks cannot straddle a bucket boundary.
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-11-27T12:05:00Z'));
      await buy('fixture');
      vi.setSystemTime(new Date('2026-11-27T12:05:03Z'));
      await buy('fixture');
    } finally {
      vi.useRealTimers();
    }
    expect(create.mock.calls[0][1].idempotencyKey).toBe(create.mock.calls[1][1].idempotencyKey);
    // Stripe rejects a reused key whose parameters differ, so both clicks must send identical params.
    expect(create.mock.calls[0][0]).toEqual(create.mock.calls[1][0]);
  });

  it('sends the buyer back to the course with a notice when Stripe errors', async () => {
    publicAcademy();
    currentViewer = viewer('buyer-3');
    create.mockRejectedValueOnce(new Error('stripe down'));
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await buy('fixture');
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('/learn/fixture?checkout=unavailable');
    expect(errors.mock.calls[0].join(' ')).toMatch(/checkout .*fixture.* stripe down/);
  });

  it('still fails closed with a 404 when the visibility or access checks error', async () => {
    publicAcademy();
    currentViewer = viewer('buyer-4');
    // A database outage during hasAccess is a gate failure, not a checkout failure. Swap the
    // pooled client for one pointing at a closed port, then put the real one back.
    const holder = globalThis as unknown as { __academyDb?: { $client: mysql.Pool } };
    const saved = holder.__academyDb;
    holder.__academyDb = undefined;
    stubAcademyEnv({ DATABASE_URL: 'mysql://u:p@127.0.0.1:1/nope', LEARN_PUBLIC: 'true' });
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect((await buy('fixture')).status).toBe(404);
    } finally {
      // getDb() rebuilt it during the request (TS still narrows the property to undefined here).
      await (holder.__academyDb as { $client: mysql.Pool } | undefined)?.$client.end();
      holder.__academyDb = saved;
    }
    expect(create).not.toHaveBeenCalled();
    expect(errors).toHaveBeenCalled();
  });
});
