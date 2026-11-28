import { connection } from 'next/server';
import type { Metadata } from 'next';
import { requireBadgeVisibility } from '@/lib/visibility';

// Badge pages are never indexed (ruling B2): they are shared by link, not found by search.
export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Badge verification pages live outside the (academy) group because they follow their own rule: public
 * once the academy is public or has launched (LEARN_LAUNCHED), admins only before that. Second layer;
 * the page also calls requireBadgeVisibility(), because a forged RSC request can skip layouts.
 */
export default async function AcademyBadgesLayout({ children }: { children: React.ReactNode }) {
  await connection(); // per-request: the gate reads the environment and the session, never prerendered
  await requireBadgeVisibility();
  return <>{children}</>;
}
