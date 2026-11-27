import { randomUUID } from 'node:crypto';
import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Viewer } from '@/lib/access';
import * as schema from '@/lib/db/schema';
import type { Course } from '@/lib/learn/types';
import { startTestDb } from '@/test/setup-db';
import { stubAcademyEnv } from '@/test/stub-env';

// The session lookup is the only thing replaced: visibility, access and the database are real.
let currentViewer: Viewer | null = null;
vi.mock('@/lib/access', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/access')>()),
  getViewer: vi.fn(async () => currentViewer),
}));

const lesson = (slug: string) => ({
  slug,
  title: slug,
  minutes: 5,
  file: `${slug}.mdx`,
  load: async () => ({ default: () => null }),
});
const course: Course = {
  slug: 'fixture',
  title: 'Fixture',
  subtitle: '',
  summary: '',
  level: 'Beginner',
  hours: 1,
  priceCents: 4900,
  skills: [],
  draft: false,
  examSize: 5,
  modules: [
    { slug: 'm1', title: 'M1', recap: [], lessons: [lesson('a'), lesson('b')] },
    { slug: 'm2', title: 'M2', recap: [], lessons: [lesson('c'), lesson('d')] },
  ],
};

const viewer = (id: string, isAdmin = false): Viewer => ({
  id,
  email: `${id}@example.com`,
  name: id,
  emailVerified: true,
  isAdmin,
});

let testDb: Awaited<ReturnType<typeof startTestDb>>;
let pool: mysql.Pool;
let progress: typeof import('./progress');
const db = () => drizzle(pool, { schema, mode: 'default' });

beforeAll(async () => {
  testDb = await startTestDb();
  pool = mysql.createPool(testDb.url);
  stubAcademyEnv({ DATABASE_URL: testDb.url });
  progress = await import('./progress');
}, 180_000);

afterAll(async () => {
  vi.unstubAllEnvs();
  await pool?.end();
  await testDb?.stop();
}, 60_000);

beforeEach(() => {
  currentViewer = null;
  stubAcademyEnv({ DATABASE_URL: testDb.url });
});

describe('courseProgress', () => {
  it('marking a lesson twice counts once', async () => {
    await progress.recordLessonComplete('u-twice', 'fixture', 'a');
    await progress.recordLessonComplete('u-twice', 'fixture', 'a');
    const result = await progress.courseProgress('u-twice', course);
    expect(result.done).toBe(1);
    expect(result.total).toBe(4);
  });

  it('pct is 50 after 2 of 4', async () => {
    await progress.recordLessonComplete('u-half', 'fixture', 'a');
    await progress.recordLessonComplete('u-half', 'fixture', 'c');
    const result = await progress.courseProgress('u-half', course);
    expect(result).toMatchObject({ done: 2, total: 4, pct: 50, allDone: false });
    expect(result.modules).toEqual([
      { slug: 'm1', done: 1, total: 2 },
      { slug: 'm2', done: 1, total: 2 },
    ]);
  });

  it('allDone true only when every lesson is complete', async () => {
    for (const slug of ['a', 'b', 'c']) await progress.recordLessonComplete('u-all', 'fixture', slug);
    expect((await progress.courseProgress('u-all', course)).allDone).toBe(false);
    await progress.recordLessonComplete('u-all', 'fixture', 'd');
    const result = await progress.courseProgress('u-all', course);
    expect(result).toMatchObject({ done: 4, pct: 100, allDone: true, nextLesson: undefined });
  });

  it('nextLesson is the first incomplete lesson in course order', async () => {
    expect((await progress.courseProgress('u-next', course)).nextLesson?.slug).toBe('a');
    await progress.recordLessonComplete('u-next', 'fixture', 'a');
    await progress.recordLessonComplete('u-next', 'fixture', 'c');
    expect((await progress.courseProgress('u-next', course)).nextLesson?.slug).toBe('b');
  });

  it('ignores other courses and lessons no longer in the course', async () => {
    await progress.recordLessonComplete('u-scope', 'other-course', 'a');
    await progress.recordLessonComplete('u-scope', 'fixture', 'retired-lesson');
    expect((await progress.courseProgress('u-scope', course)).done).toBe(0);
  });
});

describe('markLessonComplete', () => {
  const SAMPLE = 'ai-basics-sample'; // draft course in the registry: admins only
  const rows = async (userId: string) =>
    (await db().select().from(schema.lessonProgress)).filter((row) => row.userId === userId);

  it('records a lesson for an admin, idempotently', async () => {
    currentViewer = viewer('admin-1', true);
    expect(await progress.markLessonComplete(SAMPLE, 'what-ai-does')).toBe(true);
    expect(await progress.markLessonComplete(SAMPLE, 'what-ai-does')).toBe(true);
    expect(await rows('admin-1')).toHaveLength(1);
  });

  it('refuses when signed out, without writing', async () => {
    currentViewer = null;
    stubAcademyEnv({ DATABASE_URL: testDb.url, LEARN_PUBLIC: 'true' });
    expect(await progress.markLessonComplete(SAMPLE, 'what-ai-does')).toBe(false);
  });

  it('refuses a signed-in viewer without access, even once the academy is public', async () => {
    stubAcademyEnv({ DATABASE_URL: testDb.url, LEARN_PUBLIC: 'true' });
    currentViewer = viewer('no-access');
    expect(await progress.markLessonComplete(SAMPLE, 'what-ai-does')).toBe(false);
    expect(await rows('no-access')).toHaveLength(0);
  });

  it('refuses a non-admin while the academy is hidden, even with an enrollment', async () => {
    await db()
      .insert(schema.enrollments)
      .values({ id: randomUUID(), userId: 'hidden-student', courseSlug: SAMPLE, orderId: randomUUID(), status: 'active', createdAt: new Date() });
    currentViewer = viewer('hidden-student');
    expect(await progress.markLessonComplete(SAMPLE, 'what-ai-does')).toBe(false);
    expect(await rows('hidden-student')).toHaveLength(0);
  });

  it('refuses a draft course to an enrolled non-admin once the academy is public', async () => {
    stubAcademyEnv({ DATABASE_URL: testDb.url, LEARN_PUBLIC: 'true' });
    await db()
      .insert(schema.enrollments)
      .values({ id: randomUUID(), userId: 'draft-student', courseSlug: SAMPLE, orderId: randomUUID(), status: 'active', createdAt: new Date() });
    currentViewer = viewer('draft-student');
    expect(await progress.markLessonComplete(SAMPLE, 'what-ai-does')).toBe(false);
    expect(await rows('draft-student')).toHaveLength(0);
  });

  it('refuses an unknown course or lesson', async () => {
    currentViewer = viewer('admin-2', true);
    expect(await progress.markLessonComplete('nope', 'what-ai-does')).toBe(false);
    expect(await progress.markLessonComplete(SAMPLE, 'nope')).toBe(false);
    expect(await rows('admin-2')).toHaveLength(0);
  });
});
