import Link from 'next/link';
import { getPage, getPosts, jsonLd, seoMetadata } from '@/lib/data';
import { CONSULT_NOTE, SERVICES, SITE, STEPS, TASKS } from '@/lib/site';
import { CtaBand, PostCard, ServiceCard, firstExample } from '@/components/Blocks';
import HeroDemo from '@/components/HeroDemo';
import LiveDraft from '@/components/LiveDraft';
import { TextUsLine } from '@/components/TextUs';
import { FounderTeaser } from '@/components/Founder';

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
        <div className="hero-glow" aria-hidden="true"><span /><span /><span /></div>
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow eyebrow-live"><span className="ai-dot" aria-hidden="true" />{SITE.location} · AI consulting</span>
            <h1>{rest ? <>{lead} for <em className="underline-draw">{rest}</em></> : home.title}</h1>
            <p className="lead">{home.excerpt}</p>
            <div className="btn-row">
              <Link className="btn btn-primary btn-glow" href="/contact">Book a free consultation</Link>
              <Link className="btn btn-secondary" href="#see-it">Watch AI at work</Link>
            </div>
            <TextUsLine />
            <ul className="trust-row" aria-label="About the consultation">
              <li>Free consultation</li><li>No time limit</li><li>No obligation</li>
            </ul>
          </div>
          {home.image && (
            <div className="hero-media">
              <img src={home.image.src} alt={home.image.alt} width={home.image.width} height={home.image.height} srcSet={home.image.srcSet} sizes="(min-width: 960px) 46vw, 100vw" fetchPriority="high" />
              <HeroDemo />
            </div>
          )}
        </div>
      </section>

      <section className="marquee" aria-label="Everyday tasks AI can help with">
        <p className="sr-only">Everyday tasks AI can help with: {TASKS.join(', ')}.</p>
        <div className="marquee-track" aria-hidden="true">
          {[0, 1].map((k) => (
            <ul key={k}>{TASKS.map((t) => <li key={t}>{t}</li>)}</ul>
          ))}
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

      <section className="section band-surface" id="see-it" aria-labelledby="examples-title">
        <div className="container split">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <span className="eyebrow">Workflow examples</span>
            <h2 id="examples-title">Start with one <em>everyday task</em></h2>
            <p className="lead">A customer follow-up, a shift handoff, a question at the counter. Watch rough notes become a clean draft in seconds, and see what someone on your team still checks.</p>
            <div><Link className="btn btn-secondary" href="/examples">See all examples</Link></div>
          </div>
          <LiveDraft e={firstExample} />
        </div>
      </section>

      <section className="section" aria-labelledby="how-title">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">How it works</span>
            <h2 id="how-title">It starts with a <em>free consultation</em></h2>
            <p className="lead">{CONSULT_NOTE}</p>
          </div>
          <ol className="grid grid-3 steps steps-flow">
            {STEPS.map((st, i) => (
              <li key={st.title} className="card">
                <span className="step-num" aria-hidden="true">{i + 1}</span>
                <h3>{st.title}</h3>
                <p>{st.text}</p>
              </li>
            ))}
          </ol>
          <div className="btn-row" style={{ marginTop: 'var(--space-6)' }}>
            <Link className="btn btn-primary btn-glow" href="/contact">Book your free consultation</Link>
          </div>
        </div>
      </section>

      <FounderTeaser />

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
