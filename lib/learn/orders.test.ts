import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import type Stripe from 'stripe';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as schema from '@/lib/db/schema';
import { startTestDb } from '@/test/setup-db';
import { stubAcademyEnv } from '@/test/stub-env';

// A published fixture course (the real registry only holds a draft sample).
vi.mock('@/content/courses', () => {
  const lesson = { slug: 'a', title: 'A', minutes: 5, file: 'a.mdx', load: async () => ({ default: () => null }) };
  const base = { subtitle: '', summary: '', level: 'Beginner', hours: 1, skills: [], examSize: 5 };
  const modules = [{ slug: 'm1', title: 'M1', recap: [], lessons: [lesson] }];
  return { courses: [{ ...base, modules, slug: 'fixture', title: 'Fixture Course', priceCents: 4900, draft: false }] };
});

let testDb: Awaited<ReturnType<typeof startTestDb>>;
let pool: mysql.Pool;
let orders: typeof import('./orders');
const db = () => drizzle(pool, { schema, mode: 'default' });

/** A completed, paid Checkout Session as Stripe sends it (only the fields fulfillment reads). */
function session(id: string, userId: string, over: Record<string, unknown> = {}): Stripe.Checkout.Session {
  return {
    id,
    object: 'checkout.session',
    mode: 'payment',
    status: 'complete',
    payment_status: 'paid',
    amount_total: 4900,
    currency: 'usd',
    client_reference_id: userId,
    metadata: { courseSlug: 'fixture', userId, priceCents: '4900' },
    payment_intent: `pi_${id}`,
    ...over,
  } as unknown as Stripe.Checkout.Session;
}

const ordersFor = async (userId: string) =>
  db().select().from(schema.orders).where(eq(schema.orders.userId, userId));
const enrollmentsFor = async (userId: string) =>
  db().select().from(schema.enrollments).where(eq(schema.enrollments.userId, userId));
const orderByPi = async (pi: string) =>
  db().select().from(schema.orders).where(eq(schema.orders.stripePaymentIntentId, pi));

beforeAll(async () => {
  testDb = await startTestDb();
  pool = mysql.createPool(testDb.url);
  stubAcademyEnv({ DATABASE_URL: testDb.url });
  orders = await import('./orders');
}, 180_000);

afterAll(async () => {
  vi.unstubAllEnvs();
  await pool?.end();
  await testDb?.stop();
}, 60_000);

