'use server';

import { randomUUID } from 'node:crypto';
import type { Viewer } from '@/lib/access';
import { getViewerOrNull, canSeeAcademy } from '@/lib/visibility';
import { getBadge, isRevoked, issueBadge, linkedInAddUrl } from '@/lib/learn/badges';
import { getCourse } from '@/lib/learn/catalog';
import { hasAccess } from '@/lib/learn/enrollment';
import {
  ANSWER_EVERY_QUESTION,
  answersEveryQuestion,
  cryptoRand,
  drawExam,
  gradeAttempt,
  parseAnswers,
  toClientExam,
  type ClientQuestion,
  type ExamIncomplete,
  type ExamResult,
} from '@/lib/learn/exam';
import { findOwnedAttempt, findRecentOpenAttempt, insertAttempt, markSubmitted, type StoredAttempt } from '@/lib/learn/exam-store';
import { courseProgress } from '@/lib/learn/progress';
import { getQuestionBank } from '@/lib/learn/questions.server';
import type { Course, Question } from '@/lib/learn/types';

// Every export of this file is a public endpoint, so only the two actions live here; the helpers below
// are module-private. Every refusal throws the same generic error, so nothing reveals whether an
// attempt or course exists or why it was refused.
const UNAVAILABLE = 'This exam is not available.';

/** An unsubmitted attempt started this recently is handed back instead of drawing new questions. */
const REUSE_OPEN_ATTEMPT_MS = 30 * 60 * 1000;

function refuse(): never {
  throw new Error(UNAVAILABLE);
}

/** The signed-in viewer, if the academy is visible to them. Fails closed when the session can't be read. */
async function visibleViewer(): Promise<Viewer> {
  const viewer = await getViewerOrNull();
  if (!viewer || !canSeeAcademy(viewer)) refuse();
  return viewer;
}

/**
 * Everything else a viewer needs before touching a course's exam, re-checked by each action because
 * server actions are entry points of their own: the course exists (drafts only for admins), they have
 * access, and every lesson is complete.
 */
async function examContext(viewer: Viewer, courseSlug: unknown): Promise<{ course: Course; bank: Question[] }> {
  if (typeof courseSlug !== 'string') refuse();
  const course = getCourse(courseSlug);
  if (!course || (course.draft && !viewer.isAdmin)) refuse();
  if (!(await hasAccess(viewer, course.slug))) refuse();
  if (!(await courseProgress(viewer.id, course)).allDone) refuse();
  const bank = getQuestionBank(course.slug);
  if (bank.length === 0) refuse();
  return { course, bank };
}

/** The name frozen onto the badge: the account name, or the email's local part when the name is blank. */
function displayNameFor(viewer: Viewer): string {
  return viewer.name.trim() || viewer.email.split('@')[0].trim() || 'Geaux AI student';
}

/**
 * The result of a submitted attempt, from what is stored. Only reached for an attempt that this viewer
 * owns and that is submitted, so a stored pass is a verified pass: this is the only caller of issueBadge
 * (idempotent, so a repeat submit returns the same badge and a crash between grading and issuing heals).
 */
async function storedResult(attempt: StoredAttempt, viewer: Viewer, course: Course, bank: Question[]): Promise<ExamResult> {
  if (attempt.submittedAt === null || attempt.scorePct === null || attempt.passed === null) refuse();
  if (!attempt.passed) {
    const { reviewTopics } = gradeAttempt(bank, attempt.drawn, attempt.answers);
    return { scorePct: attempt.scorePct, passed: false, reviewTopics };
  }
  const badgeId = await issueBadge(viewer.id, course.slug, attempt.id, displayNameFor(viewer));
  const found = await getBadge(badgeId);
  const result: ExamResult = { scorePct: attempt.scorePct, passed: true, reviewTopics: [], badgeId };
  if (found && !isRevoked(found.badge)) result.linkedInUrl = linkedInAddUrl(found.badge, found.course);
  return result;
}

/**
 * Starts an attempt: draws new questions with shuffled options and stores the draw. There is no limit on
 * attempts and no wait between them once one is submitted. An unsubmitted attempt the viewer started in
 * the last 30 minutes is handed back instead (same id, same questions), so reloading the page cannot be
 * used to re-roll the questions. Returns only the attempt id and the questions as the browser may see
 * them (no answer key).
 */
export async function startAttempt(courseSlug: string): Promise<{ attemptId: string; questions: ClientQuestion[] }> {
  const viewer = await visibleViewer();
  const { course, bank } = await examContext(viewer, courseSlug);

  const open = await findRecentOpenAttempt(viewer.id, course.slug, new Date(Date.now() - REUSE_OPEN_ATTEMPT_MS));
  if (open) {
    const questions = toClientExam(bank, open.drawn);
    // Reused only while every drawn question still exists in the bank as drawn.
    if (questions.length === open.drawn.length && questions.length === course.examSize) return { attemptId: open.id, questions };
  }

  const drawn = drawExam(bank, course.examSize, cryptoRand);
  const attemptId = randomUUID();
  await insertAttempt({ id: attemptId, userId: viewer.id, courseSlug: course.slug, drawn });
  return { attemptId, questions: toClientExam(bank, drawn) };
}

/**
 * Grades and stores an attempt, once. `answers` maps question id to the displayed option index, and
 * must answer every drawn question: otherwise nothing is graded or stored and the generic
 * ANSWER_EVERY_QUESTION comes back. The attempt must belong to the viewer; a second submit (or one
 * racing the first) gets the stored first result back unchanged. A pass issues the course badge.
 * Never returns the correct answers.
 */
export async function submitAttempt(attemptId: string, answers: Record<string, number>): Promise<ExamResult | ExamIncomplete> {
  if (typeof attemptId !== 'string' || attemptId.length === 0 || attemptId.length > 36) refuse();
  const given = parseAnswers(answers);
  if (!given) refuse();

  const viewer = await visibleViewer();
  const attempt = await findOwnedAttempt(attemptId, viewer.id);
  if (!attempt) refuse();
  const { course, bank } = await examContext(viewer, attempt.courseSlug);

  if (attempt.submittedAt === null) {
    if (!answersEveryQuestion(attempt.drawn, given)) return { incomplete: true, message: ANSWER_EVERY_QUESTION };
    const drawnIds = new Set(attempt.drawn.map((d) => d.qid));
    const kept = Object.fromEntries(Object.entries(given).filter(([qid]) => drawnIds.has(qid)));
    const graded = gradeAttempt(bank, attempt.drawn, kept);
    const won = await markSubmitted(attempt.id, viewer.id, { answers: kept, scorePct: graded.scorePct, passed: graded.passed });
    if (won) return storedResult({ ...attempt, answers: kept, scorePct: graded.scorePct, passed: graded.passed, submittedAt: new Date() }, viewer, course, bank);
  }

  // Already submitted, possibly by a concurrent call a moment ago: the stored first result stands.
  const stored = await findOwnedAttempt(attempt.id, viewer.id);
  if (!stored) refuse();
  return storedResult(stored, viewer, course, bank);
}
