import { randomUUID } from 'node:crypto';
import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as schema from '@/lib/db/schema';
import { startTestDb } from '@/test/setup-db';
import { stubAcademyEnv } from '@/test/stub-env';

vi.mock('@/content/courses', () => {
  const lesson = { slug: 'a', title: 'A', minutes: 5, file: 'a.mdx', load: async () => ({ default: () => null }) };
  const base = { subtitle: '', summary: '', level: 'Beginner', hours: 1, priceCents: 4900, skills: [], examSize: 5, draft: false };
  const modules = [{ slug: 'm1', title: 'M1', recap: [], lessons: [lesson] }];
  return {
    courses: [
      { ...base, modules, slug: 'fixture', title: 'Fixture Course' },
      { ...base, modules, slug: 'second', title: 'Second Course' },
    ],
  };
});

let testDb: Awaited<ReturnType<typeof startTestDb>>;
let pool: mysql.Pool;
let account: typeof import('./account');
const db = () => drizzle(pool, { schema, mode: 'default' });

const order = (id: string, over: Partial<typeof schema.orders.$inferInsert>) =>
  db()
    .insert(schema.orders)
    .values({
      id,
      userId: 'me',
      courseSlug: 'fixture',
      kind: 'purchase',
      stripeSessionId: null,
      stripePaymentIntentId: null,
      amountCents: 4900,
      currency: 'usd',
      receiptUrl: null,
      status: 'paid',
      createdAt: new Date(),
      ...over,
    });

beforeAll(async () => {
  testDb = await startTestDb();
  pool = mysql.createPool(testDb.url);
  stubAcademyEnv({ DATABASE_URL: testDb.url });
  account = await import('./account');
}, 180_000);

afterAll(async () => {
  vi.unstubAllEnvs();
  await pool?.end();
  await testDb?.stop();
}, 60_000);

describe('listMyCourses', () => {
  it('returns only the viewer’s active enrollments that are in the catalog', async () => {
    const enroll = (userId: string, courseSlug: string, status: 'active' | 'revoked', createdAt: Date) =>
      db().insert(schema.enrollments).values({ id: randomUUID(), userId, courseSlug, orderId: 'o', status, createdAt });
    await enroll('me', 'second', 'active', new Date('2026-02-01T00:00:00Z'));
    await enroll('me', 'fixture', 'active', new Date('2026-01-01T00:00:00Z'));
    await enroll('me', 'gone-course', 'active', new Date('2026-03-01T00:00:00Z'));
    await enroll('me2', 'fixture', 'active', new Date());
    await enroll('me3', 'fixture', 'revoked', new Date());
    expect((await account.listMyCourses('me')).map((course) => course.slug)).toEqual(['fixture', 'second']);
    expect(await account.listMyCourses('me3')).toEqual([]);
  });
});

describe('listMyBadges', () => {
  it('returns the viewer’s badges newest first, marking revoked ones', async () => {
    const badge = (id: string, courseSlug: string, issuedAt: Date, revokedAt: Date | null, userId = 'me') =>
      db().insert(schema.badges).values({ id, userId, courseSlug, attemptId: randomUUID(), displayName: 'Me', issuedAt, revokedAt });
    await badge('a'.repeat(22), 'fixture', new Date('2026-01-01T00:00:00Z'), null);
    await badge('b'.repeat(22), 'second', new Date('2026-02-01T00:00:00Z'), new Date());
    await badge('c'.repeat(22), 'fixture', new Date(), null, 'someone-else');
    const mine = await account.listMyBadges('me');
    expect(mine.map((b) => [b.id, b.revoked, b.course.slug])).toEqual([
      ['b'.repeat(22), true, 'second'],
      ['a'.repeat(22), false, 'fixture'],
    ]);
  });
});

describe('listMyReceipts', () => {
  it('lists the viewer’s paid, refunded and disputed orders, never comp, review or other people’s', async () => {
    await order('r-paid', { receiptUrl: 'https://pay.stripe.com/r/1', createdAt: new Date('2026-01-01T00:00:00Z') });
    await order('r-refunded', { status: 'refunded', courseSlug: 'second', createdAt: new Date('2026-02-01T00:00:00Z') });
    await order('r-disputed', { status: 'disputed', createdAt: new Date('2026-03-01T00:00:00Z') });
    await order('r-comp', { status: 'comp', kind: 'comp', amountCents: 0 });
    await order('r-review', { status: 'review' });
    await order('r-other', { userId: 'other' });
    await order('r-placeholder', { userId: '', courseSlug: '', status: 'refunded' });
    const receipts = await account.listMyReceipts('me');
    expect(receipts.map((r) => [r.id, r.status, r.courseTitle])).toEqual([
      ['r-disputed', 'disputed', 'Fixture Course'],
      ['r-refunded', 'refunded', 'Second Course'],
      ['r-paid', 'paid', 'Fixture Course'],
    ]);
    expect(receipts[2]).toMatchObject({ receiptUrl: 'https://pay.stripe.com/r/1', amountCents: 4900, currency: 'usd' });
  });
});