describe('fulfillCheckout', () => {
  it('creates a paid order and an active enrollment from Stripe data', async () => {
    expect(await orders.fulfillCheckout(session('cs_ok', 'u-ok'), { receiptUrl: 'https://pay.stripe.com/r/1' })).toBe(
      'fulfilled',
    );
    const [order] = await ordersFor('u-ok');
    expect(order).toMatchObject({
      courseSlug: 'fixture',
      kind: 'purchase',
      stripeSessionId: 'cs_ok',
      stripePaymentIntentId: 'pi_cs_ok',
      amountCents: 4900,
      currency: 'usd',
      receiptUrl: 'https://pay.stripe.com/r/1',
      status: 'paid',
    });
    expect(await enrollmentsFor('u-ok')).toMatchObject([{ courseSlug: 'fixture', orderId: order.id, status: 'active' }]);
  });

  it('is idempotent: fulfilling the same session twice leaves one order and one enrollment', async () => {
    await orders.fulfillCheckout(session('cs_twice', 'u-twice'));
    await orders.fulfillCheckout(session('cs_twice', 'u-twice'));
    expect(await ordersFor('u-twice')).toHaveLength(1);
    expect(await enrollmentsFor('u-twice')).toHaveLength(1);
  });

  it('stores the amount actually charged, including tax', async () => {
    await orders.fulfillCheckout(session('cs_tax', 'u-tax', { amount_total: 5302 }));
    expect((await ordersFor('u-tax'))[0].amountCents).toBe(5302);
  });

  it('an unpaid session (delayed payment method) grants nothing and records nothing, logged at info', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    expect(await orders.fulfillCheckout(session('cs_unpaid', 'u-unpaid', { payment_status: 'unpaid' }))).toBe('ignored');
    expect(await ordersFor('u-unpaid')).toHaveLength(0);
    expect(await enrollmentsFor('u-unpaid')).toHaveLength(0);
    expect(info.mock.calls[0].join(' ')).toMatch(/cs_unpaid not fulfilled yet: payment_status unpaid/);
    info.mockRestore();
  });

  it.each([
    ['unknown course', { metadata: { courseSlug: 'no-such-course', userId: 'u-bad', priceCents: '4900' } }],
    ['amount below the price charged at creation', { amount_total: 100 }],
    ['missing amount', { amount_total: null }],
    ['another currency', { currency: 'eur' }],
    ['missing user', { client_reference_id: null, metadata: { courseSlug: 'fixture', priceCents: '4900' } }],
    ['user mismatch', { metadata: { courseSlug: 'fixture', userId: 'someone-else', priceCents: '4900' } }],
    ['no priceCents in metadata', { metadata: { courseSlug: 'fixture', userId: 'u-bad' } }],
    ['a malformed priceCents', { metadata: { courseSlug: 'fixture', userId: 'u-bad', priceCents: '49.00' } }],
    ['a zero priceCents', { metadata: { courseSlug: 'fixture', userId: 'u-bad', priceCents: '0' } }],
    ['no payment intent', { payment_intent: null }],
  ])('a paid session with %s grants nothing but leaves a review order', async (_label, over) => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const id = `cs_bad_${randomUUID()}`;
    expect(await orders.fulfillCheckout(session(id, 'u-bad', over))).toBe('review');
    // Twice: still one review row.
    expect(await orders.fulfillCheckout(session(id, 'u-bad', over))).toBe('review');
    const rows = await db().select().from(schema.orders).where(eq(schema.orders.stripeSessionId, id));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: 'review', kind: 'purchase', receiptUrl: null });
    expect(await enrollmentsFor('u-bad')).toHaveLength(0);
    // One line per attempt, naming the session and the reason, with no email or name in it.
    expect(errors.mock.calls[0].join(' ')).toMatch(new RegExp(`paid session ${id} granted nothing and needs review: `));
    expect(errors.mock.calls[0].join(' ')).not.toMatch(/@/);
    errors.mockRestore();
  });

  it('a review order keeps what is known about the purchase', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    await orders.fulfillCheckout(session('cs_review_known', 'u-review', { amount_total: 1000 }));
    expect(await ordersFor('u-review')).toMatchObject([
      {
        status: 'review',
        courseSlug: 'fixture',
        stripeSessionId: 'cs_review_known',
        stripePaymentIntentId: 'pi_cs_review_known',
        amountCents: 1000,
        currency: 'usd',
      },
    ]);
    errors.mockRestore();
  });

  it('grants at the price stamped at creation, even after the course price changed', async () => {
    // The fixture course now costs 4900; this session was opened when it cost 3900.
    const old = session('cs_old_price', 'u-old-price', { amount_total: 3900, metadata: { courseSlug: 'fixture', userId: 'u-old-price', priceCents: '3900' } });
    expect(await orders.fulfillCheckout(old)).toBe('fulfilled');
    expect(await ordersFor('u-old-price')).toMatchObject([{ status: 'paid', amountCents: 3900 }]);
    expect((await enrollmentsFor('u-old-price'))[0].status).toBe('active');
  });

  it('accepts an expanded payment intent object', async () => {
    await orders.fulfillCheckout(session('cs_obj', 'u-obj', { payment_intent: { id: 'pi_expanded' } }));
    expect((await ordersFor('u-obj'))[0].stripePaymentIntentId).toBe('pi_expanded');
  });

  it('ignores a session that is not an academy checkout (no user and no course): no order, logged at info', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const foreign = session('cs_foreign', 'unused', { client_reference_id: null, metadata: {} });
    expect(await orders.fulfillCheckout(foreign)).toBe('ignored');
    expect(await db().select().from(schema.orders).where(eq(schema.orders.stripeSessionId, 'cs_foreign'))).toHaveLength(0);
    expect(await orderByPi('pi_cs_foreign')).toHaveLength(0);
    expect(info.mock.calls[0].join(' ')).toMatch(/cs_foreign is not an academy checkout/);
    expect(errors).not.toHaveBeenCalled();
    // Without metadata at all, the same.
    expect(await orders.fulfillCheckout(session('cs_foreign2', 'unused', { client_reference_id: null, metadata: null }))).toBe('ignored');
    expect(await orderByPi('pi_cs_foreign2')).toHaveLength(0);
    info.mockRestore();
    errors.mockRestore();
  });

  it('a review order that later grants becomes a normal paid order', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await orders.fulfillCheckout(session('cs_review_then_ok', 'u-review-ok', { amount_total: 100 }))).toBe('review');
    expect(await orders.fulfillCheckout(session('cs_review_then_ok', 'u-review-ok'))).toBe('fulfilled');
    expect(await ordersFor('u-review-ok')).toMatchObject([{ stripeSessionId: 'cs_review_then_ok', status: 'paid', amountCents: 4900 }]);
    expect((await enrollmentsFor('u-review-ok'))[0].status).toBe('active');
    errors.mockRestore();
  });
});

