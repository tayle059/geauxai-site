import { getPage, jsonLd, seoMetadata } from '@/lib/data';
import { CtaBand, PageHead } from '@/components/Blocks';
import ExampleLab from '@/components/ExampleLab';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return seoMetadata(await getPage('examples'), '/examples');
}

export default async function Examples() {
  const page = await getPage('examples');
  const ld = jsonLd(page);
  return (
    <>
      <PageHead eyebrow="Workflow examples" title={page.title} lead={page.excerpt} />
      <section className="section">
        <div className="container" style={{ maxWidth: 960 }}>
          <ExampleLab />
        </div>
      </section>
      <section className="section band-surface" aria-labelledby="check-title">
        <div className="container prose">
          <h2 id="check-title">What your team still checks</h2>
          <p>Every sample draft has a <strong>staff review</strong> step. AI can tidy up notes and draft a reply, but it doesn’t know your schedule, your current prices or what happened on the job today. It can also sound confident while being wrong: a made-up price, an extra promise, a rule it guessed at. Someone who does the work reads the draft before it goes out.</p>
          <p>That checking habit is part of every Geaux AI workshop, especially <a href="/services#workshops">Checking AI’s Answers</a>.</p>
        </div>
      </section>
      <CtaBand />
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />}
    </>
  );
}
