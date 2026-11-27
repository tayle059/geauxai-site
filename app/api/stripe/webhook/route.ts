import type Stripe from 'stripe';
import { env } from '@/lib/env';
import { handleStripeEvent } from '@/lib/learn/orders';
import { stripe } from '@/lib/stripe';

// Stripe is not a viewer, so this endpoint is not behind the academy gate: without a valid
// signature it writes and reveals nothing. Signature checks need Node crypto and the raw body.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Stripe webhook: verifies the signature first, then applies the event exactly once. */
export async function POST(request: Request): Promise<Response> {
  const payload = await request.text();
  const signature = request.headers.get('stripe-signature');

  let event: Stripe.Event;
  try {
    if (!signature) throw new Error('missing signature');
    event = stripe.webhooks.constructEvent(payload, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return new Response('Invalid signature', { status: 400 });
  }

  try {
    await handleStripeEvent(event);
    return Response.json({ received: true });
  } catch (error) {
    // Nothing was recorded (one transaction), so Stripe's retry will apply the event. Logs the
    // underlying cause, not Drizzle's wrapper message, which repeats the query and its parameters.
    const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
    console.error(`[stripe webhook] ${event.type} ${event.id} failed:`, cause instanceof Error ? cause.message : 'unknown error');
    return new Response('Webhook handler failed', { status: 500 });
  }
}
