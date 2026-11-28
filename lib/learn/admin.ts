import 'server-only';
import { and, desc, eq, inArray, isNotNull, ne } from 'drizzle-orm';
import { getDb } from '@/lib/db/client';
import { badges, enrollments, examAttempts, orders, user } from '@/lib/db/schema';
import { getCourse, getCourses } from '@/lib/learn/catalog';

/** Lists in the admin view show this many of the most recent rows. */
export const ADMIN_LIST_LIMIT = 200;

export type PassRate = { attempted: number; passed: number; rate: number };

/**
 * Pass rate for one course. Counts people, not attempts: `attempted` is the distinct users with at
 * least one submitted attempt (an unsubmitted attempt has `passed: null` and is ignored), `passed` the
 * distinct users with any passing attempt. MariaDB hands booleans back as 0/1, so they are normalised.
 */
export function passRate(attempts: { userId: string; passed: boolean | null }[]): PassRate {
  const attempted = new Set<string>();
  const passed = new Set<string>();
  for (const attempt of attempts) {
    if (attempt.passed === null || attempt.passed === undefined) continue;
    attempted.add(attempt.userId);
    if (Boolean(attempt.passed)) passed.add(attempt.userId);
  }
  return { attempted: attempted.size, passed: passed.size, rate: attempted.size ? passed.size / attempted.size : 0 };
}

const titleOf = (slug: string): string => getCourse(slug)?.title ?? slug;

/** A list cut to its most recent `limit` rows; `truncated` says older rows exist. */
export type Limited<T> = { rows: T[]; truncated: boolean };

function limited<T>(rows: T[], limit: number): Limited<T> {
  return { rows: rows.slice(0, limit), truncated: rows.length > limit };
}

export type ReviewOrder = {
  id: string;
  userId: string;
  email: string | null;
  courseSlug: string;
  amountCents: number;
  currency: string;
  stripeSessionId: string | null;
  stripePaymentIntentId: string | null;
  createdAt: Date;
};

/**
 * Every order in 'review': Stripe took the money but nothing was granted. Never limited, because each
 * one needs a person. `userId` and `courseSlug` can be empty strings (nothing usable in the session).
 */
export async function listReviewOrders(): Promise<ReviewOrder[]> {
  return getDb()
    .select({
      id: orders.id,
      userId: orders.userId,
      email: user.email,
      courseSlug: orders.courseSlug,
      amountCents: orders.amountCents,
      currency: orders.currency,
      stripeSessionId: orders.stripeSessionId,
      stripePaymentIntentId: orders.stripePaymentIntentId,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .leftJoin(user, eq(orders.userId, user.id))
    .where(eq(orders.status, 'review'))
    .orderBy(desc(orders.createdAt));
}

export type AdminOrder = {
  id: string;
  email: string | null;
  courseSlug: string;
  kind: 'purchase' | 'comp';
  amountCents: number;
  currency: string;
  status: 'paid' | 'refunded' | 'disputed' | 'comp' | 'review';
  createdAt: Date;
};

/**
 * The most recent orders. Placeholder orders (a refund or dispute that arrived before checkout
 * completed, with an empty user and course) and 'review' orders (shown separately, in full) are left out.
 */
export async function listOrders(limit = ADMIN_LIST_LIMIT): Promise<Limited<AdminOrder>> {
  const rows = await getDb()
    .select({
      id: orders.id,
      email: user.email,
      courseSlug: orders.courseSlug,
      kind: orders.kind,
      amountCents: orders.amountCents,
      currency: orders.currency,
      status: orders.status,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .leftJoin(user, eq(orders.userId, user.id))
    .where(and(ne(orders.userId, ''), ne(orders.status, 'review')))
    .orderBy(desc(orders.createdAt))
    .limit(limit + 1);
  return limited(rows, limit);
}

export type AdminStudent = {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  joinedAt: Date;
  courses: { slug: string; title: string; status: 'active' | 'revoked' }[];
};

/** The most recently joined accounts, each with the courses they are (or were) enrolled in. */
export async function listStudents(limit = ADMIN_LIST_LIMIT): Promise<Limited<AdminStudent>> {
  const db = getDb();
  const found = await db
    .select({ id: user.id, email: user.email, name: user.name, emailVerified: user.emailVerified, joinedAt: user.createdAt })
    .from(user)
    .orderBy(desc(user.createdAt))
    .limit(limit + 1);
  const page = found.slice(0, limit);
  const rows = page.length
    ? await db
        .select({ userId: enrollments.userId, courseSlug: enrollments.courseSlug, status: enrollments.status })
        .from(enrollments)
        .where(
          inArray(
            enrollments.userId,
            page.map((row) => row.id),
          ),
        )
        .orderBy(enrollments.courseSlug)
    : [];
  return {
    rows: page.map((student) => ({
      ...student,
      emailVerified: Boolean(student.emailVerified),
      courses: rows
        .filter((row) => row.userId === student.id)
        .map((row) => ({ slug: row.courseSlug, title: titleOf(row.courseSlug), status: row.status })),
    })),
    truncated: found.length > limit,
  };
}

export type AdminBadge = {
  id: string;
  email: string | null;
  displayName: string;
  courseSlug: string;
  issuedAt: Date;
  revoked: boolean;
};

/** The most recently issued badges, so the owner can find an id to revoke. */
export async function listBadges(limit = ADMIN_LIST_LIMIT): Promise<Limited<AdminBadge>> {
  const rows = await getDb()
    .select({
      id: badges.id,
      email: user.email,
      displayName: badges.displayName,
      courseSlug: badges.courseSlug,
      issuedAt: badges.issuedAt,
      revokedAt: badges.revokedAt,
    })
    .from(badges)
    .leftJoin(user, eq(badges.userId, user.id))
    .orderBy(desc(badges.issuedAt))
    .limit(limit + 1);
  return limited(
    rows.map(({ revokedAt, ...badge }) => ({ ...badge, revoked: revokedAt !== null })),
    limit,
  );
}

export type CoursePassRate = PassRate & { courseSlug: string; title: string };

/** Pass rate for every catalog course (drafts included), from submitted exam attempts. */
export async function coursePassRates(): Promise<CoursePassRate[]> {
  // One row per distinct (user, course, result): small however many attempts exist.
  const rows = await getDb()
    .selectDistinct({ userId: examAttempts.userId, courseSlug: examAttempts.courseSlug, passed: examAttempts.passed })
    .from(examAttempts)
    .where(isNotNull(examAttempts.submittedAt));
  return getCourses({ includeDrafts: true }).map((course) => ({
    courseSlug: course.slug,
    title: course.title,
    ...passRate(rows.filter((row) => row.courseSlug === course.slug)),
  }));
}
