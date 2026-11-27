import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPost, jsonLd, seoMetadata } from '@/lib/data';
import { CtaBand } from '@/components/Blocks';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return { title: 'Not found' };
  return seoMetadata(post, `/insights/${post.slug}`);
}

export default async function Post({ params }: Props) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();
  const ld = jsonLd(post);
  const date = new Date(post.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  return (
    <>
      <article>
        <header className="page-head">
          <div className="container prose" style={{ marginInline: 'auto' }}>
            <p><Link href="/insights">← All insights</Link></p>
            {post.categories[0] && <span className="tab" style={{ display: 'inline-flex', marginTop: 'var(--space-3)' }}>{post.categories[0].name}</span>}
            <h1 style={{ marginTop: 'var(--space-2)' }}>{post.title}</h1>
            <p className="meta" style={{ marginTop: 'var(--space-2)' }}><time dateTime={post.date}>{date}</time></p>
          </div>
        </header>
        <div className="section">
          <div className="container" style={{ maxWidth: 'calc(var(--prose-max) + 2 * var(--space-4))' }}>
            {post.image && (
              <div className="figure" style={{ marginBottom: 'var(--space-6)' }}>
                <img src={post.image.src} alt={post.image.alt} width={post.image.width} height={post.image.height} srcSet={post.image.srcSet} sizes="(min-width: 800px) 720px, 100vw" />
              </div>
            )}
            <div className="prose" dangerouslySetInnerHTML={{ __html: post.html }} />
            <p style={{ marginTop: 'var(--space-6)' }}><Link href="/insights">← Back to all insights</Link></p>
          </div>
        </div>
      </article>
      <CtaBand />
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />}
    </>
  );
}
