import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Viewer } from '@/lib/access';
import * as schema from '@/lib/db/schema';
import { startTestDb } from '@/test/setup-db';
import { stubAcademyEnv } from '@/test/stub-env';

// Only the session lookup and the course registry are replaced. Visibility, orders, badges and the database are real.
let currentViewer: Viewer | null = null;
vi.mock('@/lib/access', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/access')>()),
  getViewer: vi.fn(async () => currentViewer),
}));

vi.mock('@/content/courses', () => {
  const lesson = { slug: 'a', title: 'A', minutes: 5, file: 'a.mdx', load: async () => ({ default: () => null }) };
  const base = { subtitle: '', summary: '', level: 'Beginner', hours: 1, priceCents: 4900, skills: [], examSize: 5 };
  const modules = [{ slug: 'm1', title: 'M1', recap: [], lessons: [lesson] }];
  return {
    courses: [
      { ...base, modules, slug: 'fixture', title: 'Fixture Course', draft: false },
      { ...base, modules, slug: 'second', title: 'Second Course', draft: true },
    ],
  };
});

const viewer = (id: string, overrides: Partial<Viewer> = {}): Viewer => ({
  id,
  email: `${id}@example.com`,
  name: `Student ${id}`,
  emailVerified: true,
  isAdmin: false,
  ...overrides,
});
const admin = viewer('admin-1', { email: 'owner@geauxai.tech', isAdmin: true });

let testDb: Awaited<ReturnType<typeof startTestDb>>;
let pool: mysql.Pool;
let adminLib: typeof import('./admin');
let actions: typeof import('./admin-actions');
let orders: typeof import('./orders');
const db = () => drizzle(pool, { schema, mode: 'default' });

async function addUser(id: string, email: string, name = `Name ${id}`, createdAt = new Date()) {
  await db().insert(schema.user).values({ id, email, name, emailVerified: true, createdAt, updatedAt: createdAt });
}

async function addBadge(userId: string, courseSlug: string): Promise<string> {
  const id = `${userId}`.padEnd(22, 'x').slice(0, 22).replace(/[^0-9A-Za-z]/g, 'x');
  await db().insert(schema.badges).values({ id, userId, courseSlug, attemptId: randomUUID(), displayName: `Name ${userId}`, issuedAt: new Date() });
  return id;
}

beforeAll(async () => {
  testDb = await startTestDb();
  pool = mysql.createPool(testDb.url);
  stubAcademyEnv({ DATABASE_URL: testDb.url, LEARN_PUBLIC: 'true' });
  adminLib = await import('./admin');
  actions = await import('./admin-actions');
  orders = await import('./orders');
}, 180_000);

afterAll(async () => {
  vi.unstubAllEnvs();
  await pool?.end();
  await testDb?.stop();
}, 60_000);

beforeEach(() => {
  currentViewer = admin;
  stubAcademyEnv({ DATABASE_URL: testDb.url, LEARN_PUBLIC: 'true' });
});

describe('passRate', () => {
  it('counts users not attempts (3 attempts by one user who passed on the third → 1/1)', () => {
    const attempts = [
      { userId: 'u1', passed: false },
      { userId: 'u1', passed: false },
      { userId: 'u1', passed: true },
    ];
    expect(adminLib.passRate(attempts)).toEqual({ attempted: 1, passed: 1, rate: 1 });
  });

  it('unsubmitted attempts are not counted', () => {
    expect(adminLib.passRate([{ userId: 'u1', passed: null }])).toEqual({ attempted: 0, passed: 0, rate: 0 });
    expect(
      adminLib.passRate([
        { userId: 'u1', passed: null },
        { userId: 'u2', passed: false },
      ]),
    ).toEqual({ attempted: 1, passed: 0, rate: 0 });
  });

  it('is the share of distinct users who passed, and 0 with no attempts', () => {
    expect(adminLib.passRate([])).toEqual({ attempted: 0, passed: 0, rate: 0 });
    expect(
      adminLib.passRate([
        { userId: 'u1', passed: true },
        { userId: 'u2', passed: false },
        { userId: 'u3', passed: false },
        { userId: 'u3', passed: false },
      ]),
    ).toEqual({ attempted: 3, passed: 1, rate: 1 / 3 });
  });

  it('reads MariaDB 0/1 booleans', () => {
    const attempts = [
      { userId: 'u1', passed: 1 as unknown as boolean },
      { userId: 'u2', passed: 0 as unknown as boolean },
    ];
    expect(adminLib.passRate(attempts)).toEqual({ attempted: 2, passed: 1, rate: 0.5 });
  });
});

