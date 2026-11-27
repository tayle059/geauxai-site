import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import type { Metadata } from 'next';
import { getViewer } from '@/lib/access';
import { canSeeAcademy } from '@/lib/visibility';

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Hidden until launch: anyone but a verified admin gets the site's normal 404. */
export default async function AcademyLayout({ children }: { children: React.ReactNode }) {
  await connection(); // per-request: the gate reads the environment and the session, never prerendered
  if (!canSeeAcademy(null) && !canSeeAcademy(await getViewer())) notFound();
  return <>{children}</>;
}
