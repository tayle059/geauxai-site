'use server';

import { eq, sql } from 'drizzle-orm';
import { getDb } from '@/lib/db/client';
import { user } from '@/lib/db/schema';
import { canSeeAcademy, getViewerOrNull } from '@/lib/visibility';
import { BADGE_ID_PATTERN, getBadge, isRevoked, revokeBadge } from '@/lib/learn/badges';
import { getCourse } from '@/lib/learn/catalog';
import { grantComp } from '@/lib/learn/orders';

/** What the admin forms show: a plain success note or a plain error. */
export type AdminActionResult = { ok: true; message: string } | { ok: false; error: string };

const NOT_ALLOWED: AdminActionResult = { ok: false, error: 'Not allowed.' };
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REASON_MAX = 200;

const fail = (error: string): AdminActionResult => ({ ok: false, error });

/**
 * Server actions are entry points of their own, so each one re-checks the caller itself and fails
 * closed: the academy must be visible to them and they must be an admin (verified email in ADMIN_EMAILS).
 */
async function requireAdmin(): Promise<boolean> {
  const viewer = await getViewerOrNull(); // a session that cannot be read counts as signed out
  return viewer !== null && canSeeAcademy(viewer) && viewer.isAdmin === true;
}

/** Gives the account with this email free lifetime access to a course. */
export async function compCourse(email: string, courseSlug: string): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return NOT_ALLOWED;

  const wanted = typeof email === 'string' ? email.trim() : '';
  if (wanted.length > 255 || !EMAIL_PATTERN.test(wanted)) return fail('Enter a valid email address.');
  const course = typeof courseSlug === 'string' ? getCourse(courseSlug) : undefined;
  if (!course) return fail('Choose a course from the list.');

  const [account] = await getDb()
    .select({ id: user.id, email: user.email, name: user.name })
    .from(user)
    .where(eq(sql`lower(${user.email})`, wanted.toLowerCase()))
    .limit(1);
  if (!account) return fail('No account with that email.');

  await grantComp(account.id, course.slug);
  return { ok: true, message: `Gave ${account.name} (${account.email}) free access to ${course.title}.` };
}

/** What the revoke form shows before the admin confirms: whose badge, for which course. */
export type BadgeLookupResult = { ok: true; badgeId: string; displayName: string; courseTitle: string } | { ok: false; error: string };

/**
 * First step of revoking: finds an active badge by id so the admin can confirm they have the right
 * one. Changes nothing. The revoke action below still validates everything again.
 */
export async function lookupBadgeForRevoke(badgeId: string): Promise<BadgeLookupResult> {
  const refuse = (error: string): BadgeLookupResult => ({ ok: false, error });
  if (!(await requireAdmin())) return refuse('Not allowed.');

  const id = typeof badgeId === 'string' ? badgeId.trim() : '';
  if (!BADGE_ID_PATTERN.test(id)) return refuse('A badge id is 22 letters and numbers.');
  const found = await getBadge(id);
  if (!found) return refuse('No badge with that id.');
  if (isRevoked(found.badge)) return refuse('That badge is already revoked.');
  return { ok: true, badgeId: found.badge.id, displayName: found.badge.displayName, courseTitle: found.course.title };
}

/** Revokes a badge by id. The reason is kept for admins and never shown publicly. */
export async function revokeBadgeAction(badgeId: string, reason: string): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return NOT_ALLOWED;

  const id = typeof badgeId === 'string' ? badgeId.trim() : '';
  if (!BADGE_ID_PATTERN.test(id)) return fail('A badge id is 22 letters and numbers.');
  const why = typeof reason === 'string' ? reason.trim() : '';
  if (why.length < 1 || why.length > REASON_MAX) return fail(`Give a reason (1 to ${REASON_MAX} characters).`);

  const revoked = await revokeBadge(id, why);
  return revoked
    ? { ok: true, message: 'Badge revoked.' }
    : fail('No active badge with that id. It may not exist or may already be revoked.');
}