describe('grantComp', () => {
  it('creates a comp order and active enrollment and is idempotent', async () => {
    await orders.grantComp('comp-u1', 'fixture');
    await orders.grantComp('comp-u1', 'fixture');
    const mine = await db().select().from(schema.orders).where(eq(schema.orders.userId, 'comp-u1'));
    expect(mine).toMatchObject([{ kind: 'comp', status: 'comp', amountCents: 0, courseSlug: 'fixture' }]);
    const enrolled = await db().select().from(schema.enrollments).where(eq(schema.enrollments.userId, 'comp-u1'));
    expect(enrolled).toMatchObject([{ courseSlug: 'fixture', orderId: mine[0].id, status: 'active' }]);
  });
});

describe('admin actions reject a non-admin viewer', () => {
  it('rejects an anonymous visitor, a student and an unverified listed email, and writes nothing', async () => {
    await addUser('rej-target', 'target@example.com');
    const badgeId = await addBadge('rej-target', 'fixture');
    const unverifiedOwner = viewer('own-2', { email: 'owner@geauxai.tech', emailVerified: true, isAdmin: false });
    for (const who of [null, viewer('stu-1'), unverifiedOwner]) {
      currentViewer = who;
      expect(await actions.compCourse('target@example.com', 'fixture')).toEqual({ ok: false, error: 'Not allowed.' });
      expect(await actions.revokeBadgeAction(badgeId, 'because')).toEqual({ ok: false, error: 'Not allowed.' });
    }
    expect(await db().select().from(schema.enrollments).where(eq(schema.enrollments.userId, 'rej-target'))).toEqual([]);
    const [badge] = await db().select().from(schema.badges).where(eq(schema.badges.id, badgeId));
    expect(badge.revokedAt).toBeNull();
  });

  it('rejects everyone but an admin while the academy is hidden', async () => {
    stubAcademyEnv({ DATABASE_URL: testDb.url, LEARN_PUBLIC: 'false' });
    currentViewer = viewer('stu-2');
    expect(await actions.compCourse('x@example.com', 'fixture')).toEqual({ ok: false, error: 'Not allowed.' });
    currentViewer = null;
    expect(await actions.revokeBadgeAction('a'.repeat(22), 'because')).toEqual({ ok: false, error: 'Not allowed.' });
  });

  it('fails closed when the session cannot be read', async () => {
    const { getViewer } = await import('@/lib/access');
    vi.mocked(getViewer).mockRejectedValueOnce(new Error('db down'));
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await actions.compCourse('x@example.com', 'fixture')).toEqual({ ok: false, error: 'Not allowed.' });
    spy.mockRestore();
  });
});

describe('compCourse', () => {
  it('grants the course to the account with that email, ignoring case and spaces, and is idempotent', async () => {
    await addUser('comp-by-email', 'Mixed.Case@Example.com');
    const result = await actions.compCourse('  mixed.case@example.COM ', 'fixture');
    expect(result).toEqual({ ok: true, message: 'Gave Name comp-by-email (Mixed.Case@Example.com) free access to Fixture Course.' });
    await actions.compCourse('mixed.case@example.com', 'fixture');
    const rows = await db().select().from(schema.orders).where(eq(schema.orders.userId, 'comp-by-email'));
    expect(rows).toHaveLength(1);
    const enrolled = await db().select().from(schema.enrollments).where(eq(schema.enrollments.userId, 'comp-by-email'));
    expect(enrolled).toMatchObject([{ status: 'active', courseSlug: 'fixture' }]);
  });

  it('says plainly when there is no account with that email', async () => {
    expect(await actions.compCourse('nobody@example.com', 'fixture')).toEqual({ ok: false, error: 'No account with that email.' });
  });

  it('validates the email and the course before touching the database', async () => {
    expect(await actions.compCourse('not-an-email', 'fixture')).toMatchObject({ ok: false, error: 'Enter a valid email address.' });
    expect(await actions.compCourse('', 'fixture')).toMatchObject({ ok: false });
    expect(await actions.compCourse(42 as unknown as string, 'fixture')).toMatchObject({ ok: false });
    expect(await actions.compCourse('a@example.com', 'no-such-course')).toEqual({ ok: false, error: 'Choose a course from the list.' });
    expect(await actions.compCourse('a@example.com', undefined as unknown as string)).toMatchObject({ ok: false });
  });
});

