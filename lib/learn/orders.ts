import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, eq, inArray, ne, or } from 'drizzle-orm';
import type Stripe from 'stripe';
import type { Viewer } from '@/lib/access';
import { getDb, type Db } from '@/lib/db/client';
import { enrollments, orders, stripeEvents } from '@/lib/db/schema';
import { env } from '@/lib/env';
import { getCourse } from '@/lib/learn/catalog';
import type { Course } from '@/lib/learn/types';
import { stripe } from '@/lib/stripe';

/** A transaction handle, so the webhook can record an event and its effects atomically. */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

type Order = typeof orders.$inferSelect;
type RevokedStatus = 'refunded' | 'disputed';

/**
 * Stripe Tax product code "On demand Online Courses - pre-recorded audio or audio visual content
 * (streamed)": instructional courses on a SaaS platform, streamed, not downloadable.
 * Source: https://docs.stripe.com/tax/tax-codes (Digital products).
 */
export const ONLINE_COURSE_TAX_CODE = 'txcd_20060158';

/** Clicks on "Buy" within the same window reuse one Checkout Session (Stripe idempotency key). */
const CHECKOUT_WINDOW_MS = 10 * 60 * 1000;

const run = <T>(tx: Tx | undefined, fn: (tx: Tx) => Promise<T>): Promise<T> => (tx ? fn(tx) : getDb().transaction(fn));

const idOf = (ref: string | { id: string } | null | undefined): string | null =>
  typeof ref === 'string' ? ref : (ref?.id ?? null);

/** True when a database error (possibly wrapped by Drizzle) is a duplicate-key violation. */
function isDuplicateKey(error: unknown): boolean {
  for (let e = error as { code?: unknown; errno?: unknown; cause?: unknown } | undefined; e; e = e.cause as typeof e) {
    if (e.code === 'ER_DUP_ENTRY' || e.errno === 1062) return true;
  }
  return false;
}

/** Sessions expire about an hour after creation (Stripe's minimum is 30 minutes, default 24 hours). */
const SESSION_LIFETIME_S = 60 * 60;

/**
 * Creates a Checkout Session for one course and returns its URL. The idempotency key covers the
 * viewer, course, price and a 10-minute window, so a double click reuses the first session. Every
 * parameter is derived from those (expires_at from the window's end), because Stripe rejects a
 * reused key whose parameters differ. The price charged is stamped into metadata: fulfillment
 * compares against it, so changing a course price never strands a session opened at the old one.
 */
export async function startCheckout(viewer: Viewer, course: Course): Promise<string> {
  const base = env.BETTER_AUTH_URL.replace(/\/+$/, '');
  const bucket = Math.floor(Date.now() / CHECKOUT_WINDOW_MS);
  const expiresAt = Math.floor(((bucket + 1) * CHECKOUT_WINDOW_MS) / 1000) + SESSION_LIFETIME_S; // 60-70 minutes from now
  const session = await stripe.checkout.sessions.create(
    {
      mode: 'payment',
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: course.priceCents,
            product_data: { name: course.title, tax_code: ONLINE_COURSE_TAX_CODE },
          },
        },
      ],
      automatic_tax: { enabled: true },
      customer_email: viewer.email,
      client_reference_id: viewer.id,
      metadata: { courseSlug: course.slug, userId: viewer.id, priceCents: String(course.priceCents) },
      expires_at: expiresAt,
      success_url: `${base}/account?purchased=${course.slug}`,
      cancel_url: `${base}/learn/${course.slug}`,
    },
    { idempotencyKey: `checkout-${viewer.id}-${course.slug}-${course.priceCents}-${bucket}` },
  );
  if (!session.url) throw new Error(`Checkout Session ${session.id} has no URL`);
  return session.url;
}

type Grant = { userId: string; courseSlug: string; paymentIntentId: string; amountCents: number; currency: string };

/**
 * Why a session grants nothing. `paid: true` means money was taken, so a person must look at it.
 * `foreign: true` means the session is not an academy checkout at all (some other use of the Stripe
 * account), so it is none of our business.
 */
type NoGrant = { paid: boolean; reason: string; foreign?: boolean };

/**
 * What a session grants, trusting only Stripe's data: the user and course we put in the session,
 * a known course, USD, and at least the price stamped into its metadata at creation (only our
 * secret key can set metadata). The course's current price is deliberately not used: it may have
 * changed while the session was open.
 */