describe('one order per payment intent', () => {
  const row = (over: Partial<typeof schema.orders.$inferInsert>) => ({
    id: randomUUID(),
    userId: 'u-uq',
    courseSlug: 'fixture',
    kind: 'purchase' as const,
    stripeSessionId: null,
    stripePaymentIntentId: null,
    amountCents: 0,
    currency: 'usd',
    receiptUrl: null,
    status: 'paid' as const,
    createdAt: new Date(),
    ...over,
  });

  it('two orders with the same payment intent cannot coexist', async () => {
    await db().insert(schema.orders).values(row({ stripePaymentIntentId: 'pi_unique' }));
    await expect(db().insert(schema.orders).values(row({ stripePaymentIntentId: 'pi_unique' }))).rejects.toThrow();
    expect(await orderByPi('pi_unique')).toHaveLength(1);
  });

  it('orders without a payment intent (comps) repeat freely', async () => {
    await db().insert(schema.orders).values([row({ kind: 'comp', status: 'comp' }), row({ kind: 'comp', status: 'comp' })]);
    await orders.grantComp('u-uq-comp-1', 'fixture');
    await orders.grantComp('u-uq-comp-2', 'fixture');
    expect((await ordersFor('u-uq-comp-1')).length + (await ordersFor('u-uq-comp-2')).length).toBe(2);
  });

  it('a review row stored before its intent was known absorbs a refund placeholder for that intent', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    // Paid, but the intent was missing: a review row with no intent.
    expect(await orders.fulfillCheckout(session('cs_fold', 'u-fold', { payment_intent: null }))).toBe('review');
    // The refund for the intent arrives: a placeholder keyed by it.
    await orders.revokeForPaymentIntent('pi_cs_fold', 'refunded');
    // The session completes again with its intent: one order, refunded, no access.
    expect(await orders.fulfillCheckout(session('cs_fold', 'u-fold'))).toBe('ignored');
    const rows = await orderByPi('pi_cs_fold');
    expect(rows).toMatchObject([{ stripeSessionId: 'cs_fold', userId: 'u-fold', status: 'refunded' }]);
    expect(await ordersFor('u-fold')).toHaveLength(1);
    expect(await enrollmentsFor('u-fold')).toMatchObject([{ status: 'revoked' }]);
    errors.mockRestore();
  });
});

