import 'server-only';
import { and, eq, isNull } from 'drizzle-orm';
import { getDb } from '@/lib/db/client';
import { badges } from '@/lib/db/schema';
import { getCourse } from '@/lib/learn/catalog';
import type { Course } from '@/lib/learn/types';
import { ACADEMY, PARENT } from '@/lib/academy';

export type Badge = typeof badges.$inferSelect;

/** The public home of every badge; the verification page and LinkedIn both point here. */
export const BADGE_SITE_URL = ACADEMY.url;

/** The issuer shown on every badge and on LinkedIn. */
export const BADGE_ISSUER = PARENT.name;

/** Badges are dated in the practice's home time zone, not UTC. */
export const BADGE_TIME_ZONE = 'America/Chicago';

const ID_LENGTH = 22;
const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
/** Largest multiple of 62 that fits in a byte; bytes at or above it are discarded so every character is equally likely. */
const UNBIASED_LIMIT = 248;

/** A badge id is exactly 22 base62 characters. Checked before any query. */
export const BADGE_ID_PATTERN = /^[0-9A-Za-z]{22}$/;

export const isBadgeId = (value: unknown): value is string => typeof value === 'string' && BADGE_ID_PATTERN.test(value);

/**
 * A fresh unguessable id: 22 base62 characters (about 131 bits) from crypto.getRandomValues, using
 * rejection sampling rather than a modulo so no character is favoured.
 */
export function newBadgeId(): string {
  let id = '';
  while (id.length < ID_LENGTH) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    for (const byte of bytes) {
      if (byte >= UNBIASED_LIMIT) continue;
      id += ALPHABET[byte % ALPHABET.length];
      if (id.length === ID_LENGTH) break;
    }
  }
  return id;
}

/** True when a database error (possibly wrapped by Drizzle) is a duplicate-key violation. */
function isDuplicateKey(error: unknown): boolean {
  for (let e = error as { code?: unknown; errno?: unknown; cause?: unknown } | undefined; e; e = e.cause as typeof e) {
    if (e.code === 'ER_DUP_ENTRY' || e.errno === 1062) return true;
  }
  return false;
}

/** The id of the badge this student holds for the course (revoked or not), if any. */
export const findBadgeId = async (userId: string, courseSlug: string): Promise<string | undefined> => {
  const [row] = await getDb()
    .select({ id: badges.id })
    .from(badges)
    .where(and(eq(badges.userId, userId), eq(badges.courseSlug, courseSlug)))
    .limit(1);
  return row?.id;
};

/**
 * Issues the badge for passing a course's final exam and returns its id. Idempotent per (user, course):
 * if the student already holds one (revoked or not) its id comes back and nothing is created. Race-safe
 * through the unique index on (user_id, course_slug): a concurrent insert loses with a duplicate-key
 * error and re-reads the winner's row. The display name is frozen here, so renaming the account later
 * never changes a published badge.
 */
export async function issueBadge(
  userId: string,
  courseSlug: string,
  attemptId: string,
  displayName: string,
): Promise<string> {
  const name = displayName.trim().slice(0, 255);
  if (!name) throw new Error('issueBadge needs a display name');

  const existing = await findBadgeId(userId, courseSlug);
  if (existing) return existing;

  // A second pass is only ever needed for a (practically impossible) primary-key collision.
  for (let attempt = 0; attempt < 5; attempt++) {
    const id = newBadgeId();
    try {
      await getDb().insert(badges).values({ id, userId, courseSlug, attemptId, displayName: name, issuedAt: new Date() });
      return id;
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
      const winner = await findBadgeId(userId, courseSlug);
      if (winner) return winner;
    }
  }
  throw new Error('issueBadge could not allocate a unique badge id');
}

/**
 * The badge and its course, or null for a malformed or unknown id. Also null when the badge's course has
 * since left the catalog, because there is then no title to show.
 */
export async function getBadge(id: string): Promise<{ badge: Badge; course: Course } | null> {
  if (!isBadgeId(id)) return null;
  const [badge] = await getDb().select().from(badges).where(eq(badges.id, id)).limit(1);
  if (!badge) return null;
  const course = getCourse(badge.courseSlug);
  return course ? { badge, course } : null;
}

export const isRevoked = (badge: Pick<Badge, 'revokedAt'>): boolean => badge.revokedAt !== null;

/**
 * Revokes a badge. The reason is stored for admins and never shown publicly. Returns true only when this
 * call revoked it; an already revoked or unknown badge is left untouched (the first date and reason stand).
 */
export async function revokeBadge(id: string, reason: string): Promise<boolean> {
  if (!isBadgeId(id)) return false;
  const [result] = await getDb()
    .update(badges)
    .set({ revokedAt: new Date(), revokedReason: reason.trim().slice(0, 500) })
    .where(and(eq(badges.id, id), isNull(badges.revokedAt)));
  return result.affectedRows > 0;
}

/** "November 27, 2026", in America/Chicago. */
export function formatBadgeDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: BADGE_TIME_ZONE,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
}

/** The year and month (1-12) of a date in America/Chicago. */
function chicagoYearMonth(date: Date): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: BADGE_TIME_ZONE, year: 'numeric', month: 'numeric' }).formatToParts(date);
  const pick = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: pick('year'), month: pick('month') };
}

/** The canonical public verification URL for a badge. */
export const badgeUrl = (id: string): string => `${BADGE_SITE_URL}/badges/${id}`;

/**
 * LinkedIn's "Add to profile" link, pre-filled with the course as the certification, Geaux AI as the issuer,
 * the issue month and year, and the verification page as the credential URL. Every value is URL-encoded (spaces
 * as %20, which LinkedIn reads reliably).
 */
export function linkedInAddUrl(badge: Pick<Badge, 'id' | 'issuedAt'>, course: Pick<Course, 'title'>): string {
  const { year, month } = chicagoYearMonth(badge.issuedAt);
  const query = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: course.title,
    organizationName: BADGE_ISSUER,
    issueYear: String(year),
    issueMonth: String(month),
    certUrl: badgeUrl(badge.id),
    certId: badge.id,
  });
  return `https://www.linkedin.com/profile/add?${query.toString().replace(/\+/g, '%20')}`;
}
