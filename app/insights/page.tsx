import Link from 'next/link';
import { getPage, getPosts, jsonLd, seoMetadata } from '@/lib/data';
import { CtaBand, PageHead, PostCard } from '@/components/Blocks';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return seoMetadata(await getPage('insights'), '/insights');
}

export default async function Insights({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page: raw } = await searchParams;
  const current = Math.max(1, Number.parseInt(raw ?? '1', 10) || 1);
  const [page, { posts, pages }] = await Promise.all([getPage('insights'), getPosts(current, 9)]);
  const ld = jsonLd(page);
  return (
    <>
      <PageHead eyebrow="Insights" title={page.title} lead={page.excerpt} />
      <section className="section" aria-labelledby="posts-title">
        <div className="container">
          <h2 id="posts-title" className="sr-only">All articles</h2>
          {posts.length ? (
            <div className="grid grid-3">
              {posts.map((p) => <PostCard key={p.id} post={p} />)}
            </div>
          ) : (
            <p>New posts are on the way.</p>
          )}
          {pages > 1 && (
            <nav aria-label="Pagination" className="btn-row" style={{ marginTop: 'var(--space-6)' }}>
              {current > 1 && <Link className="btn btn-secondary" href={`/insights?page=${current - 1}`}>Newer posts</Link>}
              {current < pages && <Link className="btn btn-secondary" href={`/insights?page=${current + 1}`}>Older posts</Link>}
            </nav>
          )}
        </div>
      </section>
      <CtaBand />
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />}
    </>
  );
}
