'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { PARENT } from '@/lib/academy';

// Shown when a page can't load (for example, the database is briefly unreachable), instead of a blank error screen.
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <section className="section">
      <div className="container prose">
        <span className="eyebrow">Something went wrong</span>
        <h1>This page didn’t load. Please try again.</h1>
        <p className="lead">It’s usually a brief hiccup. If it keeps happening, let us know.</p>
        <div className="btn-row">
          <button type="button" className="btn btn-primary" onClick={() => reset()}>Try again</button>
          <Link className="btn btn-secondary" href="/learn">See the courses</Link>
          <a className="btn btn-secondary" href={PARENT.contactUrl}>Contact us</a>
        </div>
      </div>
    </section>
  );
}
