import { getPage, jsonLd, seoMetadata } from '@/lib/data';
import { FAQ, SERVICES, STEPS } from '@/lib/site';
import { Check, CtaBand, PageHead } from '@/components/Blocks';
import WorkshopPicker from '@/components/WorkshopPicker';
import Link from 'next/link';
import { Fragment } from 'react';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return seoMetadata(await getPage('services'), '/services');
}

export default async function Services() {
  const page = await getPage('services');
  const ld = jsonLd(page);
  return (
    <>
      <PageHead eyebrow="Consulting services" title={page.title} lead={page.excerpt} />
      {page.image && (
        <section className="section" style={{ paddingBottom: 0 }}>
          <div className="container figure">
            <img src={page.image.src} alt={page.image.alt} width={page.image.width} height={page.image.height} srcSet={page.image.srcSet} sizes="(min-width: 1240px) 1200px, 100vw" />
          </div>
        </section>
      )}
      {SERVICES.map((s, i) => (
        <Fragment key={s.id}>
        <section id={s.id} className={`section${i % 2 ? ' band-surface' : ''}`} aria-labelledby={`${s.id}-title`}>
          <div className={`container split${i % 2 ? ' reverse' : ''}`}>
            <div className="section-head" style={{ marginBottom: 0 }}>
              <span className="eyebrow">{s.tab}</span>
              <h2 id={`${s.id}-title`}>{s.name}</h2>
              <p className="lead">{s.summary}</p>
            </div>
            <article className="card ruled">
              <span className="tab">{s.detailTitle}</span>
              <p>{s.detail}</p>
              <ul className="checklist" aria-label="What's included">
                {s.includes.map((x) => <li key={x}><Check /><span>{x}</span></li>)}
              </ul>
              <div className="btn-row">
                {s.id === 'workshop' && <a className="btn btn-primary" href="#workshops">See all 16 workshops</a>}
                <Link className="btn btn-secondary" href={`/contact?service=${s.id}`}>Discuss this</Link>
              </div>
            </article>
          </div>
        </section>
        {s.id === 'workshop' && (
          <section id="workshops" className="section band-surface" aria-labelledby="workshops-title">
            <div className="container">
              <div className="section-head">
                <span className="eyebrow">Workshop menu</span>
                <h2 id="workshops-title">Choose your <em>workshop</em></h2>
                <p className="lead">Every workshop is a private, hands-on 90-minute session for up to five people, built around tasks from your own business. Not sure which fits? We’ll help you pick during the free consultation.</p>
              </div>
              <WorkshopPicker />
            </div>
          </section>
        )}
        </Fragment>
      ))}
      <section className="section" aria-labelledby="how-title">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">How it works</span>
            <h2 id="how-title">Three plain <em>steps</em></h2>
          </div>
          <ol className="grid grid-3 steps steps-flow">
            {STEPS.map((s, i) => (
              <li key={s.title} className="card">
                <span className="step-num" aria-hidden="true">{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="section band-surface" aria-labelledby="faq-title">
        <div className="container prose">
          <h2 id="faq-title">Common questions</h2>
          {FAQ.map((f) => (
            <details key={f.q} className="faq">
              <summary><h3>{f.q}</h3></summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>
      <CtaBand />
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />}
    </>
  );
}
