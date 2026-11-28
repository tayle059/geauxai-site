import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { allLessons, getCourse, getCourses, getLesson, RESERVED_LESSON_SLUGS, reservedLessonSlugs } from '@/lib/learn/catalog';
import type { Course } from '@/lib/learn/types';
import { getQuestionBank } from '@/lib/learn/questions.server';
import { KIT_COMPONENTS } from '@/lib/learn/types';

const root = path.resolve(import.meta.dirname, '..', '..');
const courses = getCourses({ includeDrafts: true });

describe('course content', () => {
  it('has at least one course', () => {
    expect(courses.length).toBeGreaterThan(0);
  });

  it('slugs are unique and URL-safe', () => {
    const slugs: string[] = [];
    for (const course of courses) {
      slugs.push(course.slug);
      for (const module of course.modules) {
        slugs.push(`${course.slug}/${module.slug}`);
        for (const lesson of module.lessons) slugs.push(`${course.slug}/${module.slug}/${lesson.slug}`);
      }
    }
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const course of courses) {
      expect(course.slug).toMatch(/^[a-z0-9-]+$/);
      for (const module of course.modules) {
        expect(module.slug).toMatch(/^[a-z0-9-]+$/);
        for (const lesson of module.lessons) expect(lesson.slug).toMatch(/^[a-z0-9-]+$/);
      }
    }
  });

  it('no lesson uses a reserved slug (exam, buy), which would collide with the course routes', () => {
    expect(RESERVED_LESSON_SLUGS).toEqual(['exam', 'buy']);
    for (const course of courses) expect(reservedLessonSlugs(course), course.slug).toEqual([]);
  });

  it('the reserved-slug check catches exam and buy', () => {
    const lesson = (slug: string) => ({ slug, title: slug, minutes: 5, file: `${slug}.mdx`, load: async () => ({ default: () => null }) });
    const bad = {
      slug: 'fixture',
      modules: [
        { slug: 'm1', title: 'M1', recap: [], lessons: [lesson('intro'), lesson('exam')] },
        { slug: 'm2', title: 'M2', recap: [], lessons: [lesson('buy'), lesson('exam-prep'), lesson('buying-tips')] },
      ],
    } as unknown as Course;
    expect(reservedLessonSlugs(bad)).toEqual(['m1/exam', 'm2/buy']);
  });

  it('question bank has at least 3 × examSize questions with unique ids', () => {
    for (const course of courses) {
      const bank = getQuestionBank(course.slug);
      expect(bank.length).toBeGreaterThanOrEqual(3 * course.examSize);
      expect(new Set(bank.map((q) => q.id)).size).toBe(bank.length);
    }
  });

  it('every question has 3–5 options and a valid correct index', () => {
    for (const course of courses) {
      for (const q of getQuestionBank(course.slug)) {
        expect(q.options.length).toBeGreaterThanOrEqual(3);
        expect(q.options.length).toBeLessThanOrEqual(5);
        expect(Number.isInteger(q.correct)).toBe(true);
        expect(q.correct).toBeGreaterThanOrEqual(0);
        expect(q.correct).toBeLessThan(q.options.length);
      }
    }
  });

  it('every question topic matches a lesson title or module title in its course', () => {
    for (const course of courses) {
      const topics = new Set(allLessons(course).map((l) => l.title));
      for (const q of getQuestionBank(course.slug)) {
        expect(topics.has(q.topic), `${q.id}: topic "${q.topic}"`).toBe(true);
      }
    }
  });

  it('every lesson file contains at least two kit components', () => {
    for (const course of courses) {
      for (const lesson of allLessons(course)) {
        const source = readFileSync(path.join(root, lesson.file), 'utf8');
        const count = KIT_COMPONENTS.reduce((n, name) => n + (source.match(new RegExp(`<${name}\\b`, 'g'))?.length ?? 0), 0);
        expect(count, `${lesson.file} kit components`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('price is a positive whole number of cents', () => {
    for (const course of courses) {
      expect(Number.isInteger(course.priceCents)).toBe(true);
      expect(course.priceCents).toBeGreaterThan(0);
    }
  });

  it('every module has a three-bullet recap and at least one lesson', () => {
    for (const course of courses) {
      for (const module of course.modules) {
        expect(module.recap).toHaveLength(3);
        expect(module.lessons.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('catalog', () => {
  it('hides drafts unless asked', () => {
    expect(getCourses({ includeDrafts: false }).some((c) => c.draft)).toBe(false);
    expect(getCourses({ includeDrafts: true }).some((c) => c.slug === 'ai-basics-sample')).toBe(true);
  });

  it('getLesson links previous and next across module boundaries', () => {
    const course = getCourse('ai-basics-sample')!;
    const lessons = allLessons(course);
    const first = getLesson(course.slug, lessons[0].slug)!;
    expect(first.index).toBe(0);
    expect(first.prev).toBeUndefined();
    expect(first.next?.slug).toBe(lessons[1].slug);
    const last = getLesson(course.slug, lessons[lessons.length - 1].slug)!;
    expect(last.next).toBeUndefined();
    expect(last.prev?.slug).toBe(lessons[lessons.length - 2].slug);
    expect(getLesson(course.slug, 'nope')).toBeUndefined();
    expect(getLesson('nope', 'x')).toBeUndefined();
  });
});