describe('revokeBadgeAction', () => {
  it('revokes an active badge with the reason, then reports it as already revoked', async () => {
    await addUser('rev-u1', 'rev1@example.com');
    const id = await addBadge('rev-u1', 'fixture');
    expect(await actions.revokeBadgeAction(` ${id} `, '  Issued in error  ')).toEqual({ ok: true, message: 'Badge revoked.' });
    const [badge] = await db().select().from(schema.badges).where(eq(schema.badges.id, id));
    expect(badge.revokedAt).toBeInstanceOf(Date);
    expect(badge.revokedReason).toBe('Issued in error');
    expect(await actions.revokeBadgeAction(id, 'again')).toEqual({ ok: false, error: 'No active badge with that id. It may not exist or may already be revoked.' });
  });

  it('validates the badge id and the reason', async () => {
    expect(await actions.revokeBadgeAction('short', 'reason')).toEqual({ ok: false, error: 'A badge id is 22 letters and numbers.' });
    expect(await actions.revokeBadgeAction('a'.repeat(21) + '-', 'reason')).toMatchObject({ ok: false });
    expect(await actions.revokeBadgeAction('a'.repeat(22), '   ')).toEqual({ ok: false, error: 'Give a reason (1 to 200 characters).' });
    expect(await actions.revokeBadgeAction('a'.repeat(22), 'r'.repeat(201))).toEqual({ ok: false, error: 'Give a reason (1 to 200 characters).' });
    expect(await actions.revokeBadgeAction('a'.repeat(22), 7 as unknown as string)).toMatchObject({ ok: false });
    expect(await actions.revokeBadgeAction(null as unknown as string, 'reason')).toMatchObject({ ok: false });
  });

  it('accepts a reason of exactly 200 characters', async () => {
    await addUser('rev-u2', 'rev2@example.com');
    const id = await addBadge('rev-u2', 'fixture');
    expect(await actions.revokeBadgeAction(id, 'r'.repeat(200))).toEqual({ ok: true, message: 'Badge revoked.' });
  });
});

describe('lookupBadgeForRevoke', () => {
  it('shows whose badge it is and for which course, and changes nothing', async () => {
    await addUser('look-u1', 'look1@example.com');
    const id = await addBadge('look-u1', 'fixture');
    expect(await actions.lookupBadgeForRevoke(` ${id} `)).toEqual({ ok: true, badgeId: id, displayName: 'Name look-u1', courseTitle: 'Fixture Course' });
    const [badge] = await db().select().from(schema.badges).where(eq(schema.badges.id, id));
    expect(badge.revokedAt).toBeNull();
  });

  it('says plainly when the id is malformed, unknown or already revoked', async () => {
    expect(await actions.lookupBadgeForRevoke('short')).toEqual({ ok: false, error: 'A badge id is 22 letters and numbers.' });
    expect(await actions.lookupBadgeForRevoke(7 as unknown as string)).toMatchObject({ ok: false });
    expect(await actions.lookupBadgeForRevoke('Z'.repeat(22))).toEqual({ ok: false, error: 'No badge with that id.' });
    await addUser('look-u2', 'look2@example.com');
    const id = await addBadge('look-u2', 'fixture');
    await actions.revokeBadgeAction(id, 'test');
    expect(await actions.lookupBadgeForRevoke(id)).toEqual({ ok: false, error: 'That badge is already revoked.' });
  });

  it('is refused to anyone but an admin', async () => {
    await addUser('look-u3', 'look3@example.com');
    const id = await addBadge('look-u3', 'fixture');
    for (const who of [null, viewer('stu-look')]) {
      currentViewer = who;
      expect(await actions.lookupBadgeForRevoke(id)).toEqual({ ok: false, error: 'Not allowed.' });
    }
  });
});

