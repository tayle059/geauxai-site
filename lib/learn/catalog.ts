import { courses } from '@/content/courses';
import type { Course, LessonRef, Module } from './types';

export function getCourses({ includeDrafts }: { includeDrafts: boolean }): Course[] {
  return courses.filter((course) => includeDrafts || !course.draft);
}

export function getCourse(slug: string): Course | undefined {
  return courses.find((course) => course.slug === slug);
}

export function allLessons(course: Course): LessonRef[] {
  return course.modules.flatMap((module) => module.lessons);
}

export function getLesson(
  courseSlug: string,
  lessonSlug: string,
): { course: Course; module: Module; lesson: LessonRef; index: number; prev?: LessonRef; next?: LessonRef } | undefined {
  const course = getCourse(courseSlug);
  if (!course) return undefined;
  const lessons = allLessons(course);
  const index = lessons.findIndex((lesson) => lesson.slug === lessonSlug);
  if (index === -1) return undefined;
  const lesson = lessons[index];
  const module = course.modules.find((m) => m.lessons.includes(lesson))!;
  return { course, module, lesson, index, prev: lessons[index - 1], next: lessons[index + 1] };
}
