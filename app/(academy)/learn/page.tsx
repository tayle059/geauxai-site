import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAcademy } from '@/lib/visibility';
import { allLessons, getCourses } from '@/lib/learn/catalog';
import { formatPrice } from '@/lib/learn/format';
import { academyIsPublic, catalogMetadata } from '@/lib/learn/seo';

/** Behind the same guard as the page (R10). Indexable once public; noindex (as the group layout sets) while hidden. */
export async function generateMetadata(): Promise<Metadata> {
  await requireAcademy();
  return catalogMetadata(academyIsPublic());
}

export default async function LearnPage() {
  await requireAcademy();
  const viewer = await requireAcademy(); // cached per request: the viewer, once the gate has passed
  const courses = getCourses({ includeDrafts: viewer?.isAdmin === true });

  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">Geaux AI Academy</span>
          <h1>Learn AI at your own pace</h1>
          <p className="lead">
            Short, practical courses for small business owners, with hands-on activities in every lesson.
            Built in Northeast Louisiana.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {courses.length === 0 ? (
            <div className="empty-state prose">
              <h2>Courses are on the way</h2>
              <p>Nothing is open for enrollment yet. Check back soon.</p>
            </div>
          ) : (
            <div className="grid grid-3">
              {courses.map((course) => {
                const lessonCount = allLessons(course).length;
                return (
                  <article className="card link-card course-card" key={course.slug}>
                    <div className="course-card-tags">
                      <span className="tab">{course.level}</span>
                      {course.draft && <span className="tab tab-draft">Draft: admins only</span>}
                    </div>
                    <h3>
                      <Link href={`/learn/${course.slug}`}>{course.title}</Link>
                    </h3>
                    <p className="course-card-sub">{course.subtitle}</p>
                    <p className="meta">
                      {course.hours === 1 ? '1 hour' : `${course.hours} hours`} &middot; {lessonCount}{' '}
                      {lessonCount === 1 ? 'lesson' : 'lessons'} &middot; {course.modules.length}{' '}
                      {course.modules.length === 1 ? 'module' : 'modules'}
                    </p>
                    <div className="course-card-foot">
                      <span className="course-card-price">{formatPrice(course.priceCents)}</span>
                      <span className="course-card-go" aria-hidden="true">View course &rarr;</span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
