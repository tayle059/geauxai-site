import Link from 'next/link';
import { PARENT } from '@/lib/academy';

// Every unknown path, and every academy path while the academy is hidden, gets exactly this page.
export default function NotFound() {
  return (
    <section className="section">
      <div className="container prose">
        <span className="eyebrow">Page not found</span>
        <h1>This page wandered off into the bayou.</h1>
        <p className="lead">The link may be old or mistyped.</p>
        <div className="btn-row">
          <Link className="btn btn-primary" href="/learn">See the courses</Link>
          <a className="btn btn-secondary" href={PARENT.contactUrl}>Contact us</a>
        </div>
      </div>
    </section>
  );
}
