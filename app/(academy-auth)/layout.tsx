import { connection } from 'next/server';
import type { Metadata } from 'next';
import { requireAuthPages } from '@/lib/visibility';

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Sign-in pages: open to admins and to holders of the preview cookie while the academy is hidden.
 * Second layer; every page.tsx also calls requireAuthPages().
 */
export default async function AcademyAuthLayout({ children }: { children: React.ReactNode }) {
  await connection();
  await requireAuthPages();
  return <>{children}</>;
}
