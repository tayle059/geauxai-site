import Link from 'next/link';

/** "Final exam" call to action; renders nothing until every lesson in the course is complete. */
export default function FinalExamLink({ courseSlug, allDone }: { courseSlug: string; allDone: boolean }) {
  if (!allDone) return null;
  return (
    <Link className="btn btn-secondary" href={`/learn/${courseSlug}/exam`}>
      Final exam
    </Link>
  );
}
