import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAcademy } from '@/lib/visibility';
import { getLesson } from '@/lib/learn/catalog';
import { hasAccess } from '@/lib/learn/enrollment';
import { buildProgress, completedLessonSlugs } from '@/lib/learn/progress';
import FinalExamLink from '@/components/academy/FinalExamLink';
import LessonNav from '@/components/academy/LessonNav';
import ModuleVideo from '@/components/academy/ModuleVideo';
import ProgressBar from '@/components/academy/ProgressBar';
import { ModuleRecap } from '@/components/academy/kit';
import { completeLessonAction } from './actions';

// Static title only: no generateMetadata, so nothing here can run before the visibility guard. noindex comes from the group layout.
export const metadata: Metadata = { title: 'Geaux AI Academy' };

export default async function LessonPage({ params }: { params: Promise<{ course: string; lesson: string }> }) {
  await requireAcademy();
  const viewer = await requireAcademy(); // cached per request: the viewer, once the gate has passed
  const { course: courseSlug, lesson: lessonSlug } = await params;
  const found = getLesson(courseSlug, lessonSlug);
  if (!found || (found.course.draft && !viewer?.isAdmin)) notFound();
  // No access looks the same as no such lesson.
  if (!viewer || !(await hasAccess(viewer, found.course.slug))) notFound();

  const { course, module, lesson, prev, next } = found;
  const moduleIndex = course.modules.indexOf(module);
  const isFirstInModule = module.lessons[0] === lesson;
  const isLastInModule = module.lessons[module.lessons.length - 1] === lesson;

  const completed = await completedLessonSlugs(viewer.id, course.slug);
  const progress = buildProgress(course, completed);
  const { default: Content } = await lesson.load();

  return (
    <section className="section">
      <div className="container lesson-shell">
        <article className="lesson-main">
          <header className="lesson-head">
            <span className="eyebrow">
              Module {moduleIndex + 1}: {module.title}
            </span>
            <h1>{lesson.title}</h1>
            <p className="meta">
              <span>{lesson.minutes} min</span>
              {completed.has(lesson.slug) && <span className="lesson-done-tag">Completed</span>}
            </p>
          </header>

          {isFirstInModule && module.video && <ModuleVideo courseSlug={course.slug} file={module.video} moduleTitle={module.title} />}

          <div className="prose">
            <Content />
            {isLastInModule && <ModuleRecap points={module.recap} />}
          </div>

          <div className="lesson-actions">
            <form className="lesson-primary" action={completeLessonAction.bind(null, course.slug, lesson.slug)}>
              <button type="submit" className="btn btn-primary">
                Mark complete &amp; continue
              </button>
            </form>
            <div className="lesson-actions-secondary">
              {prev && (
                <Link className="btn btn-secondary" href={`/learn/${course.slug}/${prev.slug}`}>
                  <span aria-hidden="true">&larr;</span> Previous
                </Link>
              )}
              {next && (
                <Link className="btn btn-secondary" href={`/learn/${course.slug}/${next.slug}`}>
                  Next <span aria-hidden="true">&rarr;</span>
                </Link>
              )}
            </div>
          </div>
        </article>

        <aside className="lesson-aside" aria-label="Course outline and progress">
          <ProgressBar pct={progress.pct} label={`${progress.done} of ${progress.total} lessons complete`} />
          <FinalExamLink courseSlug={course.slug} allDone={progress.allDone} />
          <LessonNav course={course} currentLesson={lesson.slug} completed={[...completed]} modules={progress.modules} />
        </aside>
      </div>
    </section>
  );
}
