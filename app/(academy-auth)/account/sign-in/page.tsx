import { requireAuthPages } from '@/lib/visibility';

export default async function SignInPage() {
  await requireAuthPages();
  return (
    <section className="section">
      <div className="container prose">
        <span className="eyebrow">Geaux AI Academy</span>
        <h1>Sign in</h1>
        <p className="lead">Coming soon.</p>
      </div>
    </section>
  );
}
