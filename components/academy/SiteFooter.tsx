import Link from 'next/link';
import { ACADEMY, ACADEMY_NAV, PARENT } from '@/lib/academy';

// The academy's footer. Like the header, it imports nothing from auth or the database.
export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Link href="/learn" className="footer-logo">
              <img src="/logo-mark.svg" alt="" width={40} height={40} />
              {ACADEMY.name}
            </Link>
            <p style={{ marginTop: 'var(--space-2)', maxWidth: '44ch' }}>{ACADEMY.blurb}</p>
          </div>
          <nav aria-label="Footer">
            <ul>
              {ACADEMY_NAV.map((item) => (
                <li key={item.href}><Link href={item.href}>{item.label}</Link></li>
              ))}
              <li><Link href="/terms">Terms of sale</Link></li>
              <li><Link href="/privacy">Privacy policy</Link></li>
            </ul>
          </nav>
          <div>
            <p><strong>Part of {PARENT.name}</strong></p>
            <p style={{ marginTop: 'var(--space-1)' }}>AI consulting for small businesses across {ACADEMY.location}.</p>
            <p style={{ marginTop: 'var(--space-2)' }}><a href={PARENT.contactUrl}>Contact us</a></p>
            <p><a href={PARENT.url}>Visit {PARENT.name}</a></p>
          </div>
        </div>
        <p className="footer-small">© {new Date().getFullYear()} {PARENT.name}. Every {ACADEMY.name} course is reviewed by a person before it is published.</p>
      </div>
    </footer>
  );
}
