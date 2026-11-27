import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getViewer } from '@/lib/access';
import { canSeeAuthPages, PREVIEW_COOKIE } from '@/lib/visibility';

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Sign-in pages: open to admins and to holders of the preview cookie while the academy is hidden. */
export default async function AcademyAuthLayout({ children }: { children: React.ReactNode }) {
  const preview = (await cookies()).get(PREVIEW_COOKIE)?.value;
  // Checked in order of cost: public/preview first, the session (database) only if needed.
  if (!canSeeAuthPages(null, preview) && !canSeeAuthPages(await getViewer(), preview)) notFound();
  return <>{children}</>;
}
