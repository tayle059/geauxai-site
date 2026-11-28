import Link from 'next/link';
import { navItems, SITE, TEXT_LINE } from '@/lib/site';
import TextUs from '@/components/TextUs';

export default function Footer({ showCourses = false }: { showCourses?: boolean }) {
  const items = navItems(showCourses);
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Link href="/" className="footer-logo">
              <img src="/logo-mark.svg" alt="" width={40} height={40} />
              {SITE.name}
            </Link>
            <p style={{ marginTop: 'var(--space-2)', maxWidth: '44ch' }}>{SITE.blurb}</p>
          </div>
          <nav aria-label="Footer">
            <ul>
              {items.map((item) => (
                <li key={item.href}><Link href={item.href}>{item.label}</Link></li>
              ))}
            </ul>
          </nav>
          <div>
            <p><strong>{SITE.location}</strong></p>
            <p style={{ marginTop: 'var(--space-1)' }}>Serving small businesses across the region, at your place of business.</p>
            <p style={{ marginTop: 'var(--space-2)' }}><Link href="/contact">Contact us</Link></p>
            {TEXT_LINE && <p><TextUs variant="link" /></p>}
          </div>
        </div>
        <p className="footer-small">© {new Date().getFullYear()} {SITE.name}. Every engagement starts with a free consultation. This site was designed and built with AI, the same way we help our clients work. <Link href="/privacy">Privacy policy</Link></p>
      </div>
    </footer>
  );
}
