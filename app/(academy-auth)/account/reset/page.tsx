import type { Metadata } from 'next';
import Link from 'next/link';
import AuthForm from '@/components/academy/AuthForm';
import { requireAuthPages } from '@/lib/visibility';

export const metadata: Metadata = { title: 'Choose a new password', robots: { index: false, follow: false } };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  await requireAuthPages();
  const { token, error } = await searchParams;
  const usable = typeof token === 'string' && token.length > 0 && !error;
  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 520 }}>
        <span className="eyebrow">Geaux AI Academy</span>
        <h1>Choose a new password</h1>
        {usable ? (
          <AuthForm mode="reset" token={token} />
        ) : (
          <div style={{ marginTop: 'var(--space-3)', display: 'grid', gap: 'var(--space-2)' }}>
            <p className="status is-error" role="alert">
              That reset link has expired or was already used. Please request a new one.
            </p>
            <p>
              <Link className="btn btn-primary" href="/account/forgot">
                Request a new link
              </Link>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
