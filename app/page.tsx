import Link from 'next/link';
import { getPage, getPosts, jsonLd, seoMetadata } from '@/lib/data';
import { PRICES, SERVICES, SITE } from '@/lib/site';
import { CtaBand, ExampleCard, PostCard, PriceCard, ServiceCard, firstExample } from '@/components/Blocks';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return seoMetadata(await getPage('home'), '/');
}

export default async function Home() {
  const [home, { posts }] = await Promise.all([getPage('home'), getPosts(1, 3)]);
  const ld = jsonLd(home);
  const [lead, rest] = home.title.split(/ for /i);
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow">{SITE.location}</span>
            <h1>{rest ? <>{lead} for <em>{rest}</em></> : home.title}</h1>
            <p className="lead">{home.excerpt}</p>
            <div className="btn-row">
              <Link className="btn btn-primary" href="/contact">Book a free call</Link>
              <Link className="btn btn-secondary" href="/services">Explore services</Link>
            </div>
          </div>
          {home.image && (
            <div className="hero-media">
              <img src={home.image.src} alt={home.image.alt} width={home.image.width} height={home.image.height} fetchPriority="high" />
            </div>
          )}
        </div>
      </section>

      <section className="section" aria-labelledby="services-title">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Consulting services</span>
            <h2 id="services-title">Three ways to <em>get started</em></h2>
          </div>
          <div className="grid grid-3">
            {SERVICES.map((s) => <ServiceCard key={s.id} s={s} />)}
          </div>
        </div>
      </section>

      <section className="section band-surface" aria-labelledby="examples-title">
        <div className="container split">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <span className="eyebrow">Workflow examples</span>
            <h2 id="examples-title">Start with one <em>everyday task</em></h2>
            <p className="lead">A customer follow-up, a shift handoff, a question at the counter. See where AI can help, and what someone on your team still checks.</p>
            <div><Link className="btn btn-secondary" href="/examples">See all examples</Link></div>
          </div>
          <ExampleCard e={firstExample} />
        </div>
      </section>

      <section className="section" aria-labelledby="pricing-title">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Pricing</span>
            <h2 id="pricing-title">Choose a <em>starting point</em></h2>
            <p className="muted">Introductory estimates to help you set a budget. <Link href="/pricing">See full pricing</Link>.</p>
          </div>
          <div className="grid grid-4">
            {PRICES.map((p) => <PriceCard key={p.id} p={p} compact />)}
          </div>
        </div>
      </section>

      {posts.length > 0 && (
        <section className="section band-surface" aria-labelledby="insights-title">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">Insights</span>
              <h2 id="insights-title">Notes from the <em>field</em></h2>
            </div>
            <div className="grid grid-3">
              {posts.map((p) => <PostCard key={p.id} post={p} />)}
            </div>
            <p style={{ marginTop: 'var(--space-4)' }}><Link href="/insights">All insights</Link></p>
          </div>
        </section>
      )}

      <CtaBand />
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />}
    </>
  );
}
