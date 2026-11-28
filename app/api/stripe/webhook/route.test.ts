import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import Stripe from 'stripe';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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

const SECRET = 'whsec_test_secret';

let testDb: Awaited<ReturnType<typeof startTestDb>>;
let pool: mysql.Pool;
let POST: typeof import('./route').POST;
let stripe: typeof import('@/lib/stripe').stripe;
let retrieve: ReturnType<typeof vi.fn>;
const db = () => drizzle(pool, { schema, mode: 'default' });

let seq = 0;
const nextId = (prefix: string) => `${prefix}_${Date.now()}_${++seq}`;

function event(type: string, object: Record<string, unknown>, id = nextId('evt')) {
  return { id, object: 'event', type, api_version: Stripe.API_VERSION, created: 1, livemode: false, data: { object } };
}

function completedSession(sessionId: string, userId: string, pi: string, over: Record<string, unknown> = {}) {
  return {
    id: sessionId,
    object: 'checkout.session',
    mode: 'payment',
    status: 'complete',
    payment_status: 'paid',
    amount_total: 4900,
    currency: 'usd',
    client_reference_id: userId,
    metadata: { courseSlug: 'fixture', userId, priceCents: '4900' },
    payment_intent: pi,
    ...over,
  };
}

const charge = (pi: string, refunded: boolean) => ({
  id: nextId('ch'),
  object: 'charge',
  amount: 4900,
  amount_refunded: refunded ? 4900 : 1000,
  currency: 'usd',
  refunded,
  payment_intent: pi,
});

const dispute = (pi: string) => ({ id: nextId('dp'), object: 'dispute', amount: 4900, currency: 'usd', charge: 'ch_x', payment_intent: pi });

/** Delivers an event the way Stripe does: raw JSON body plus a valid Stripe-Signature header. */
async function deliver(evt: object, { secret = SECRET, signature }: { secret?: string; signature?: string | null } = {}) {
  const payload = JSON.stringify(evt);
  const header = signature === undefined ? Stripe.webhooks.generateTestHeaderString({ payload, secret }) : signature;
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (header !== null) headers['stripe-signature'] = header;
  return POST(new Request('http://localhost/api/stripe/webhook', { method: 'POST', body: payload, headers }));
}

const ordersFor = (userId: string) => db().select().from(schema.orders).where(eq(schema.orders.userId, userId));
const enrollmentsFor = (userId: string) => db().select().from(schema.enrollments).where(eq(schema.enrollments.userId, userId));
const eventRows = (id: string) => db().select().from(schema.stripeEvents).where(eq(schema.stripeEvents.id, id));
const countAll = async () => ({
  orders: (await db().select().from(schema.orders)).length,
  enrollments: (await db().select().from(schema.enrollments)).length,
  events: (await db().select().from(schema.stripeEvents)).length,
});

beforeAll(async () => {
  testDb = await startTestDb();
  pool = mysql.createPool(testDb.url);
  stubAcademyEnv({ DATABASE_URL: testDb.url, STRIPE_WEBHOOK_SECRET: SECRET });
  ({ POST } = await import('./route'));
  ({ stripe } = await import('@/lib/stripe'));
}, 180_000);

afterAll(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await pool?.end();
  await testDb?.stop();
}, 60_000);

beforeEach(() => {
  // LEARN_PUBLIC stays "false": Stripe is not a viewer, so the hidden gate must not block it.
  stubAcademyEnv({ DATABASE_URL: testDb.url, STRIPE_WEBHOOK_SECRET: SECRET });
  vi.restoreAllMocks();
  retrieve = vi.fn(async (id: string) => ({ id, latest_charge: { id: 'ch_r', receipt_url: `https://pay.stripe.com/receipts/${id}` } }));
  vi.spyOn(stripe.paymentIntents, 'retrieve').mockImplementation(retrieve as never);
});