function readGrant(session: Stripe.Checkout.Session): Grant | NoGrant {
  // Every academy checkout carries both; a session with neither was made by something else.
  if (!session.client_reference_id && !session.metadata?.courseSlug) {
    return { paid: false, foreign: true, reason: 'not an academy checkout' };
  }
  if (session.mode !== 'payment') return { paid: false, reason: `mode ${session.mode}` };
  if (session.payment_status !== 'paid') return { paid: false, reason: `payment_status ${session.payment_status}` };
  const review = (reason: string): NoGrant => ({ paid: true, reason });
  const userId = session.client_reference_id;
  const courseSlug = session.metadata?.courseSlug;
  if (!userId || !courseSlug) return review('missing user or course');
  if (session.metadata?.userId !== userId) return review('user mismatch');
  if (!getCourse(courseSlug)) return review('unknown course');
  const priceText = session.metadata?.priceCents ?? '';
  const priceCents = /^[1-9]\d{0,8}$/.test(priceText) ? Number(priceText) : NaN;
  if (!Number.isSafeInteger(priceCents)) return review('missing or malformed metadata.priceCents');
  if (session.currency !== 'usd') return review(`unexpected currency ${session.currency}`);
  if (session.amount_total == null || session.amount_total < priceCents) {
    return review(`amount ${session.amount_total} below the ${priceCents} charged at creation`);
  }
  const paymentIntentId = idOf(session.payment_intent);
  if (!paymentIntentId) return review('no payment intent');
  return { userId, courseSlug, paymentIntentId, amountCents: session.amount_total, currency: session.currency };
}

const isGrant = (value: Grant | NoGrant): value is Grant => 'paymentIntentId' in value;

/**
 * A paid session that grants nothing must not vanish: it becomes an order with status 'review'
 * (no enrollment) that the admin view lists. Idempotent per session. When a refund or dispute
 * already left a placeholder for its payment intent, that placeholder is filled in instead (the
 * money is already back or contested, so there is nothing left to review).
 */
async function recordForReview(tx: Tx, session: Stripe.Checkout.Session, reason: string): Promise<void> {
  const paymentIntentId = idOf(session.payment_intent);
  const found = await tx
    .select()
    .from(orders)
    .where(
      paymentIntentId
        ? or(eq(orders.stripeSessionId, session.id), eq(orders.stripePaymentIntentId, paymentIntentId))
        : eq(orders.stripeSessionId, session.id),
    )
    .for('update');
  // Column-safe copies of what is known (values come from our own session, but must never break the insert).
  const details = {
    userId: (session.client_reference_id ?? '').slice(0, 36),
    courseSlug: (session.metadata?.courseSlug ?? '').slice(0, 100),
    kind: 'purchase' as const,
    stripeSessionId: session.id,
    stripePaymentIntentId: paymentIntentId,
    amountCents: session.amount_total ?? 0,
    currency: (session.currency ?? '').slice(0, 3),
  };
  if (found.some((o) => o.stripeSessionId === session.id)) return;
  const placeholder = found[0];
  if (placeholder) {
    await tx.update(orders).set(details).where(eq(orders.id, placeholder.id));
  } else {
    await tx.insert(orders).values({ ...details, id: randomUUID(), receiptUrl: null, status: 'review', createdAt: new Date() });
  }
  // One line, no personal data: the session id leads to everything else in the Stripe dashboard.
  console.error(`[stripe] paid session ${session.id} granted nothing and needs review: ${reason}`);
}

/** Locks and returns the user's enrollment row for a course, if any. */
async function lockEnrollment(tx: Tx, userId: string, courseSlug: string) {
  const [row] = await tx
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.userId, userId), eq(enrollments.courseSlug, courseSlug)))
    .for('update');
  return row;
}

/** Active enrollment backed by `orderId`. An already-active enrollment keeps the order that backs it. */
async function activate(tx: Tx, userId: string, courseSlug: string, orderId: string): Promise<void> {
  const current = await lockEnrollment(tx, userId, courseSlug);
  if (!current) {
    await tx.insert(enrollments).values({ id: randomUUID(), userId, courseSlug, orderId, status: 'active', createdAt: new Date() });
  } else if (current.status !== 'active') {
    await tx.update(enrollments).set({ status: 'active', orderId }).where(eq(enrollments.id, current.id));
  }
}

/**
 * Upserts the order for a paid Checkout Session (by session id, or the placeholder a refund or
 * dispute left for its payment intent) and activates the enrollment. Called for
 * `checkout.session.completed` and, for delayed payment methods, `async_payment_succeeded`.
 * A refunded or disputed order never activates access: it is only filled in from the session.
 * Returns 'ignored' when nothing was granted (not paid yet, or already refunded/disputed) and
 * 'review' when money was taken but the session grants nothing (see recordForReview).
 */
