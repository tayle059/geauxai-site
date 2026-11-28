import Link from 'next/link';

/**
 * Shown on the dashboard after Stripe sends the buyer back with `?purchased=<slug>`. `course` is the
 * catalog course that slug names (the page passes nothing for an unknown one), `enrolled` whether the
 * viewer can already open it. Right after paying, the webhook may not have run yet.
 */
export default function PurchasedNotice({ course, enrolled }: { course?: { slug: string; title: string }; enrolled: boolean }) {
  if (!course) return null;
  if (enrolled) {
    return (
      <p className="status account-notice" role="status">
        You&rsquo;re enrolled in {course.title}. <Link href={`/learn/${course.slug}`}>Start learning &rarr;</Link>
      </p>
    );
  }
  return (
    <p className="status account-notice" role="status">
      Your payment is being confirmed &mdash; this page will update in a moment.{' '}
      <Link href={`/account?purchased=${encodeURIComponent(course.slug)}`}>Refresh</Link>
    </p>
  );
}
