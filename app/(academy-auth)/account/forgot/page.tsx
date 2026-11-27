import type { Metadata } from 'next';
import AuthForm from '@/components/academy/AuthForm';
import { requireAuthPages } from '@/lib/visibility';

export const metadata: Metadata = { title: 'Reset your password', robots: { index: false, follow: false } };

export default async function ForgotPage() {
  await requireAuthPages();
  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 520 }}>
        <span className="eyebrow">Geaux AI Academy</span>
        <h1>Reset your password</h1>
        <p className="lead" style={{ margin: 'var(--space-2) 0 var(--space-3)' }}>
          Enter your email and we&rsquo;ll send you a link to choose a new password.
        </p>
        <AuthForm mode="forgot" />
      </div>
    </section>
  );
}
