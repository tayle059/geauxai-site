import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Viewer } from '@/lib/access';
import * as schema from '@/lib/db/schema';
import type { DrawnQuestion } from '@/lib/db/schema';
import type { Question } from '@/lib/learn/types';
import { startTestDb } from '@/test/setup-db';
import { stubAcademyEnv } from '@/test/stub-env';

// Only the session lookup, the course registry and the question bank are replaced. Visibility,
// access, progress, grading, badges and the database are real.
let currentViewer: Viewer | null = null;
vi.mock('@/lib/access', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/access')>()),
  getViewer: vi.fn(async () => currentViewer),
}));

vi.mock('@/content/courses', () => {
  const lesson = (slug: string, title: string) => ({ slug, title, minutes: 5, file: `${slug}.mdx`, load: async () => ({ default: () => null }) });
  const base = { subtitle: '', summary: '', level: 'Beginner', hours: 1, priceCents: 4900, skills: [], examSize: 5 };
  const modules = [{ slug: 'm1', title: 'M1', recap: [], lessons: [lesson('a', 'Lesson A'), lesson('b', 'Lesson B')] }];
  return {
    courses: [
      { ...base, modules, slug: 'fixture', title: 'Fixture Course', draft: false },
      { ...base, modules, slug: 'drafty', title: 'Draft Course', draft: true },
    ],
  };
});

const BANK: Question[] = Array.from({ length: 15 }, (_, i) => ({
  id: `fx-${i + 1}`,
  topic: i % 2 === 0 ? 'Lesson A' : 'Lesson B',
  prompt: `Question ${i + 1}?`,
  options: ['first', 'second', 'third', 'fourth'].map((o) => `${o} ${i + 1}`),
  correct: (i * 3) % 4,
}));
vi.mock('@/lib/learn/questions.server', () => ({
  getQuestionBank: (slug: string) => (slug === 'fixture' || slug === 'drafty' ? BANK : []),
}));

const viewer = (id: string, overrides: Partial<Viewer> = {}): Viewer => ({
  id,
  email: `${id}@example.com`,
  name: `Student ${id}`,
  emailVerified: true,
  isAdmin: false,
  ...overrides,
});

let testDb: Awaited<ReturnType<typeof startTestDb>>;
let pool: mysql.Pool;
let actions: typeof import('./exam-actions');
const db = () => drizzle(pool, { schema, mode: 'default' });

beforeAll(async () => {
  testDb = await startTestDb();
  pool = mysql.createPool(testDb.url);
  stubAcademyEnv({ DATABASE_URL: testDb.url, LEARN_PUBLIC: 'true' });
  actions = await import('./exam-actions');
}, 180_000);

afterAll(async () => {
  vi.unstubAllEnvs();
  await pool?.end();
  await testDb?.stop();
}, 60_000);

beforeEach(() => {
  currentViewer = null;
  stubAcademyEnv({ DATABASE_URL: testDb.url, LEARN_PUBLIC: 'true' });
});

/** A fresh enrolled student; `done` lessons are already complete (default: all of them). */
async function student(done: string[] = ['a', 'b'], courseSlug = 'fixture'): Promise<Viewer> {
  const v = viewer(randomUUID());
  await db().insert(schema.enrollments).values({
    id: randomUUID(),
    userId: v.id,
    courseSlug,
    orderId: randomUUID(),
    status: 'active',
    createdAt: new Date(),
  });
  for (const lessonSlug of done) {
    await db().insert(schema.lessonProgress).values({ userId: v.id, courseSlug, lessonSlug, completedAt: new Date() });
  }
  return v;
}

const attemptRow = async (id: string) => (await db().select().from(schema.examAttempts).where(eq(schema.examAttempts.id, id)))[0];
const attemptsFor = (userId: string) => db().select().from(schema.examAttempts).where(eq(schema.examAttempts.userId, userId));
const badgesFor = (userId: string) => db().select().from(schema.badges).where(eq(schema.badges.userId, userId));

