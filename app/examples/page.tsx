import { getPage, jsonLd, seoMetadata } from '@/lib/data';
import { CtaBand, PageHead } from '@/components/Blocks';
import ExamplePicker from '@/components/ExamplePicker';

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
        <div className="container" style={{ maxWidth: 880 }}>
          <ExamplePicker />
        </div>
      </section>
      <section className="section band-surface" aria-labelledby="check-title">
        <div className="container prose">
          <h2 id="check-title">What your team still checks</h2>
          <p>Every sample draft has a <strong>staff review</strong> step. AI can tidy up notes and draft a reply, but it doesn’t know your schedule, your current prices or what happened on the floor today. Someone who does the work reads the draft before it goes out.</p>
        </div>
      </section>
      <CtaBand />
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />}
    </>
  );
}
