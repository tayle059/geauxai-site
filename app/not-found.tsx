import Link from 'next/link';
import TextUs from '@/components/TextUs';

export default function NotFound() {
  return (
    <section className="section">
      <div className="container prose">
        <span className="eyebrow">Page not found</span>
        <h1>This page wandered off into the bayou.</h1>
        <p className="lead">The link may be old or mistyped.</p>
        <div className="btn-row">
          <Link className="btn btn-primary" href="/">Go home</Link>
          <Link className="btn btn-secondary" href="/contact">Contact us</Link>
          <TextUs />
        </div>
      </div>
    </section>
  );
}
