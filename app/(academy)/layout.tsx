import { connection } from 'next/server';
import type { Metadata } from 'next';
import { requireAcademy } from '@/lib/visibility';
import '@/components/academy/kit/kit.css';
import '@/components/academy/learn.css';

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Hidden until launch: anyone but a verified admin gets the site's normal 404. This is the
 * second layer; every page.tsx also calls requireAcademy(), because a forged RSC request can
 * skip layouts.
 */
export default async function AcademyLayout({ children }: { children: React.ReactNode }) {
  await connection(); // per-request: the gate reads the environment and the session, never prerendered
  await requireAcademy();
  return <>{children}</>;
}
