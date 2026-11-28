import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAcademy } from '@/lib/visibility';
import { allLessons, getCourse } from '@/lib/learn/catalog';
import { hasAccess } from '@/lib/learn/enrollment';
import { formatPrice } from '@/lib/learn/format';
import { buildProgress, completedLessonSlugs } from '@/lib/learn/progress';
import { academyIsPublic, courseMetadata } from '@/lib/learn/seo';
import CheckoutNotice from '@/components/academy/CheckoutNotice';
import ProgressBar from '@/components/academy/ProgressBar';

const CHECK = (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

type Props = {
  params: Promise<{ course: string }>;
  searchParams: Promise<{ checkout?: string | string[] }>;
};

/** Behind the same guard as the page (R10). Indexable once public, except drafts; noindex while hidden. */
export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  await requireAcademy();
  const { course: slug } = await params;
  return courseMetadata(getCourse(slug), academyIsPublic());
}

export default async function CoursePage({ params, searchParams }: Props) {
  await requireAcademy();
  const viewer = await requireAcademy(); // cached per request: the viewer, once the gate has passed
  const { course: slug } = await params;
  const { checkout } = await searchParams;
  const course = getCourse(slug);
  if (!course || (course.draft && !viewer?.isAdmin)) notFound();

  const lessons = allLessons(course);
  const owned = viewer ? await hasAccess(viewer, course.slug) : false;
  const completed = viewer && owned ? await completedLessonSlugs(viewer.id, course.slug) : new Set<string>();
  const progress = buildProgress(course, completed);
  // Undefined only for a course with no lessons yet: the page then says so instead of linking nowhere.
  const continueTo = progress.nextLesson ?? lessons[0];
  const hours = course.hours === 1 ? '1 hour' : `${course.hours} hours`;

  return (
    <>
      <section className="page-head">
        <div className="container">
          <Link className="learn-back" href="/learn">
            <span aria-hidden="true">&larr;</span> All courses
          </Link>
          <div>
            <span className="eyebrow">Geaux AI Academy</span>
          </div>
          <h1>{course.title}</h1>
          <p className="lead">{course.subtitle}</p>
          <ul className="chips" aria-label="Course facts">
            <li className="chip chip-strong">{course.level}</li>
            <li className="chip">{hours}</li>
            <li className="chip">
              {lessons.length} {lessons.length === 1 ? 'lesson' : 'lessons'}
            </li>
            <li className="chip">
              {course.modules.length} {course.modules.length === 1 ? 'module' : 'modules'}
            </li>
            {course.draft && <li className="chip">Draft: admins only</li>}
          </ul>
        </div>
      </section>

      <section className="section">
        <div className="container course-layout">
          <aside className="course-aside" aria-label={owned ? 'Your progress' : 'Enroll'}>
            <div className="card buy-card">
              {owned ? (
                <>
                  <ProgressBar pct={progress.pct} label={`${progress.done} of ${progress.total} lessons complete`} />
                  {continueTo ? (
                    <Link className="btn btn-primary" href={`/learn/${course.slug}/${continueTo.slug}`}>
                      Continue
                    </Link>
                  ) : (
                    <p className="buy-note">Lessons are on the way. Check back soon.</p>
                  )}
                  {progress.allDone && (
                    <div className="exam-callout">
                      <p className="buy-note">Every lesson is done. Take the final exam to finish the course.</p>
                      <Link className="btn btn-secondary" href={`/learn/${course.slug}/exam`}>
                        Final exam
                      </Link>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <span className="price">{formatPrice(course.priceCents)}</span>
                    <span className="price-unit">One-time payment</span>
                  </div>
                  <ul className="buy-facts">
                    <li>
                      <span>Level</span> <strong>{course.level}</strong>
                    </li>
                    <li>
                      <span>Time</span> <strong>{hours}</strong>
                    </li>
                    <li>
                      <span>Lessons</span> <strong>{lessons.length}</strong>
                    </li>
                  </ul>
                  {lessons.length === 0 ? (
                    <p className="buy-note">Lessons are on the way. Check back soon.</p>
                  ) : (
                    <>
                      <form method="post" action={`/learn/${course.slug}/buy`}>
                        <button type="submit" className="btn btn-primary">
                          Buy course &mdash; {formatPrice(course.priceCents)}
                        </button>
                      </form>
                      <p className="buy-note">
                        By buying, you agree to the <Link href="/terms">Terms of sale</Link>.
                      </p>
                      <CheckoutNotice checkout={checkout} />
                      {!viewer && <p className="buy-note">You will sign in or create an account before you pay.</p>}
                    </>
                  )}
                </>
              )}
            </div>
          </aside>

          <div className="course-main">
            <div className="prose">
              <p className="lead">{course.summary}</p>
            </div>

            <div>
              <h2>What you will learn</h2>
              <ul className="checklist skills">
                {course.skills.map((skill) => (
                  <li key={skill}>
                    {CHECK}
                    <span>{skill}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2>Syllabus</h2>
              <div className="syllabus">
                {course.modules.map((module, moduleIndex) => {
                  const counts = progress.modules.find((m) => m.slug === module.slug);
                  return (
                    <section className="syllabus-module" key={module.slug} aria-labelledby={`module-${module.slug}`}>
                      <div className="syllabus-head">
                        <h3 id={`module-${module.slug}`}>
                          <span className="syllabus-eyebrow">Module {moduleIndex + 1}</span>
                          {module.title}
                        </h3>
                        {owned && counts && (
                          <span className="syllabus-count">
                            <span className="sr-only">{counts.done} of {counts.total} lessons complete</span>
                            <span aria-hidden="true">{counts.done}/{counts.total}</span>
                          </span>
                        )}
                      </div>
                      <ol className="syllabus-list">
                        {module.lessons.map((lesson) => {
                          const done = completed.has(lesson.slug);
                          const row = (
                            <>
                              <span className={`lesson-mark${done ? ' is-done' : ''}`} aria-hidden="true">
                                {done && (
                                  <svg viewBox="0 0 24 24" width="14" height="14">
                                    <path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                                  </svg>
                                )}
                              </span>
                              <span className="syllabus-title">
                                {lesson.title}
                                {done && <span className="sr-only"> (complete)</span>}
                              </span>
                              <span className="syllabus-min">{lesson.minutes} min</span>
                            </>
                          );
                          return (
                            <li key={lesson.slug}>
                              {owned ? (
                                <Link className="syllabus-row" href={`/learn/${course.slug}/${lesson.slug}`}>
                                  {row}
                                </Link>
                              ) : (
                                <div className="syllabus-row">{row}</div>
                              )}
                            </li>
                          );
                        })}
                      </ol>
                    </section>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
