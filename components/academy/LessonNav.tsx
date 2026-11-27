import Link from 'next/link';
import type { Course } from '@/lib/learn/types';

type Props = {
  course: Course;
  /** Slug of the lesson being read. */
  currentLesson: string;
  /** Slugs of completed lessons. */
  completed: string[];
  /** Per-module counts from courseProgress(...).modules. */
  modules: { slug: string; done: number; total: number }[];
};

/** Course outline for the lesson page: every module with its done/total count and a check on finished lessons. */
export default function LessonNav({ course, currentLesson, completed, modules }: Props) {
  const done = new Set(completed);
  return (
    <nav className="lesson-nav" aria-label="Course outline">
      <Link className="lesson-nav-course" href={`/learn/${course.slug}`}>
        <span aria-hidden="true">&larr;</span> {course.title}
      </Link>
      {course.modules.map((module, moduleIndex) => {
        const counts = modules.find((m) => m.slug === module.slug);
        return (
          <div className="lesson-nav-module" key={module.slug}>
            <h2 className="lesson-nav-heading">
              <span>
                <span className="lesson-nav-eyebrow">Module {moduleIndex + 1}</span>
                {module.title}
              </span>
              {counts && (
                <span className="lesson-nav-count">
                  <span className="sr-only">{counts.done} of {counts.total} lessons complete</span>
                  <span aria-hidden="true">{counts.done}/{counts.total}</span>
                </span>
              )}
            </h2>
            <ol className="lesson-nav-list">
              {module.lessons.map((lesson) => {
                const isDone = done.has(lesson.slug);
                const isCurrent = lesson.slug === currentLesson;
                return (
                  <li key={lesson.slug}>
                    <Link href={`/learn/${course.slug}/${lesson.slug}`} aria-current={isCurrent ? 'page' : undefined}>
                      <span className={`lesson-mark${isDone ? ' is-done' : ''}`} aria-hidden="true">
                        {isDone && (
                          <svg viewBox="0 0 24 24" width="14" height="14">
                            <path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </span>
                      <span className="lesson-nav-title">
                        {lesson.title}
                        {isDone && <span className="sr-only"> (complete)</span>}
                      </span>
                      <span className="lesson-nav-min">{lesson.minutes} min</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </div>
        );
      })}
    </nav>
  );
}
