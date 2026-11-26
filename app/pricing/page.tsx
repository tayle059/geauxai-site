import { getPage, jsonLd, seoMetadata } from '@/lib/data';
import { FAQ, PRICES, PRICE_TERMS } from '@/lib/site';
import { CtaBand, PageHead, PriceCard } from '@/components/Blocks';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return seoMetadata(await getPage('pricing'), '/pricing');
}

export default async function Pricing() {
  const page = await getPage('pricing');
  const ld = jsonLd(page);
  return (
    <>
      <PageHead eyebrow="Pricing" title={page.title} lead={page.excerpt} />
      <section className="section">
        <div className="container">
          <div className="grid grid-2">
            {PRICES.map((p) => <PriceCard key={p.id} p={p} />)}
          </div>
          <p className="note">{PRICE_TERMS}</p>
        </div>
      </section>
      <section className="section band-surface" aria-labelledby="faq-title">
        <div className="container prose">
          <h2 id="faq-title">Common questions</h2>
          {FAQ.map((f) => (
            <div key={f.q}>
              <h3>{f.q}</h3>
              <p style={{ marginTop: 'var(--space-1)' }}>{f.a}</p>
            </div>
          ))}
        </div>
      </section>
      <CtaBand />
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />}
    </>
  );
}