describe('POST /api/stripe/webhook', () => {
  it('rejects a bad signature with 400 and writes nothing', async () => {
    const before = await countAll();
    const evt = event('checkout.session.completed', completedSession('cs_bad', 'u-bad', 'pi_bad'));
    expect((await deliver(evt, { secret: 'whsec_wrong' })).status).toBe(400);
    expect((await deliver(evt, { signature: null })).status).toBe(400);
    expect((await deliver(evt, { signature: 't=1,v1=deadbeef' })).status).toBe(400);
    expect(await countAll()).toEqual(before);
    expect(retrieve).not.toHaveBeenCalled();
  });

  it('completed session creates one paid order and one active enrollment', async () => {
    const res = await deliver(event('checkout.session.completed', completedSession('cs_1', 'u-1', 'pi_1')));
    expect(res.status).toBe(200);
    const rows = await ordersFor('u-1');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      status: 'paid',
      kind: 'purchase',
      courseSlug: 'fixture',
      stripeSessionId: 'cs_1',
      stripePaymentIntentId: 'pi_1',
      amountCents: 4900,
      currency: 'usd',
      receiptUrl: 'https://pay.stripe.com/receipts/pi_1',
    });
    expect(await enrollmentsFor('u-1')).toMatchObject([{ status: 'active', courseSlug: 'fixture', orderId: rows[0].id }]);
    expect(retrieve).toHaveBeenCalledWith('pi_1', { expand: ['latest_charge'] });
  });

  it('same event delivered twice creates nothing new', async () => {
    const evt = event('checkout.session.completed', completedSession('cs_dup', 'u-dup', 'pi_dup'));
    expect((await deliver(evt)).status).toBe(200);
    const after = await countAll();
    expect((await deliver(evt)).status).toBe(200);
    expect(await countAll()).toEqual(after);
    expect(await ordersFor('u-dup')).toHaveLength(1);
    expect(await enrollmentsFor('u-dup')).toHaveLength(1);
    expect(await eventRows(evt.id)).toHaveLength(1);
    // The redelivery was skipped at the event level, before any Stripe call.
    expect(retrieve).toHaveBeenCalledTimes(1);
  });

  it('refund before completion leaves enrollment revoked', async () => {
    expect((await deliver(event('charge.refunded', charge('pi_early', true)))).status).toBe(200);
    expect((await deliver(event('checkout.session.completed', completedSession('cs_early', 'u-early', 'pi_early')))).status).toBe(200);
    const rows = await ordersFor('u-early');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: 'refunded', stripeSessionId: 'cs_early' });
    const enrollment = await enrollmentsFor('u-early');
    expect(enrollment.filter((e) => e.status === 'active')).toHaveLength(0);
    expect(enrollment).toMatchObject([{ status: 'revoked' }]);
  });

  it('refund after completion revokes access', async () => {
    await deliver(event('checkout.session.completed', completedSession('cs_ref', 'u-ref', 'pi_ref')));
    expect((await deliver(event('charge.refunded', charge('pi_ref', true)))).status).toBe(200);
    expect((await ordersFor('u-ref'))[0].status).toBe('refunded');
    expect((await enrollmentsFor('u-ref'))[0].status).toBe('revoked');
  });

  it('a partial refund keeps access', async () => {
    await deliver(event('checkout.session.completed', completedSession('cs_part', 'u-part', 'pi_part')));
    expect((await deliver(event('charge.refunded', charge('pi_part', false)))).status).toBe(200);
    expect((await ordersFor('u-part'))[0].status).toBe('paid');
    expect((await enrollmentsFor('u-part'))[0].status).toBe('active');
  });

  it('dispute revokes access', async () => {
    await deliver(event('checkout.session.completed', completedSession('cs_dis', 'u-dis', 'pi_dis')));
    expect((await deliver(event('charge.dispute.created', dispute('pi_dis')))).status).toBe(200);
    expect((await ordersFor('u-dis'))[0].status).toBe('disputed');
    expect((await enrollmentsFor('u-dis'))[0].status).toBe('revoked');
  });

  it('dispute before completion never grants access', async () => {
    await deliver(event('charge.dispute.created', dispute('pi_dis_early')));
    await deliver(event('checkout.session.completed', completedSession('cs_dis_early', 'u-dis-early', 'pi_dis_early')));
    expect((await ordersFor('u-dis-early'))[0].status).toBe('disputed');
    expect((await enrollmentsFor('u-dis-early')).filter((e) => e.status === 'active')).toHaveLength(0);
  });

  it('an unpaid completion grants nothing, then async_payment_succeeded grants', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const pending = completedSession('cs_unpaid', 'u-unpaid', 'pi_unpaid', { payment_status: 'unpaid' });
    const completed = event('checkout.session.completed', pending);
    expect((await deliver(completed)).status).toBe(200);
    expect(await ordersFor('u-unpaid')).toHaveLength(0);
    expect(await enrollmentsFor('u-unpaid')).toHaveLength(0);
    expect(await eventRows(completed.id)).toHaveLength(1);
    expect(info).toHaveBeenCalled(); // never silent

    // The bank debit clears later: same session, now paid.
    const paid = completedSession('cs_unpaid', 'u-unpaid', 'pi_unpaid');
    expect((await deliver(event('checkout.session.async_payment_succeeded', paid))).status).toBe(200);
    expect(await ordersFor('u-unpaid')).toMatchObject([
      { status: 'paid', stripeSessionId: 'cs_unpaid', receiptUrl: 'https://pay.stripe.com/receipts/pi_unpaid' },
    ]);
    expect((await enrollmentsFor('u-unpaid'))[0].status).toBe('active');
  });

  it('async_payment_succeeded alone grants access', async () => {
    const res = await deliver(event('checkout.session.async_payment_succeeded', completedSession('cs_async', 'u-async', 'pi_async')));
    expect(res.status).toBe(200);
    expect(await ordersFor('u-async')).toMatchObject([{ status: 'paid' }]);
    expect((await enrollmentsFor('u-async'))[0].status).toBe('active');
  });

  it('async_payment_failed grants nothing and records the event', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const failed = completedSession('cs_async_fail', 'u-async-fail', 'pi_async_fail', { payment_status: 'unpaid' });
    const evt = event('checkout.session.async_payment_failed', failed);
    expect((await deliver(evt)).status).toBe(200);
    expect(await ordersFor('u-async-fail')).toHaveLength(0);
    expect(await enrollmentsFor('u-async-fail')).toHaveLength(0);
    expect(await eventRows(evt.id)).toHaveLength(1);
    expect(info.mock.calls[0].join(' ')).toMatch(/cs_async_fail: delayed payment failed/);
  });

  it('a price change after the session opened still grants at the price stamped in metadata', async () => {
    // The course costs 4900 now; this session was created at 3900 and paid 3900.
    const old = completedSession('cs_old', 'u-old', 'pi_old', {
      amount_total: 3900,
      metadata: { courseSlug: 'fixture', userId: 'u-old', priceCents: '3900' },
    });
    expect((await deliver(event('checkout.session.completed', old))).status).toBe(200);
    expect(await ordersFor('u-old')).toMatchObject([{ status: 'paid', amountCents: 3900 }]);
    expect((await enrollmentsFor('u-old'))[0].status).toBe('active');
  });

  it('a paid amount below metadata.priceCents leaves a review order, no enrollment, and records the event', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const evt = event('checkout.session.completed', completedSession('cs_short', 'u-short', 'pi_short', { amount_total: 4000 }));
    expect((await deliver(evt)).status).toBe(200);
    expect(await ordersFor('u-short')).toMatchObject([
      { status: 'review', stripeSessionId: 'cs_short', stripePaymentIntentId: 'pi_short', amountCents: 4000, currency: 'usd' },
    ]);
    expect(await enrollmentsFor('u-short')).toHaveLength(0);
    expect(await eventRows(evt.id)).toHaveLength(1);
    expect(errors.mock.calls[0].join(' ')).toMatch(/cs_short granted nothing and needs review: amount 4000 below the 4900/);
    expect(retrieve).not.toHaveBeenCalled(); // no receipt lookup for a session that grants nothing
  });

  it('still fulfills when the receipt lookup fails, leaving receiptUrl null', async () => {
    retrieve.mockRejectedValueOnce(new Error('stripe down'));
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await deliver(event('checkout.session.completed', completedSession('cs_norc', 'u-norc', 'pi_norc')))).status).toBe(200);
    expect((await ordersFor('u-norc'))[0]).toMatchObject({ status: 'paid', receiptUrl: null });
    expect((await enrollmentsFor('u-norc'))[0].status).toBe('active');
    expect(errors).toHaveBeenCalled();
  });

  it('a failure part-way through records nothing, so a retry can succeed', async () => {
    // A user id longer than the column is a database error after the event row was written.
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const longUser = 'u'.repeat(40);
    const evt = event('checkout.session.completed', completedSession('cs_fail', longUser, 'pi_fail'));
    expect((await deliver(evt)).status).toBe(500);
    expect(await eventRows(evt.id)).toHaveLength(0);
    expect((await db().select().from(schema.orders).where(eq(schema.orders.stripeSessionId, 'cs_fail')))).toHaveLength(0);
    expect(errors.mock.calls[0].join(' ')).toMatch(/checkout\.session\.completed .* failed: Data too long for column 'user_id'/);
  });

  it('a completed session that is not an academy checkout is recorded, logged at info, and creates no order', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const before = await countAll();
    const evt = event('checkout.session.completed', completedSession('cs_not_ours', '', 'pi_not_ours', { client_reference_id: null, metadata: {} }));
    expect((await deliver(evt)).status).toBe(200);
    expect(await eventRows(evt.id)).toHaveLength(1);
    const after = await countAll();
    expect(after.orders).toBe(before.orders);
    expect(after.enrollments).toBe(before.enrollments);
    expect(retrieve).not.toHaveBeenCalled();
    expect(info.mock.calls.flat().join(' ')).toMatch(/cs_not_ours is not an academy checkout/);
  });

  it('acknowledges events it does not handle without changing anything', async () => {
    const before = await countAll();
    const evt = event('customer.created', { id: 'cus_1', object: 'customer' });
    expect((await deliver(evt)).status).toBe(200);
    expect((await countAll()).orders).toBe(before.orders);
    expect((await countAll()).enrollments).toBe(before.enrollments);
  });
});
