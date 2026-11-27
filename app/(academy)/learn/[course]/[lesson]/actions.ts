'use server';

import { notFound, redirect } from 'next/navigation';
import { getLesson } from '@/lib/learn/catalog';
import { markLessonComplete } from '@/lib/learn/progress';

/**
 * "Mark complete & continue". A server action is its own entry point, so the visibility and access
 * checks live in markLessonComplete (it fails closed); a refusal looks like the site's normal 404.
 */
export async function completeLessonAction(courseSlug: string, lessonSlug: string): Promise<void> {
  if (typeof courseSlug !== 'string' || typeof lessonSlug !== 'string') notFound();
  if (!(await markLessonComplete(courseSlug, lessonSlug))) notFound();
  const found = getLesson(courseSlug, lessonSlug);
  redirect(found?.next ? `/learn/${courseSlug}/${found.next.slug}` : `/learn/${courseSlug}`);
}
