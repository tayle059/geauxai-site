import 'server-only';
import Stripe from 'stripe';
import { env } from '@/lib/env';

// Survive hot reloads in dev so each reload doesn't build a new client.
const globalForStripe = globalThis as unknown as { __academyStripe?: Stripe };

/**
 * The Stripe client, built from STRIPE_SECRET_KEY on first use and never at import time, so
 * `next build` needs no environment. No apiVersion is passed: the SDK's pinned default is used.
 */
export function getStripe(): Stripe {
  if (!globalForStripe.__academyStripe) {
    globalForStripe.__academyStripe = new Stripe(env.STRIPE_SECRET_KEY);
  }
  return globalForStripe.__academyStripe;
}

/** Lazy handle on the same client: `stripe.checkout.sessions.create(...)` reads the key on first use. */
export const stripe: Stripe = new Proxy({} as Stripe, {
  get(_target, prop) {
    const client = getStripe();
    const value = Reflect.get(client, prop, client);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});
