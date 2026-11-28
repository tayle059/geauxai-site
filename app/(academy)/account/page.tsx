import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import BadgeArt from '@/components/academy/BadgeArt';
import FinalExamLink from '@/components/academy/FinalExamLink';
import NameForm from '@/components/academy/NameForm';
import ProgressBar from '@/components/academy/ProgressBar';
import PurchasedNotice from '@/components/academy/PurchasedNotice';
import SignOutButton from '@/components/academy/SignOutButton';
import { listMyBadges, listMyCourses, listMyReceipts } from '@/lib/learn/account';
import { formatBadgeDate } from '@/lib/learn/badges';
import { getCourse } from '@/lib/learn/catalog';
import { hasAccess } from '@/lib/learn/enrollment';
import { formatMoney, formatShortDate } from '@/lib/learn/format';
import { courseProgress } from '@/lib/learn/progress';
import { requireAcademy } from '@/lib/visibility';
import '@/components/academy/account.css';

// Static title only: no generateMetadata, so nothing here can run before the visibility guard. noindex comes from the group layout.
export const metadata: Metadata = { title: 'Your account' };

const STATUS_LABEL = { paid: 'Paid', refunded: 'Refunded', disputed: 'Disputed' } as const;

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ purchased?: string | string[] }> }) {
  await requireAcademy();
  const viewer = await requireAcademy(); // cached per request: the viewer, once the gate has passed
  if (!viewer) redirect('/account/sign-in?next=/account');

  const { purchased } = await searchParams;
  const purchasedCourse = typeof purchased === 'string' ? getCourse(purchased) : undefined;
  const showPurchased = purchasedCourse && (!purchasedCourse.draft || viewer.isAdmin) ? purchasedCourse : undefined;

  const [myCourses, myBadges, receipts, enrolled] = await Promise.all([
    listMyCourses(viewer.id),
    listMyBadges(viewer.id),
    listMyReceipts(viewer.id),
    showPurchased ? hasAccess(viewer, showPurchased.slug) : Promise.resolve(false),
  ]);
  const visibleCourses = myCourses.filter((course) => !course.draft || viewer.isAdmin);
  const progress = await Promise.all(visibleCourses.map((course) => courseProgress(viewer.id, course)));

  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">Geaux AI Academy</span>
          <h1>Your account</h1>
          <p className="lead">
            Signed in as <strong className="account-email">{viewer.email}</strong>.
          </p>
          {viewer.isAdmin && (
            <p>
              <Link href="/account/admin">Open the admin view &rarr;</Link>
            </p>
          )}
        </div>
      </section>

      <section className="section">
        <div className="container account-stack">
          {showPurchased && <PurchasedNotice course={showPurchased} enrolled={enrolled} />}

          <div className="account-block" role="region" aria-labelledby="my-courses">
            <h2 id="my-courses">My courses</h2>
            {visibleCourses.length === 0 ? (
              <div className="card">
                <p>You aren&rsquo;t enrolled in a course yet.</p>
                <div>
                  <Link className="btn btn-primary" href="/learn">
                    Browse courses
                  </Link>
                </div>
              </div>
            ) : (
              <div className="account-grid">
                {visibleCourses.map((course, index) => {
                  const p = progress[index];
                  const continueTo = p.nextLesson ?? course.modules[0]?.lessons[0];
                  return (
                    <article className="card" key={course.slug}>
                      <h3>{course.title}</h3>
                      <ProgressBar pct={p.pct} label={`${p.done} of ${p.total} lessons complete`} />
                      <div className="btn-row">
                        <Link className="btn btn-primary" href={continueTo ? `/learn/${course.slug}/${continueTo.slug}` : `/learn/${course.slug}`}>
                          {p.allDone ? 'Review lessons' : 'Continue'}
                        </Link>
                        <FinalExamLink courseSlug={course.slug} allDone={p.allDone} />
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          <div className="account-block" role="region" aria-labelledby="my-badges">
            <h2 id="my-badges">My badges</h2>
            {myBadges.length === 0 ? (
              <p className="muted">Pass a course&rsquo;s final exam to earn your badge.</p>
            ) : (
              <ul className="account-badges">
                {myBadges.map((badge) => (
                  <li key={badge.id}>
                    <Link className={badge.revoked ? 'account-badge is-revoked' : 'account-badge'} href={`/badges/${badge.id}`}>
                      <BadgeArt course={badge.course} size={88} idPrefix={`acct-${badge.id}`} revoked={badge.revoked} />
                      <span className="account-badge-text">
                        <strong>{badge.course.title}</strong>
                        <span className="muted">{badge.revoked ? 'Revoked' : `Issued ${formatBadgeDate(badge.issuedAt)}`}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="account-block" role="region" aria-labelledby="my-receipts">
            <h2 id="my-receipts">Receipts</h2>
            {receipts.length === 0 ? (
              <p className="muted">No payments yet.</p>
            ) : (
              <div className="table-scroll" role="region" aria-label="Receipts table" tabIndex={0}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Course</th>
                      <th scope="col">Amount</th>
                      <th scope="col">Status</th>
                      <th scope="col">Receipt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receipts.map((receipt) => (
                      <tr key={receipt.id}>
                        <td>{formatShortDate(receipt.createdAt)}</td>
                        <td>{receipt.courseTitle}</td>
                        <td>{formatMoney(receipt.amountCents, receipt.currency)}</td>
                        <td>{STATUS_LABEL[receipt.status]}</td>
                        <td>
                          {receipt.receiptUrl?.startsWith('https://') ? (
                            <a href={receipt.receiptUrl} target="_blank" rel="noopener noreferrer">
                              Receipt<span className="sr-only"> for {receipt.courseTitle} (opens in a new tab)</span>
                            </a>
                          ) : (
                            <span className="muted">&mdash;</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="account-block account-narrow" role="region" aria-labelledby="my-account">
            <h2 id="my-account">Account</h2>
            <NameForm initialName={viewer.name} />
            <SignOutButton />
          </div>
        </div>
      </section>
    </>
  );
}
