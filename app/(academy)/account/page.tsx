import { requireAcademy } from '@/lib/visibility';

export default async function AccountPage() {
  await requireAcademy();
  return (
    <section className="section">
      <div className="container prose">
        <span className="eyebrow">Geaux AI Academy</span>
        <h1>Your account</h1>
        <p className="lead">Coming soon.</p>
      </div>
    </section>
  );
}
