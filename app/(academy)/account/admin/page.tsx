import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CompForm, RevokeBadgeForm } from '@/components/academy/AdminForms';
import {
  ADMIN_LIST_LIMIT,
  coursePassRates,
  listBadges,
  listOrders,
  listReviewOrders,
  listStudents,
} from '@/lib/learn/admin';
import { getCourse, getCourses } from '@/lib/learn/catalog';
import { formatMoney, formatShortDate } from '@/lib/learn/format';
import { requireAcademy } from '@/lib/visibility';
import '@/components/academy/account.css';

// Static title only: no generateMetadata, so nothing here can run before the visibility guard. noindex comes from the group layout.
export const metadata: Metadata = { title: 'Admin' };

const titleOf = (slug: string) => (slug ? (getCourse(slug)?.title ?? slug) : '');

function Truncated({ shown }: { shown: boolean }) {
  return shown ? <p className="muted">Showing the {ADMIN_LIST_LIMIT} most recent rows.</p> : null;
}

export default async function AdminPage() {
  await requireAcademy();
  const viewer = await requireAcademy(); // cached per request: the viewer, once the gate has passed
  if (!viewer?.isAdmin) notFound(); // the same 404 as everything else

  const [review, students, orders, badges, passRates] = await Promise.all([
    listReviewOrders(),
    listStudents(),
    listOrders(),
    listBadges(),
    coursePassRates(),
  ]);
  const courses = getCourses({ includeDrafts: true }).map((course) => ({ slug: course.slug, title: course.title }));

  return (
    <>
      <section className="page-head">
        <div className="container">
          <Link className="learn-back" href="/account">
            <span aria-hidden="true">&larr;</span> Your account
          </Link>
          <div>
            <span className="eyebrow">Geaux AI Academy</span>
          </div>
          <h1>Admin</h1>
        </div>
      </section>

      <section className="section">
        <div className="container account-stack">
          <div className={review.length ? 'card account-attention' : 'account-block'} role="region" aria-labelledby="needs-attention">
            <h2 id="needs-attention">Needs attention{review.length ? ` (${review.length})` : ''}</h2>
            {review.length === 0 ? (
              <p className="muted">Nothing needs attention.</p>
            ) : (
              <>
                <p>
                  Stripe took these payments, but no course access was given. For each one, find the payment in Stripe and refund
                  it, or give the student the course with &ldquo;Comp a course&rdquo; below.
                </p>
                <div className="table-scroll" role="region" aria-label="Orders that need attention" tabIndex={0}>
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th scope="col">Date</th>
                        <th scope="col">Amount</th>
                        <th scope="col">Student</th>
                        <th scope="col">Course</th>
                        <th scope="col">Checkout session</th>
                        <th scope="col">Payment intent</th>
                      </tr>
                    </thead>
                    <tbody>
                      {review.map((order) => (
                        <tr key={order.id}>
                          <td>{formatShortDate(order.createdAt)}</td>
                          <td>
                            {formatMoney(order.amountCents, order.currency)} <span className="muted">{order.currency.toUpperCase()}</span>
                          </td>
                          <td>{order.email ?? (order.userId ? <code>{order.userId}</code> : <span className="muted">Unknown</span>)}</td>
                          <td>{order.courseSlug ? titleOf(order.courseSlug) : <span className="muted">Unknown</span>}</td>
                          <td>{order.stripeSessionId ? <code>{order.stripeSessionId}</code> : <span className="muted">&mdash;</span>}</td>
                          <td>{order.stripePaymentIntentId ? <code>{order.stripePaymentIntentId}</code> : <span className="muted">&mdash;</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          <div className="account-two">
            <div className="card" role="region" aria-labelledby="comp-heading">
              <h2 id="comp-heading">Comp a course</h2>
              <p className="muted">Gives the account with this email free lifetime access.</p>
              <CompForm courses={courses} />
            </div>
            <div className="card" role="region" aria-labelledby="revoke-heading">
              <h2 id="revoke-heading">Revoke a badge</h2>
              <p className="muted">A revoked badge shows as revoked on its public page.</p>
              <RevokeBadgeForm />
            </div>
          </div>

          <div className="account-block" role="region" aria-labelledby="pass-rates">
            <h2 id="pass-rates">Exam pass rate</h2>
            <p className="muted">Counts people, not attempts: students who submitted at least one attempt, and those who have passed.</p>
            <div className="table-scroll" role="region" aria-label="Exam pass rate table" tabIndex={0}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Course</th>
                    <th scope="col">Attempted</th>
                    <th scope="col">Passed</th>
                    <th scope="col">Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {passRates.map((row) => (
                    <tr key={row.courseSlug}>
                      <td>{row.title}</td>
                      <td>{row.attempted}</td>
                      <td>{row.passed}</td>
                      <td>{row.attempted ? `${Math.round(row.rate * 100)}%` : <span className="muted">&mdash;</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="account-block" role="region" aria-labelledby="students">
            <h2 id="students">Students</h2>
            {students.rows.length === 0 ? (
              <p className="muted">No accounts yet.</p>
            ) : (
              <div className="table-scroll" role="region" aria-label="Students table" tabIndex={0}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Email</th>
                      <th scope="col">Name</th>
                      <th scope="col">Joined</th>
                      <th scope="col">Courses</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.rows.map((student) => (
                      <tr key={student.id}>
                        <td>
                          {student.email}
                          {!student.emailVerified && <span className="muted"> (not verified)</span>}
                        </td>
                        <td>{student.name}</td>
                        <td>{formatShortDate(student.joinedAt)}</td>
                        <td>
                          {student.courses.length
                            ? student.courses.map((c) => (c.status === 'revoked' ? `${c.title} (revoked)` : c.title)).join(', ')
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Truncated shown={students.truncated} />
          </div>

          <div className="account-block" role="region" aria-labelledby="orders">
            <h2 id="orders">Orders</h2>
            {orders.rows.length === 0 ? (
              <p className="muted">No orders yet.</p>
            ) : (
              <div className="table-scroll" role="region" aria-label="Orders table" tabIndex={0}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Student</th>
                      <th scope="col">Course</th>
                      <th scope="col">Amount</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.rows.map((order) => (
                      <tr key={order.id}>
                        <td>{formatShortDate(order.createdAt)}</td>
                        <td>{order.email ?? <span className="muted">Unknown</span>}</td>
                        <td>{titleOf(order.courseSlug)}</td>
                        <td>{formatMoney(order.amountCents, order.currency)}</td>
                        <td>{order.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Truncated shown={orders.truncated} />
          </div>

          <div className="account-block" role="region" aria-labelledby="badges">
            <h2 id="badges">Badges</h2>
            {badges.rows.length === 0 ? (
              <p className="muted">No badges issued yet.</p>
            ) : (
              <div className="table-scroll" role="region" aria-label="Badges table" tabIndex={0}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Badge id</th>
                      <th scope="col">Name</th>
                      <th scope="col">Email</th>
                      <th scope="col">Course</th>
                      <th scope="col">Issued</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {badges.rows.map((badge) => (
                      <tr key={badge.id}>
                        <td>
                          <Link href={`/badges/${badge.id}`}>
                            <code>{badge.id}</code>
                          </Link>
                        </td>
                        <td>{badge.displayName}</td>
                        <td>{badge.email ?? <span className="muted">Unknown</span>}</td>
                        <td>{titleOf(badge.courseSlug)}</td>
                        <td>{formatShortDate(badge.issuedAt)}</td>
                        <td>{badge.revoked ? 'Revoked' : 'Valid'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Truncated shown={badges.truncated} />
          </div>
        </div>
      </section>
    </>
  );
}
