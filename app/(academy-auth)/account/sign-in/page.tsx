import type { Metadata } from 'next';
import AuthForm from '@/components/academy/AuthForm';
import { signInNotice } from '@/lib/auth-notices';
import { requireAuthPages } from '@/lib/visibility';

export const metadata: Metadata = { title: 'Academy sign in', robots: { index: false, follow: false } };

type Search = { next?: string; verified?: string; reset?: string; error?: string };

export default async function SignInPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAuthPages();
  const { next, verified, reset, error } = await searchParams;
  const notice = signInNotice({ verified, reset, error });
  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 520 }}>
        <span className="eyebrow">Geaux AI Academy</span>
        <h1>Sign in</h1>
        {notice && (
          <p className={`status${notice.kind === 'error' ? ' is-error' : ''}`} role={notice.kind === 'error' ? 'alert' : 'status'} style={{ margin: 'var(--space-3) 0' }}>
            {notice.message}
          </p>
        )}
        <AuthForm mode="sign-in" next={typeof next === 'string' ? next : undefined} />
      </div>
    </section>
  );
}