describe('revokeForPaymentIntent', () => {
  it('a refund after purchase revokes the enrollment and marks the order refunded', async () => {
    await orders.fulfillCheckout(session('cs_ref', 'u-ref'));
    await orders.revokeForPaymentIntent('pi_cs_ref', 'refunded');
    expect((await ordersFor('u-ref'))[0].status).toBe('refunded');
    expect((await enrollmentsFor('u-ref'))[0].status).toBe('revoked');
  });

  it('a dispute marks the order disputed and revokes access', async () => {
    await orders.fulfillCheckout(session('cs_dis', 'u-dis'));
    await orders.revokeForPaymentIntent('pi_cs_dis', 'disputed');
    expect((await ordersFor('u-dis'))[0].status).toBe('disputed');
    expect((await enrollmentsFor('u-dis'))[0].status).toBe('revoked');
  });

  it('before completion: creates a placeholder, and the late completion never activates access', async () => {
    await orders.revokeForPaymentIntent('pi_cs_early', 'refunded');
    const [placeholder] = await orderByPi('pi_cs_early');
    expect(placeholder).toMatchObject({ status: 'refunded', stripeSessionId: null });

    expect(await orders.fulfillCheckout(session('cs_early', 'u-early'))).toBe('ignored');
    const rows = await orderByPi('pi_cs_early');
    expect(rows).toHaveLength(1);
    // The placeholder is filled in from the session, but stays refunded.
    expect(rows[0]).toMatchObject({ id: placeholder.id, userId: 'u-early', courseSlug: 'fixture', stripeSessionId: 'cs_early', status: 'refunded' });
    expect(await enrollmentsFor('u-early')).toMatchObject([{ status: 'revoked', orderId: placeholder.id }]);
  });

  it('is idempotent for a repeated revocation', async () => {
    await orders.revokeForPaymentIntent('pi_cs_rep', 'disputed');
    await orders.revokeForPaymentIntent('pi_cs_rep', 'disputed');
    expect(await orderByPi('pi_cs_rep')).toHaveLength(1);
  });

  it('keeps access that another order still backs', async () => {
    await orders.grantComp('u-both', 'fixture');
    await orders.fulfillCheckout(session('cs_both', 'u-both'));
    await orders.revokeForPaymentIntent('pi_cs_both', 'refunded');
    expect((await enrollmentsFor('u-both'))[0].status).toBe('active');
  });

  it('a new purchase after a refund restores access', async () => {
    await orders.fulfillCheckout(session('cs_again1', 'u-again'));
    await orders.revokeForPaymentIntent('pi_cs_again1', 'refunded');
    await orders.fulfillCheckout(session('cs_again2', 'u-again'));
    const [enrollment] = await enrollmentsFor('u-again');
    const paid = (await ordersFor('u-again')).find((o) => o.stripeSessionId === 'cs_again2');
    expect(enrollment).toMatchObject({ status: 'active', orderId: paid?.id });
  });
});

describe('grantComp', () => {
  it('creates a comp order and an active enrollment, once', async () => {
    await orders.grantComp('u-comp', 'fixture');
    await orders.grantComp('u-comp', 'fixture');
    expect(await ordersFor('u-comp')).toMatchObject([{ kind: 'comp', status: 'comp', amountCents: 0, stripeSessionId: null }]);
    expect(await enrollmentsFor('u-comp')).toMatchObject([{ status: 'active' }]);
  });

  it('restores a revoked enrollment', async () => {
    await orders.fulfillCheckout(session('cs_comp_back', 'u-comp-back'));
    await orders.revokeForPaymentIntent('pi_cs_comp_back', 'refunded');
    await orders.grantComp('u-comp-back', 'fixture');
    expect((await enrollmentsFor('u-comp-back'))[0].status).toBe('active');
  });

  it('refuses an unknown course', async () => {
    await expect(orders.grantComp('u-comp-x', 'no-such-course')).rejects.toThrow();
    expect(await ordersFor('u-comp-x')).toHaveLength(0);
  });
});
