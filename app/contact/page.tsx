import { getPage, jsonLd, seoMetadata } from '@/lib/data';
import { CONSULT_NOTE, SITE, TOPICS } from '@/lib/site';
import { PageHead } from '@/components/Blocks';
import ContactForm from '@/components/ContactForm';
import BriefWorksheet from '@/components/BriefWorksheet';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return seoMetadata(await getPage('contact'), '/contact');
}

export default async function Contact({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const [page, params] = await Promise.all([getPage('contact'), searchParams]);
  const ld = jsonLd(page);
  const service = TOPICS.find((t) => t.id === params.service);
  return (
    <>
      <PageHead eyebrow="Contact" title={page.title} lead={page.excerpt} />
      <section className="section">
        <div className="container split" style={{ alignItems: 'start' }}>
          <div className="card">
            <span className="tab">Send a note</span>
            <h2 style={{ fontSize: 'var(--text-h3)', lineHeight: 'var(--leading-h3)' }}>Book your free consultation</h2>
            <p className="muted">{CONSULT_NOTE}</p>
            <ContactForm defaultSubject={service && service.id !== 'intro' ? `Free consultation: ${service.name}` : 'Free consultation'} />
          </div>
          <aside className="card ruled" aria-labelledby="details-title">
            <span className="tab">Details</span>
            <h2 id="details-title" style={{ fontSize: 'var(--text-h3)', lineHeight: 'var(--leading-h3)' }}>Where we work</h2>
            <p><strong>{SITE.location}</strong></p>
            <p>Workshops and reviews can run at your business in Rayville and nearby towns across Northeast Louisiana.</p>
            <p>We usually reply within one business day.</p>
            <p className="muted">Please don’t send customer details, passwords or account numbers through this form.</p>
          </aside>
        </div>
      </section>
      <section className="section band-surface" aria-labelledby="brief-title" id="brief">
        <div className="container split" style={{ alignItems: 'start' }}>
          <div className="section-head">
            <span className="eyebrow">Consultation worksheet</span>
            <h2 id="brief-title">Prepare a <em>project brief</em></h2>
            <p className="lead">Bring one task to your free consultation. This worksheet gives you a copy to keep and share when you arrange a meeting. Nothing you type here is sent anywhere.</p>
          </div>
          <BriefWorksheet initialService={params.service} />
        </div>
      </section>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />}
    </>
  );
}
