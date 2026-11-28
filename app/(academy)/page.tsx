import { redirect } from 'next/navigation';
import { requireAcademy } from '@/lib/visibility';

// The home page is the course catalog. A temporary redirect, from inside the gated tree, so it is
// hidden until launch like everything else and can point somewhere else later without browsers caching it.
export default async function AcademyHome() {
  await requireAcademy();
  redirect('/learn');
}