/** The stored draw, read the way MariaDB might return it (string) or MySQL does (parsed). */
async function drawnFor(attemptId: string): Promise<DrawnQuestion[]> {
  const raw = (await attemptRow(attemptId)).drawn as unknown;
  return (typeof raw === 'string' ? JSON.parse(raw) : raw) as DrawnQuestion[];
}

/** Answers (displayed indexes) with the first `right` questions correct and the rest wrong. */
async function answersFor(attemptId: string, right: number): Promise<Record<string, number>> {
  const drawn = await drawnFor(attemptId);
  return Object.fromEntries(
    drawn.map((d, i) => {
      const shown = d.order.indexOf(BANK.find((q) => q.id === d.qid)!.correct);
      return [d.qid, i < right ? shown : (shown + 1) % d.order.length];
    }),
  );
}

describe('startAttempt', () => {
  it('cannot start before all lessons are done', async () => {
    currentViewer = await student(['a']);
    await expect(actions.startAttempt('fixture')).rejects.toThrow();
    expect(await attemptsFor(currentViewer.id)).toHaveLength(0);

    await db().insert(schema.lessonProgress).values({ userId: currentViewer.id, courseSlug: 'fixture', lessonSlug: 'b', completedAt: new Date() });
    await expect(actions.startAttempt('fixture')).resolves.toBeTruthy();
  });

  it('returns only the attempt id and the client questions, never the answer key', async () => {
    currentViewer = await student();
    const started = await actions.startAttempt('fixture');
    expect(Object.keys(started).sort()).toEqual(['attemptId', 'questions']);
    expect(started.questions).toHaveLength(5);
    expect(new Set(started.questions.map((q) => q.qid)).size).toBe(5);
    expect(JSON.stringify(started)).not.toContain('"correct"');

    const row = await attemptRow(started.attemptId);
    expect(row.userId).toBe(currentViewer.id);
    expect(row.courseSlug).toBe('fixture');
    expect(row.submittedAt).toBeNull();
    const drawn = await drawnFor(started.attemptId);
    expect(drawn.map((d) => d.qid)).toEqual(started.questions.map((q) => q.qid));
    drawn.forEach((d, i) => {
      const q = BANK.find((b) => b.id === d.qid)!;
      expect(started.questions[i].options).toEqual(d.order.map((original) => q.options[original]));
    });
  });

  it('is refused when hidden, signed out, not enrolled, or for a draft unless admin', async () => {
    const enrolled = await student();

    currentViewer = null;
    await expect(actions.startAttempt('fixture')).rejects.toThrow();

    currentViewer = viewer(randomUUID()); // signed in, never bought the course
    await expect(actions.startAttempt('fixture')).rejects.toThrow();

    currentViewer = enrolled;
    stubAcademyEnv({ DATABASE_URL: testDb.url, LEARN_PUBLIC: 'false' });
    await expect(actions.startAttempt('fixture')).rejects.toThrow();
    stubAcademyEnv({ DATABASE_URL: testDb.url, LEARN_PUBLIC: 'true' });

    await expect(actions.startAttempt('no-such-course')).rejects.toThrow();
    await expect(actions.startAttempt(42 as unknown as string)).rejects.toThrow();

    const draftStudent = await student(['a', 'b'], 'drafty');
    currentViewer = draftStudent;
    await expect(actions.startAttempt('drafty')).rejects.toThrow();
    expect(await attemptsFor(enrolled.id)).toHaveLength(0);
    expect(await attemptsFor(draftStudent.id)).toHaveLength(0);

    // An admin may take a draft course's exam (admins have access to every course).
    const admin = viewer(randomUUID(), { email: 'owner@geauxai.tech', isAdmin: true });
    await db().insert(schema.lessonProgress).values(['a', 'b'].map((lessonSlug) => ({ userId: admin.id, courseSlug: 'drafty', lessonSlug, completedAt: new Date() })));
    currentViewer = admin;
    await expect(actions.startAttempt('drafty')).resolves.toBeTruthy();
  });
});

