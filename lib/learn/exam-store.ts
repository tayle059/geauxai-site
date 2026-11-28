import 'server-only';
import { and, desc, eq, gte, isNull } from 'drizzle-orm';
import { getDb } from '@/lib/db/client';
import { examAttempts, type DrawnQuestion } from '@/lib/db/schema';
import { parseDrawn, parseStoredAnswers } from './exam';

/** An exam attempt with its JSON columns already read through the R7 helper. */
export type StoredAttempt = {
  id: string;
  userId: string;
  courseSlug: string;
  drawn: DrawnQuestion[];
  answers: Record<string, number>;
  scorePct: number | null;
  passed: boolean | null;
  startedAt: Date;
  submittedAt: Date | null;
};

export async function insertAttempt(row: { id: string; userId: string; courseSlug: string; drawn: DrawnQuestion[] }): Promise<void> {
  await getDb().insert(examAttempts).values({ ...row, startedAt: new Date() });
}

/** Reads a stored row into a StoredAttempt, parsing the JSON columns through the R7 helpers. */
function toStored(row: typeof examAttempts.$inferSelect): StoredAttempt {
  return {
    id: row.id,
    userId: row.userId,
    courseSlug: row.courseSlug,
    drawn: parseDrawn(row.drawn),
    answers: parseStoredAnswers(row.answers),
    scorePct: row.scorePct,
    passed: row.passed === null ? null : Boolean(row.passed),
    startedAt: row.startedAt,
    submittedAt: row.submittedAt,
  };
}

/** The user's most recent unsubmitted attempt at a course that started at or after `since`, if any. */
export async function findRecentOpenAttempt(userId: string, courseSlug: string, since: Date): Promise<StoredAttempt | null> {
  const [row] = await getDb()
    .select()
    .from(examAttempts)
    .where(
      and(
        eq(examAttempts.userId, userId),
        eq(examAttempts.courseSlug, courseSlug),
        isNull(examAttempts.submittedAt),
        gte(examAttempts.startedAt, since),
      ),
    )
    .orderBy(desc(examAttempts.startedAt))
    .limit(1);
  return row ? toStored(row) : null;
}

/** The attempt when it exists and belongs to `userId`; otherwise null (the two cases look the same). */
export async function findOwnedAttempt(attemptId: string, userId: string): Promise<StoredAttempt | null> {
  const [row] = await getDb()
    .select()
    .from(examAttempts)
    .where(and(eq(examAttempts.id, attemptId), eq(examAttempts.userId, userId)))
    .limit(1);
  return row ? toStored(row) : null;
}

/**
 * Stores the graded result, only if the attempt is still unsubmitted. Returns true when this call
 * did the submit; false when another submit got there first (the stored result then stands).
 */
export async function markSubmitted(
  attemptId: string,
  userId: string,
  result: { answers: Record<string, number>; scorePct: number; passed: boolean },
): Promise<boolean> {
  const [header] = await getDb()
    .update(examAttempts)
    .set({ answers: { ...result.answers }, scorePct: result.scorePct, passed: result.passed, submittedAt: new Date() })
    .where(and(eq(examAttempts.id, attemptId), eq(examAttempts.userId, userId), isNull(examAttempts.submittedAt)));
  return header.affectedRows === 1;
}

/** Removes one attempt (used by the opt-in MariaDB smoke check to clean up after itself). */
export async function deleteAttempt(attemptId: string): Promise<void> {
  await getDb().delete(examAttempts).where(eq(examAttempts.id, attemptId));
}
