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
          <h2 className="sr-only">Try the examples</h2>
          <ExampleLab />
        </div>
      </section>
      <section className="section band-surface" aria-labelledby="check-title">
        <div className="container prose">
          <h2 id="check-title">What your team still checks</h2>
          <p>Every example has a <strong>staff review</strong> step. AI can read a stack of receipts, summarize a lease, compare quotes, scale a recipe or build a schedule in seconds, but it doesn’t know your business the way you do. It can also be confidently wrong: a misread number, a dropped “no,” a unit conversion, a crew that’s off that day. Someone who knows the work checks the result before anyone relies on it.</p>
          <p>That checking habit is part of every Geaux AI workshop, especially <a href="/services#workshops">Checking AI’s Answers</a>.</p>
        </div>
      </section>
      <CtaBand />
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />}
    </>
  );
}