describe('submitAttempt', () => {
  it('a failed attempt returns the score and topics to review, never the answers', async () => {
    currentViewer = await student();
    const { attemptId } = await actions.startAttempt('fixture');
    const result = await actions.submitAttempt(attemptId, await answersFor(attemptId, 3));
    expect(result).toEqual({ scorePct: 60, passed: false, reviewTopics: expect.any(Array) });
    expect(result.reviewTopics.length).toBeGreaterThan(0);
    for (const topic of result.reviewTopics) expect(['Lesson A', 'Lesson B']).toContain(topic);
    expect(JSON.stringify(result)).not.toContain('"correct"');

    const row = await attemptRow(attemptId);
    expect(row.scorePct).toBe(60);
    expect(row.passed).toBe(false);
    expect(row.submittedAt).toBeInstanceOf(Date);
    expect(await badgesFor(currentViewer.id)).toHaveLength(0);
  });

  it('submitting twice returns the first result and changes nothing', async () => {
    currentViewer = await student();
    const { attemptId } = await actions.startAttempt('fixture');
    const first = await actions.submitAttempt(attemptId, await answersFor(attemptId, 2));
    const before = await attemptRow(attemptId);

    const second = await actions.submitAttempt(attemptId, await answersFor(attemptId, 5));
    expect(second).toEqual(first);
    expect(await attemptRow(attemptId)).toEqual(before);
    expect(await badgesFor(currentViewer.id)).toHaveLength(0);
  });

  it('two concurrent submits grade once and issue at most one badge', async () => {
    currentViewer = await student();
    const { attemptId } = await actions.startAttempt('fixture');
    const pass = await answersFor(attemptId, 5);
    const fail = await answersFor(attemptId, 0);
    const [a, b] = await Promise.all([actions.submitAttempt(attemptId, pass), actions.submitAttempt(attemptId, fail)]);
    expect(a).toEqual(b);
    const row = await attemptRow(attemptId);
    expect(row.passed).toBe(a.passed);
    expect(row.scorePct).toBe(a.scorePct);
    expect(await badgesFor(currentViewer.id)).toHaveLength(a.passed ? 1 : 0);
  });

  it("submitting another user's attempt is rejected", async () => {
    const owner = await student();
    currentViewer = owner;
    const { attemptId } = await actions.startAttempt('fixture');
    const answers = await answersFor(attemptId, 5);

    currentViewer = await student();
    const otherError = await actions.submitAttempt(attemptId, answers).catch((e: Error) => e);
    const unknownError = await actions.submitAttempt(randomUUID(), answers).catch((e: Error) => e);
    expect(otherError).toBeInstanceOf(Error);
    // Same generic error as an unknown attempt: nothing reveals that the attempt exists.
    expect((otherError as Error).message).toBe((unknownError as Error).message);

    const row = await attemptRow(attemptId);
    expect(row.submittedAt).toBeNull();
    expect(row.answers).toBeNull();
    expect(await badgesFor(currentViewer.id)).toHaveLength(0);
    expect(await badgesFor(owner.id)).toHaveLength(0);
  });

  it('pass issues exactly one badge', async () => {
    currentViewer = await student();
    const first = await actions.startAttempt('fixture');
    const passed = await actions.submitAttempt(first.attemptId, await answersFor(first.attemptId, 4));
    expect(passed).toMatchObject({ scorePct: 80, passed: true, badgeId: expect.stringMatching(/^[0-9A-Za-z]{22}$/) });
    expect(passed.linkedInUrl).toMatch(/^https:\/\/www\.linkedin\.com\/profile\/add\?/);
    expect(passed.linkedInUrl).toContain(passed.badgeId);

    // Repeating the submit and passing a second attempt both lead back to the same badge.
    expect(await actions.submitAttempt(first.attemptId, {})).toEqual(passed);
    const second = await actions.startAttempt('fixture');
    const again = await actions.submitAttempt(second.attemptId, await answersFor(second.attemptId, 5));
    expect(again.badgeId).toBe(passed.badgeId);

    const rows = await badgesFor(currentViewer.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: passed.badgeId, courseSlug: 'fixture', attemptId: first.attemptId, displayName: currentViewer.name });
  });

  it('retake can start immediately after a fail', async () => {
    currentViewer = await student();
    const first = await actions.startAttempt('fixture');
    const failed = await actions.submitAttempt(first.attemptId, await answersFor(first.attemptId, 0));
    expect(failed.passed).toBe(false);

    const retake = await actions.startAttempt('fixture');
    expect(retake.attemptId).not.toBe(first.attemptId);
    expect(retake.questions).toHaveLength(5);
    const result = await actions.submitAttempt(retake.attemptId, await answersFor(retake.attemptId, 5));
    expect(result).toMatchObject({ scorePct: 100, passed: true });
    expect(await attemptsFor(currentViewer.id)).toHaveLength(2);
  });

  it('a blank account name falls back to the email local part on the badge', async () => {
    const v = await student();
    currentViewer = { ...v, name: '   ', email: 'jamie.r@example.com' };
    const { attemptId } = await actions.startAttempt('fixture');
    await actions.submitAttempt(attemptId, await answersFor(attemptId, 5));
    const [badge] = await badgesFor(v.id);
    expect(badge.displayName).toBe('jamie.r');
  });

  it('rejects a malformed answers payload or attempt id and stores nothing', async () => {
    currentViewer = await student();
    const { attemptId } = await actions.startAttempt('fixture');
    for (const bad of ['x', null, [0, 1], { q: 'one' }, { q: 1.5 }]) {
      await expect(actions.submitAttempt(attemptId, bad as unknown as Record<string, number>)).rejects.toThrow();
    }
    await expect(actions.submitAttempt(7 as unknown as string, {})).rejects.toThrow();
    expect((await attemptRow(attemptId)).submittedAt).toBeNull();
  });

  it('ignores unknown qids and stores only answers to drawn questions', async () => {
    currentViewer = await student();
    const { attemptId } = await actions.startAttempt('fixture');
    const answers = { ...(await answersFor(attemptId, 5)), 'not-drawn': 2, 'fx-999': 0 };
    const result = await actions.submitAttempt(attemptId, answers);
    expect(result.passed).toBe(true);
    const stored = (await attemptRow(attemptId)).answers as unknown;
    const parsed = (typeof stored === 'string' ? JSON.parse(stored) : stored) as Record<string, number>;
    expect(Object.keys(parsed).sort()).toEqual((await drawnFor(attemptId)).map((d) => d.qid).sort());
  });

  it('re-checks visibility and access on submit', async () => {
    const v = await student();
    currentViewer = v;
    const { attemptId } = await actions.startAttempt('fixture');
    const answers = await answersFor(attemptId, 5);

    currentViewer = null;
    await expect(actions.submitAttempt(attemptId, answers)).rejects.toThrow();

    currentViewer = v;
    stubAcademyEnv({ DATABASE_URL: testDb.url, LEARN_PUBLIC: 'false' });
    await expect(actions.submitAttempt(attemptId, answers)).rejects.toThrow();
    stubAcademyEnv({ DATABASE_URL: testDb.url, LEARN_PUBLIC: 'true' });

    await db()
      .update(schema.enrollments)
      .set({ status: 'revoked' })
      .where(and(eq(schema.enrollments.userId, v.id), eq(schema.enrollments.courseSlug, 'fixture')));
    await expect(actions.submitAttempt(attemptId, answers)).rejects.toThrow();

    expect((await attemptRow(attemptId)).submittedAt).toBeNull();
    expect(await badgesFor(v.id)).toHaveLength(0);
  });
});
