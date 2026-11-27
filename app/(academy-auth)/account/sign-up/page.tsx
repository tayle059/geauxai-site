import type { Metadata } from 'next';
import AuthForm from '@/components/academy/AuthForm';
import { requireAuthPages } from '@/lib/visibility';

export const metadata: Metadata = { title: 'Create your academy account', robots: { index: false, follow: false } };

export default async function SignUpPage() {
  await requireAuthPages();
  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 520 }}>
        <span className="eyebrow">Geaux AI Academy</span>
        <h1>Create your account</h1>
        <p className="lead" style={{ margin: 'var(--space-2) 0 var(--space-3)' }}>
          We&rsquo;ll email you a link to confirm your address. The name you enter appears on your badges.
        </p>
        <AuthForm mode="sign-up" />
      </div>
    </section>
  );
}
