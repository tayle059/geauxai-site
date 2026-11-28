import Link from 'next/link';
import AutoRefresh from './AutoRefresh';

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
  // Waiting on the webhook: the page re-checks itself every few seconds, and the link stays for anyone
  // whose wait outlasts the automatic refreshes.
  return (
    <p className="status account-notice" role="status">
      Your payment is being confirmed. This page updates automatically.{' '}
      <Link href={`/account?purchased=${encodeURIComponent(course.slug)}`}>Refresh</Link>
      <AutoRefresh />
    </p>
  );
}
