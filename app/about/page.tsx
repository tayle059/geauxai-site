import { getPage, jsonLd, seoMetadata } from '@/lib/data';
import { VALUES } from '@/lib/site';
import { CtaBand, PageHead } from '@/components/Blocks';
import { FounderSection } from '@/components/Founder';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return seoMetadata(await getPage('about'), '/about');
}

export default async function About() {
  const page = await getPage('about');
  const ld = jsonLd(page);
  // The values below are shown as cards, so the story is the WordPress text before its "How we work" part.
  const cut = page.html.search(/<h2[^>]*>\s*How we work/i);
  const story = cut > 0 ? page.html.slice(0, cut) : page.html;
  return (
    <>
      <PageHead eyebrow="About" title={page.title} lead={page.excerpt} />
      <FounderSection />
      <section className="section band-surface">
        <div className="container split">
          <div className="prose" dangerouslySetInnerHTML={{ __html: story }} />
          {page.image && (
            <div className="figure">
              <img src={page.image.src} alt={page.image.alt} width={page.image.width} height={page.image.height} srcSet={page.image.srcSet} sizes="(min-width: 960px) 46vw, 100vw" loading="lazy" />
            </div>
          )}
        </div>
      </section>
      <section className="section" aria-labelledby="values-title">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">What we believe</span>
            <h2 id="values-title">How we <em>work</em></h2>
          </div>
          <div className="grid grid-3">
            {VALUES.map((v) => (
              <article key={v.tab} className="card">
                <span className="tab">{v.tab}</span>
                <p>{v.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <CtaBand />
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />}
    </>
  );
}