describe('admin lists', () => {
  const insertOrder = (over: Partial<typeof schema.orders.$inferInsert> & { id: string }) =>
    db()
      .insert(schema.orders)
      .values({
        userId: '',
        courseSlug: '',
        kind: 'purchase',
        stripeSessionId: null,
        stripePaymentIntentId: null,
        amountCents: 0,
        currency: 'usd',
        receiptUrl: null,
        status: 'paid',
        createdAt: new Date(),
        ...over,
      });

  it('lists every review order (even without a user) for the Needs attention section, newest first', async () => {
    await addUser('rv-user', 'rv@example.com');
    await insertOrder({ id: 'rv-old', status: 'review', userId: '', amountCents: 4900, stripeSessionId: 'cs_rv_old', stripePaymentIntentId: 'pi_rv_old', createdAt: new Date('2026-01-01T00:00:00Z') });
    await insertOrder({ id: 'rv-new', status: 'review', userId: 'rv-user', courseSlug: 'fixture', amountCents: 4900, stripeSessionId: 'cs_rv_new', stripePaymentIntentId: 'pi_rv_new', createdAt: new Date('2026-02-01T00:00:00Z') });
    const list = await adminLib.listReviewOrders();
    const mine = list.filter((order) => order.id.startsWith('rv-'));
    expect(mine.map((order) => order.id)).toEqual(['rv-new', 'rv-old']);
    expect(mine[0]).toMatchObject({ userId: 'rv-user', email: 'rv@example.com', courseSlug: 'fixture', stripeSessionId: 'cs_rv_new', stripePaymentIntentId: 'pi_rv_new', currency: 'usd', amountCents: 4900 });
    expect(mine[1]).toMatchObject({ userId: '', email: null, courseSlug: '', stripeSessionId: 'cs_rv_old' });
  });

  it('skips placeholder orders and review orders in the orders table, and shows the rest with the buyer email', async () => {
    await addUser('ord-user', 'ord@example.com');
    await insertOrder({ id: 'ord-placeholder', status: 'refunded', userId: '', courseSlug: '', stripePaymentIntentId: 'pi_ph' });
    await insertOrder({ id: 'ord-review', status: 'review', userId: 'ord-user', courseSlug: 'fixture' });
    await insertOrder({ id: 'ord-paid', status: 'paid', userId: 'ord-user', courseSlug: 'fixture', amountCents: 4900, receiptUrl: 'https://pay.stripe.com/r/1' });
    await insertOrder({ id: 'ord-refunded', status: 'refunded', userId: 'ord-user', courseSlug: 'fixture', amountCents: 4900 });
    const { rows, truncated } = await adminLib.listOrders(200);
    const ids = rows.map((row) => row.id);
    expect(ids).toEqual(expect.arrayContaining(['ord-paid', 'ord-refunded']));
    expect(ids).not.toContain('ord-placeholder');
    expect(ids).not.toContain('ord-review');
    expect(rows.find((row) => row.id === 'ord-paid')).toMatchObject({ email: 'ord@example.com', courseSlug: 'fixture', amountCents: 4900, status: 'paid' });
    expect(truncated).toBe(false);
  });

  it('limits a list to the most recent rows and says when it was cut', async () => {
    const limited = await adminLib.listOrders(1);
    expect(limited.rows).toHaveLength(1);
    expect(limited.truncated).toBe(true);
    const students = await adminLib.listStudents(1);
    expect(students.rows).toHaveLength(1);
    expect(students.truncated).toBe(true);
  });

  it('lists students with email, name, joined date and their courses', async () => {
    await addUser('stu-list', 'list@example.com', 'Lena List', new Date('2030-01-01T12:00:00Z'));
    await orders.grantComp('stu-list', 'fixture');
    await orders.grantComp('stu-list', 'second');
    await db().update(schema.enrollments).set({ status: 'revoked' }).where(and(eq(schema.enrollments.userId, 'stu-list'), eq(schema.enrollments.courseSlug, 'second')));
    const { rows } = await adminLib.listStudents(200);
    expect(rows[0]).toMatchObject({ id: 'stu-list', email: 'list@example.com', name: 'Lena List' });
    expect(rows[0].joinedAt).toBeInstanceOf(Date);
    expect(rows[0].courses).toEqual([
      { slug: 'fixture', title: 'Fixture Course', status: 'active' },
      { slug: 'second', title: 'Second Course', status: 'revoked' },
    ]);
  });

  it('computes pass rate per catalog course from distinct users with submitted attempts', async () => {
    const attempt = (userId: string, courseSlug: string, passed: boolean | null) =>
      db().insert(schema.examAttempts).values({
        id: randomUUID(),
        userId,
        courseSlug,
        drawn: [],
        passed,
        scorePct: passed === null ? null : passed ? 90 : 40,
        startedAt: new Date(),
        submittedAt: passed === null ? null : new Date(),
      });
    await attempt('pr-1', 'fixture', false);
    await attempt('pr-1', 'fixture', false);
    await attempt('pr-1', 'fixture', true);
    await attempt('pr-2', 'fixture', false);
    await attempt('pr-3', 'fixture', null);
    const rates = await adminLib.coursePassRates();
    expect(rates.find((r) => r.courseSlug === 'fixture')).toEqual({ courseSlug: 'fixture', title: 'Fixture Course', attempted: 2, passed: 1, rate: 0.5 });
    expect(rates.find((r) => r.courseSlug === 'second')).toEqual({ courseSlug: 'second', title: 'Second Course', attempted: 0, passed: 0, rate: 0 });
  });

  it('lists recent badges with owner and status', async () => {
    await addUser('bd-user', 'bd@example.com');
    const id = await addBadge('bd-user', 'fixture');
    await actions.revokeBadgeAction(id, 'test');
    const { rows } = await adminLib.listBadges(200);
    expect(rows.find((row) => row.id === id)).toMatchObject({ email: 'bd@example.com', courseSlug: 'fixture', revoked: true });
  });
});