export async function fulfillCheckout(
  session: Stripe.Checkout.Session,
  { receiptUrl, tx }: { receiptUrl?: string | null; tx?: Tx } = {},
): Promise<'fulfilled' | 'ignored' | 'review'> {
  const grant = readGrant(session);
  if (!isGrant(grant)) {
    if (grant.foreign) {
      // The event itself is still recorded (handleStripeEvent), so a retry is skipped as a duplicate.
      console.info(`[stripe] session ${session.id} is not an academy checkout, ignored`);
      return 'ignored';
    }
    if (grant.paid) {
      await run(tx, (tx) => recordForReview(tx, session, grant.reason));
      return 'review';
    }
    // Routine for delayed methods (bank debits, transfers): async_payment_succeeded follows.
    console.info(`[stripe] session ${session.id} not fulfilled yet: ${grant.reason}`);
    return 'ignored';
  }
  return run(tx, async (tx) => {
    const found = await tx
      .select()
      .from(orders)
      .where(or(eq(orders.stripeSessionId, session.id), eq(orders.stripePaymentIntentId, grant.paymentIntentId)))
      .for('update');
    const bySession = found.find((o) => o.stripeSessionId === session.id);
    const byIntent = found.find((o) => o.stripePaymentIntentId === grant.paymentIntentId && o !== bySession);
    let order: Order | undefined = bySession ?? byIntent;
    if (bySession && byIntent && byIntent.userId === '') {
      // The payment intent is unique per order. A review row stored for this session before its intent
      // was known and a refund/dispute placeholder for the intent are the same purchase: fold the
      // placeholder into the session's row, keeping its refunded/disputed status.
      await tx.delete(orders).where(eq(orders.id, byIntent.id));
      if (byIntent.status === 'refunded' || byIntent.status === 'disputed') order = { ...bySession, status: byIntent.status };
    }
    const details = {
      userId: grant.userId,
      courseSlug: grant.courseSlug,
      kind: 'purchase' as const,
      stripeSessionId: session.id,
      stripePaymentIntentId: grant.paymentIntentId,
      amountCents: grant.amountCents,
      currency: grant.currency,
      ...(receiptUrl ? { receiptUrl } : {}),
    };

    if (!order) {
      const id = randomUUID();
      await tx.insert(orders).values({ ...details, id, receiptUrl: receiptUrl ?? null, status: 'paid', createdAt: new Date() });
      await activate(tx, grant.userId, grant.courseSlug, id);
      return 'fulfilled';
    }

    // A review row that now grants becomes a normal paid order; refunded and disputed stay as they are.
    const status = order.status === 'review' ? ('paid' as const) : order.status;
    await tx.update(orders).set({ ...details, status }).where(eq(orders.id, order.id));
    if (order.status === 'refunded' || order.status === 'disputed') {
      // Money already went back (or is contested): record the purchase, never grant access.
      if (!(await lockEnrollment(tx, grant.userId, grant.courseSlug))) {
        await tx.insert(enrollments).values({
          id: randomUUID(),
          userId: grant.userId,
          courseSlug: grant.courseSlug,
          orderId: order.id,
          status: 'revoked',
          createdAt: new Date(),
        });
      }
      return 'ignored';
    }
    await activate(tx, grant.userId, grant.courseSlug, order.id);
    return 'fulfilled';
  });
}

/**
 * Marks the order for a payment intent refunded or disputed and revokes the enrollment it backs
 * (unless another paid or comp order for the same course still backs it). When the completion
 * event has not arrived yet, leaves a placeholder order keyed by the payment intent, so the late
 * completion can never activate access.
 */
