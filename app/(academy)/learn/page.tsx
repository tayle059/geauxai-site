import { requireAcademy } from '@/lib/visibility';

export default async function LearnPage() {
  await requireAcademy();
  return (
    <section className="section">
      <div className="container prose">
        <span className="eyebrow">Geaux AI Academy</span>
        <h1>Coming soon</h1>
        <p className="lead">Courses are on the way.</p>
      </div>
    </section>
  );
}
