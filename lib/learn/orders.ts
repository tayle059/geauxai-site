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

/**
 * Creates a Checkout Session for one course and returns its URL. The idempotency key covers the
 * viewer, course, price and a 10-minute window, so a double click reuses the first session.
 */
export async function startCheckout(viewer: Viewer, course: Course): Promise<string> {
  const base = env.BETTER_AUTH_URL.replace(/\/+$/, '');
  const bucket = Math.floor(Date.now() / CHECKOUT_WINDOW_MS);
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
      metadata: { courseSlug: course.slug, userId: viewer.id },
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
 * What a completed session grants, trusting only Stripe's data: the user and course we put in the
 * session, a known course, and at least the course price actually paid in USD. Returns a reason
 * string when the session grants nothing.
 */
function readGrant(session: Stripe.Checkout.Session): Grant | string {
  if (session.mode !== 'payment' || session.payment_status !== 'paid') return 'not paid';
  const userId = session.client_reference_id;
  const courseSlug = session.metadata?.courseSlug;
  if (!userId || !courseSlug) return 'missing user or course';
  if (session.metadata?.userId !== userId) return 'user mismatch';
  const course = getCourse(courseSlug);
  if (!course) return `unknown course ${courseSlug}`;
  if (session.currency !== 'usd') return `unexpected currency ${session.currency}`;
  if (session.amount_total == null || session.amount_total < course.priceCents) return `amount ${session.amount_total} below price`;
  const paymentIntentId = idOf(session.payment_intent);
  if (!paymentIntentId) return 'no payment intent';
  return { userId, courseSlug, paymentIntentId, amountCents: session.amount_total, currency: session.currency };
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
 * Upserts the order for a completed Checkout Session (by session id, or the placeholder a refund or
 * dispute left for its payment intent) and activates the enrollment. A refunded or disputed order
 * never activates access: it is only filled in from the session. Returns 'ignored' when nothing
 * was granted.
 */
export async function fulfillCheckout(
  session: Stripe.Checkout.Session,
  { receiptUrl, tx }: { receiptUrl?: string | null; tx?: Tx } = {},
): Promise<'fulfilled' | 'ignored'> {
  const grant = readGrant(session);
  if (typeof grant === 'string') {
    if (session.payment_status === 'paid') console.warn(`[stripe] session ${session.id} grants nothing: ${grant}`);
    return 'ignored';
  }
  return run(tx, async (tx) => {
    const found = await tx
      .select()
      .from(orders)
      .where(or(eq(orders.stripeSessionId, session.id), eq(orders.stripePaymentIntentId, grant.paymentIntentId)))
      .for('update');
    const order: Order | undefined =
      found.find((o) => o.stripeSessionId === session.id) ?? found.find((o) => o.stripePaymentIntentId === grant.paymentIntentId);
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

    await tx.update(orders).set(details).where(eq(orders.id, order.id));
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
  if (event.type === 'checkout.session.completed') {
    const grant = readGrant(event.data.object);
    if (typeof grant !== 'string') receiptUrl = await fetchReceiptUrl(grant.paymentIntentId);
  }

  return db.transaction(async (tx) => {
    try {
      await tx.insert(stripeEvents).values({ id: event.id, processedAt: new Date() });
    } catch (error) {
      if (isDuplicateKey(error)) return 'duplicate'; // a concurrent delivery of the same event won
      throw error;
    }

    switch (event.type) {
      case 'checkout.session.completed':
        await fulfillCheckout(event.data.object, { receiptUrl, tx });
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
