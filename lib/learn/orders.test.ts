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
    metadata: { courseSlug: 'fixture', userId },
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

  it.each([
    ['unpaid', { payment_status: 'unpaid' }],
    ['unknown course', { metadata: { courseSlug: 'no-such-course', userId: 'u-bad' } }],
    ['amount below the price', { amount_total: 100 }],
    ['missing amount', { amount_total: null }],
    ['another currency', { currency: 'eur' }],
    ['missing user', { client_reference_id: null, metadata: { courseSlug: 'fixture' } }],
    ['user mismatch', { metadata: { courseSlug: 'fixture', userId: 'someone-else' } }],
    ['no payment intent', { payment_intent: null }],
  ])('grants nothing for a session with %s', async (_label, over) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await orders.fulfillCheckout(session(`cs_bad_${randomUUID()}`, 'u-bad', over))).toBe('ignored');
    expect(await ordersFor('u-bad')).toHaveLength(0);
    expect(await enrollmentsFor('u-bad')).toHaveLength(0);
    // Paid-but-unusable sessions are logged for follow-up; an unpaid one is routine.
    expect(warn).toHaveBeenCalledTimes((over as { payment_status?: string }).payment_status === 'unpaid' ? 0 : 1);
    warn.mockRestore();
  });

  it('accepts an expanded payment intent object', async () => {
    await orders.fulfillCheckout(session('cs_obj', 'u-obj', { payment_intent: { id: 'pi_expanded' } }));
    expect((await ordersFor('u-obj'))[0].stripePaymentIntentId).toBe('pi_expanded');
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
