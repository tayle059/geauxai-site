import 'server-only';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { getDb } from '@/lib/db/client';
import { badges, enrollments, orders } from '@/lib/db/schema';
import { getCourse } from '@/lib/learn/catalog';
import type { Course } from '@/lib/learn/types';

/** Courses the student holds an active enrollment in, oldest first. Courses that left the catalog are skipped. */
export async function listMyCourses(userId: string): Promise<Course[]> {
  const rows = await getDb()
    .select({ courseSlug: enrollments.courseSlug })
    .from(enrollments)
    .where(and(eq(enrollments.userId, userId), eq(enrollments.status, 'active')))
    .orderBy(asc(enrollments.createdAt));
  return rows.flatMap((row) => getCourse(row.courseSlug) ?? []);
}

export type MyBadge = { id: string; course: Course; issuedAt: Date; revoked: boolean };

/** The student's badges, newest first (revoked ones included and marked). */
export async function listMyBadges(userId: string): Promise<MyBadge[]> {
  const rows = await getDb().select().from(badges).where(eq(badges.userId, userId)).orderBy(desc(badges.issuedAt));
  return rows.flatMap((row) => {
    const course = getCourse(row.courseSlug);
    return course ? [{ id: row.id, course, issuedAt: row.issuedAt, revoked: row.revokedAt !== null }] : [];
  });
}

export type MyReceipt = {
  id: string;
  courseTitle: string;
  createdAt: Date;
  amountCents: number;
  currency: string;
  status: 'paid' | 'refunded' | 'disputed';
  receiptUrl: string | null;
};

/**
 * The student's payments, newest first: paid, plus refunded and disputed (shown as such). Comp and review
 * orders are not payments the student made, and placeholder orders (empty user) never match a real user.
 */
export async function listMyReceipts(userId: string): Promise<MyReceipt[]> {
  const rows = await getDb()
    .select()
    .from(orders)
    .where(and(eq(orders.userId, userId), inArray(orders.status, ['paid', 'refunded', 'disputed'])))
    .orderBy(desc(orders.createdAt));
  return rows.map((row) => ({
    id: row.id,
    courseTitle: getCourse(row.courseSlug)?.title ?? row.courseSlug,
    createdAt: row.createdAt,
    amountCents: row.amountCents,
    currency: row.currency,
    status: row.status as MyReceipt['status'],
    receiptUrl: row.receiptUrl,
  }));
}
