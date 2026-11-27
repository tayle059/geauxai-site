import Link from 'next/link';
import type { Entry } from '@/lib/data';
import { EXAMPLES, type Example, type Service } from '@/lib/site';
import { TextUsLine } from '@/components/TextUs';

export function Check() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PageHead({ eyebrow, title, lead }: { eyebrow?: string; title: string; lead?: string }) {
  return (
    <div className="page-head">
      <div className="container">
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {lead && <p className="lead">{lead}</p>}
      </div>
    </div>
  );
}

export function ServiceCard({ s, full = false }: { s: Service; full?: boolean }) {
  return (
    <article className="card">
      <span className="tab">{s.tab}</span>
      <h3>{s.name}</h3>
      <p>{s.summary}</p>
      {full && (
        <>
          <h4 style={{ margin: 'var(--space-1) 0 0', fontSize: 'var(--text-body)' }}>{s.detailTitle}</h4>
          <p>{s.detail}</p>
        </>
      )}
      <ul className="checklist" aria-label="What's included">
        {s.includes.map((i) => (
          <li key={i}><Check /><span>{i}</span></li>
        ))}
      </ul>
      <Link className="card-link" href={`/contact?service=${s.id}`}>Discuss {s.name.replace(/^AI /, 'AI ')}</Link>
    </article>
  );
}

export function ExampleCard({ e }: { e: Example }) {
  return (
    <article className="card" aria-labelledby={`ex-${e.id}`}>
      <span className="tab">Sample task</span>
      <h3 id={`ex-${e.id}`}>{e.title}</h3>
      <ol className="rail">
        <li>
          <span className="num" aria-hidden="true">1</span>
          <div><h4>Starting notes</h4><p>{e.notes}</p></div>
        </li>
        <li>
          <span className="num" aria-hidden="true">2</span>
          <div><h4>Sample draft</h4><p className="inset">{e.draft}</p></div>
        </li>
        <li>
          <span className="num" aria-hidden="true">3</span>
          <div><h4>Staff review</h4><p>{e.review}</p></div>
        </li>
      </ol>
    </article>
  );
}

export function PostCard({ post }: { post: Entry }) {
  const date = new Date(post.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  return (
    <article className="card post-card link-card">
      {post.image && <img src={post.image.src} alt={post.image.alt} width={post.image.width} height={post.image.height} srcSet={post.image.srcSet} sizes="(min-width: 960px) 380px, (min-width: 720px) 50vw, 100vw" loading="lazy" />}
      <div className="post-body">
        {post.categories[0] && <span className="tab">{post.categories[0].name}</span>}
        <h3><Link href={`/insights/${post.slug}`}>{post.title}</Link></h3>
        <p className="muted">{post.excerpt}</p>
        <p className="meta"><time dateTime={post.date}>{date}</time></p>
      </div>
    </article>
  );
}

export function CtaBand({
  title = 'Bring one task to a free consultation',
  text = 'Tell us one thing your team does every week. We’ll talk it through for as long as it takes, and you’ll leave with a sensible first step. No cost, no clock, no obligation.',
}: { title?: string; text?: string }) {
  return (
    <section className="section band-green" aria-labelledby="cta-title">
      <div className="container cta">
        <h2 id="cta-title">{title}</h2>
        <p>{text}</p>
        <Link className="btn btn-primary btn-glow" href="/contact">Book your free consultation</Link>
        <TextUsLine prompt="Rather text first?" />
      </div>
    </section>
  );
}

export const firstExample = EXAMPLES[0];
