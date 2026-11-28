import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAcademy } from '@/lib/visibility';
import { findBadgeId, getBadge, isRevoked } from '@/lib/learn/badges';
import { allLessons, getCourse } from '@/lib/learn/catalog';
import { hasAccess } from '@/lib/learn/enrollment';
import { courseProgress } from '@/lib/learn/progress';
import ExamForm from '@/components/academy/ExamForm';
import ProgressBar from '@/components/academy/ProgressBar';
import '@/components/academy/exam.css';

// Static title only: no generateMetadata, so nothing here can run before the visibility guard. noindex comes from the group layout.
export const metadata: Metadata = { title: 'Final exam' };

export default async function ExamPage({ params }: { params: Promise<{ course: string }> }) {
  await requireAcademy();
  const viewer = await requireAcademy(); // cached per request: the viewer, once the gate has passed
  const { course: slug } = await params;
  const course = getCourse(slug);
  if (!course || (course.draft && !viewer?.isAdmin)) notFound();
  // No access looks the same as no such course, as on the lesson pages.
  if (!viewer || !(await hasAccess(viewer, course.slug))) notFound();

  const lessons = allLessons(course);
  const progress = await courseProgress(viewer.id, course);
  const heldBadgeId = progress.allDone ? await findBadgeId(viewer.id, course.slug) : undefined;
  const held = heldBadgeId ? await getBadge(heldBadgeId) : null;
  const validBadgeId = held && !isRevoked(held.badge) ? held.badge.id : undefined;
  const lessonLinks = Object.fromEntries(lessons.map((lesson) => [lesson.title, `/learn/${course.slug}/${lesson.slug}`]));
  const count = course.examSize === 1 ? '1 question' : `${course.examSize} questions`;

  return (
    <>
      <section className="page-head">
        <div className="container">
          <Link className="learn-back" href={`/learn/${course.slug}`}>
            <span aria-hidden="true">&larr;</span> {course.title}
          </Link>
          <div>
            <span className="eyebrow">Geaux AI Academy</span>
          </div>
          <h1>Final exam</h1>
          <p className="lead">Pass it to earn the {course.title} badge.</p>
        </div>
      </section>

      <section className="section">
        <div className="container exam-shell">
          {progress.allDone ? (
            <>
              <div className="exam-rules">
                <h2>How it works</h2>
                <ul className="exam-rule-list">
                  <li>
                    <strong>{count}</strong>, multiple choice, one at a time. Take your time; there is no clock.
                  </li>
                  <li>
                    You need <strong>80%</strong> to pass.
                  </li>
                  <li>
                    <strong>Retake it any time</strong>, as often as you like, with no waiting in between.
                  </li>
                  <li>
                    Every try draws <strong>new questions</strong> and shuffles the answers.
                  </li>
                  <li>If you don&apos;t pass, you&apos;ll see your score and the lessons worth another look.</li>
                  <li>Pass and you earn a badge you can share and add to your LinkedIn profile.</li>
                </ul>
                {validBadgeId ? (
                  <p className="exam-held">
                    You have already passed this exam. <Link href={`/badges/${validBadgeId}`}>View your badge</Link>.
                  </p>
                ) : null}
              </div>
              <ExamForm courseSlug={course.slug} course={{ title: course.title, level: course.level }} lessonLinks={lessonLinks} />
            </>
          ) : (
            <div className="card exam-locked">
              <h2>Finish every lesson first</h2>
              <p>The final exam opens once every lesson in the course is marked complete.</p>
              <ProgressBar pct={progress.pct} label={`${progress.done} of ${progress.total} lessons complete`} />
              {progress.nextLesson ? (
                <Link className="btn btn-primary" href={`/learn/${course.slug}/${progress.nextLesson.slug}`}>
                  Continue: {progress.nextLesson.title}
                </Link>
              ) : null}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
