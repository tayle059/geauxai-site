import 'server-only';
import { headers } from 'next/headers';
import { env } from '@/lib/env';

/** The signed-in person, as the academy sees them. */
export type Viewer = {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  isAdmin: boolean;
};

/** True only when LEARN_PUBLIC is exactly "true". Anything else keeps the academy hidden. */
export function isLearnPublic(): boolean {
  return env.LEARN_PUBLIC === 'true';
}

/**
 * True only when LEARN_LAUNCHED is exactly "true". Set at launch and never unset, so badge pages
 * stay public (and verifiable) even if LEARN_PUBLIC is switched off again later.
 */
export function isLearnLaunched(): boolean {
  return env.LEARN_LAUNCHED === 'true';
}

/** Case-insensitive match against the comma-separated ADMIN_EMAILS list. */
export function isAdminEmail(email: string): boolean {
  const wanted = email.trim().toLowerCase();
  if (!wanted) return false;
  return env.ADMIN_EMAILS.split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)
    .includes(wanted);
}

/**
 * The current viewer from the request's session cookie, or null when signed out. An admin is
 * someone whose email is verified and listed in ADMIN_EMAILS (there is no role column).
 */
export async function getViewer(): Promise<Viewer | null> {
  // Loaded on demand: lib/auth imports this module for the pure helpers above, and the
  // dynamic import keeps that dependency one-way.
  const { auth } = await import('@/lib/auth');
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const { id, email, name, emailVerified } = session.user;
  return { id, email, name, emailVerified, isAdmin: emailVerified && isAdminEmail(email) };
}
