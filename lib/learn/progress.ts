import 'server-only';
import { and, eq } from 'drizzle-orm';
import { getViewerOrNull, canSeeAcademy } from '@/lib/visibility';
import { getDb } from '@/lib/db/client';
import { lessonProgress } from '@/lib/db/schema';
import { allLessons, getCourse } from '@/lib/learn/catalog';
import { hasAccess } from '@/lib/learn/enrollment';
import type { Course, LessonRef } from '@/lib/learn/types';

export type CourseProgress = {
  done: number;
  total: number;
  pct: number;
  nextLesson?: LessonRef;
  allDone: boolean;
  modules: { slug: string; done: number; total: number }[];
};

/** Slugs of the lessons this user has completed in a course. */
export async function completedLessonSlugs(userId: string, courseSlug: string): Promise<Set<string>> {
  const rows = await getDb()
    .select({ lessonSlug: lessonProgress.lessonSlug })
    .from(lessonProgress)
    .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.courseSlug, courseSlug)));
  return new Set(rows.map((row) => row.lessonSlug));
}

/**
 * Progress from a set of completed slugs. Only lessons that are in the course count, so a lesson
 * that was later removed from the course never inflates the totals.
 */
export function buildProgress(course: Course, completed: ReadonlySet<string>): CourseProgress {
  const lessons = allLessons(course);
  const total = lessons.length;
  const done = lessons.filter((lesson) => completed.has(lesson.slug)).length;
  return {
    done,
    total,
    pct: total === 0 ? 0 : Math.round((done / total) * 100),
    nextLesson: lessons.find((lesson) => !completed.has(lesson.slug)),
    allDone: total > 0 && done === total,
    modules: course.modules.map((module) => ({
      slug: module.slug,
      done: module.lessons.filter((lesson) => completed.has(lesson.slug)).length,
      total: module.lessons.length,
    })),
  };
}

export async function courseProgress(userId: string, course: Course): Promise<CourseProgress> {
  return buildProgress(course, await completedLessonSlugs(userId, course.slug));
}

/** Idempotent upsert: completing a lesson again keeps the original completion time. */
export async function recordLessonComplete(userId: string, courseSlug: string, lessonSlug: string): Promise<void> {
  await getDb()
    .insert(lessonProgress)
    .values({ userId, courseSlug, lessonSlug, completedAt: new Date() })
    .onDuplicateKeyUpdate({ set: { lessonSlug } }); // no-op assignment: the row exists, leave completedAt alone
}

/**
 * Marks a lesson complete for the current viewer. Server actions are entry points of their own, so
 * this re-checks everything itself and fails closed: the academy must be visible to the viewer, the
 * course and lesson must exist (drafts only for admins), and the viewer must have access.
 * Returns false, writing nothing, when any check fails.
 */
export async function markLessonComplete(courseSlug: string, lessonSlug: string): Promise<boolean> {
  const viewer = await getViewerOrNull();
  if (!viewer || !canSeeAcademy(viewer)) return false;
  const course = getCourse(courseSlug);
  if (!course || (course.draft && !viewer.isAdmin)) return false;
  if (!allLessons(course).some((lesson) => lesson.slug === lessonSlug)) return false;
  if (!(await hasAccess(viewer, courseSlug))) return false;
  await recordLessonComplete(viewer.id, courseSlug, lessonSlug);
  return true;
}
