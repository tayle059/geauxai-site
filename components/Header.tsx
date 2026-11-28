'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { navItems, SITE } from '@/lib/site';
import TextUs from '@/components/TextUs';

export default function Header({ showCourses = false }: { showCourses?: boolean }) {
  const pathname = usePathname() ?? '/';
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const items = navItems(showCourses);
  const current = (href: string) => (pathname === href || pathname.startsWith(`${href}/`) ? 'page' : undefined);

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="logo">
          <img src="/logo-mark.svg" alt="" width={40} height={40} />
          {SITE.name}
        </Link>
        <nav className="nav-inline" aria-label="Main">
          <ul>
            {items.map((item) => (
              <li key={item.href}>
                <Link className="nav-link" href={item.href} aria-current={current(item.href)}>{item.label}</Link>
              </li>
            ))}
          </ul>
          <Link className="btn btn-primary" href="/contact">Free consultation</Link>
        </nav>
        <button type="button" className="menu-button" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((v) => !v)}>
          <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
          {open ? (
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
          ) : (
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
          )}
        </button>
      </div>
      {open && (
        <nav id="mobile-menu" className="menu-panel" aria-label="Main">
          <div className="container">
            <ul>
              {items.map((item) => (
                <li key={item.href}>
                  <Link className="nav-link" href={item.href} aria-current={current(item.href)}>{item.label}</Link>
                </li>
              ))}
            </ul>
            <div className="btn-row">
              <Link className="btn btn-primary" href="/contact">Free consultation</Link>
              <TextUs />
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