export async function revokeForPaymentIntent(
  paymentIntentId: string,
  status: RevokedStatus,
  { tx }: { tx?: Tx } = {},
): Promise<void> {
  await run(tx, async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.stripePaymentIntentId, paymentIntentId)).for('update');
    if (!order) {
      // User and course are unknown until the session completes; fulfillCheckout fills them in.
      await tx.insert(orders).values({
        id: randomUUID(),
        userId: '',
        courseSlug: '',
        kind: 'purchase',
        stripeSessionId: null,
        stripePaymentIntentId: paymentIntentId,
        amountCents: 0,
        currency: 'usd',
        receiptUrl: null,
        status,
        createdAt: new Date(),
      });
      return;
    }
    if (order.status !== status) await tx.update(orders).set({ status }).where(eq(orders.id, order.id));
    if (!order.userId) return; // still a placeholder

    const enrollment = await lockEnrollment(tx, order.userId, order.courseSlug);
    if (!enrollment || enrollment.orderId !== order.id || enrollment.status !== 'active') return;
    const [backup] = await tx
      .select({ id: orders.id })
      .from(orders)
      .where(
        and(
          eq(orders.userId, order.userId),
          eq(orders.courseSlug, order.courseSlug),
          inArray(orders.status, ['paid', 'comp']),
          ne(orders.id, order.id),
        ),
      )
      .limit(1);
    await tx
      .update(enrollments)
      .set(backup ? { orderId: backup.id } : { status: 'revoked' })
      .where(eq(enrollments.id, enrollment.id));
  });
}

/** Gives a user free lifetime access to a course (one comp order per user and course). */
export async function grantComp(userId: string, courseSlug: string): Promise<void> {
  if (!getCourse(courseSlug)) throw new Error(`Unknown course: ${courseSlug}`);
  await run(undefined, async (tx) => {
    const [existing] = await tx
      .select({ id: orders.id })
      .from(orders)
      .where(and(eq(orders.userId, userId), eq(orders.courseSlug, courseSlug), eq(orders.kind, 'comp')))
      .for('update');
    const orderId = existing?.id ?? randomUUID();
    if (!existing) {
      await tx.insert(orders).values({
        id: orderId,
        userId,
        courseSlug,
        kind: 'comp',
        stripeSessionId: null,
        stripePaymentIntentId: null,
        amountCents: 0,
        currency: 'usd',
        receiptUrl: null,
        status: 'comp',
        createdAt: new Date(),
      });
    }
    await activate(tx, userId, courseSlug, orderId);
  });
}

/** The receipt link of a payment intent's charge, or null when Stripe cannot be reached. */
async function fetchReceiptUrl(paymentIntentId: string): Promise<string | null> {
  try {
    const intent = await stripe.paymentIntents.retrieve(paymentIntentId, { expand: ['latest_charge'] });
    const charge = intent.latest_charge;
    return charge && typeof charge === 'object' ? (charge.receipt_url ?? null) : null;
  } catch (error) {
    console.error(`[stripe] receipt lookup failed for ${paymentIntentId}:`, error instanceof Error ? error.message : 'unknown error');
    return null;
  }
}

/**
 * Applies one verified webhook event exactly once. The event id is recorded in the same
 * transaction as its effects, so a crash can never mark an event done without them; a redelivered
 * event is skipped. Network calls (the receipt lookup) happen before the transaction opens.
 */
export async function handleStripeEvent(event: Stripe.Event): Promise<'processed' | 'duplicate'> {
  const db = getDb();
  const seen = await db.select({ id: stripeEvents.id }).from(stripeEvents).where(eq(stripeEvents.id, event.id)).limit(1);
  if (seen.length > 0) return 'duplicate';

  let receiptUrl: string | null = null;
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const grant = readGrant(event.data.object);
    if (isGrant(grant)) receiptUrl = await fetchReceiptUrl(grant.paymentIntentId);
  }

  return db.transaction(async (tx) => {
    try {
      await tx.insert(stripeEvents).values({ id: event.id, processedAt: new Date() });
    } catch (error) {
      if (isDuplicateKey(error)) return 'duplicate'; // a concurrent delivery of the same event won
      throw error;
    }

    switch (event.type) {
      // A delayed payment method completes the session unpaid; the money arrives with async_payment_succeeded.
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        await fulfillCheckout(event.data.object, { receiptUrl, tx });
        break;
      case 'checkout.session.async_payment_failed':
        console.info(`[stripe] session ${event.data.object.id}: delayed payment failed, nothing granted`);
        break;
      case 'charge.refunded': {
        const charge = event.data.object;
        // Only a full refund revokes; a partial refund keeps access.
        if (charge.refunded !== true) break;
        const pi = idOf(charge.payment_intent);
        if (pi) await revokeForPaymentIntent(pi, 'refunded', { tx });
        else console.warn(`[stripe] refunded charge ${charge.id} has no payment intent`);
        break;
      }
      case 'charge.dispute.created': {
        const dispute = event.data.object;
        const pi = idOf(dispute.payment_intent);
        if (pi) await revokeForPaymentIntent(pi, 'disputed', { tx });
        else console.warn(`[stripe] dispute ${dispute.id} has no payment intent`);
        break;
      }
    }
    return 'processed';
  });
}
