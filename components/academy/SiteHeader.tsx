'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ACADEMY, ACADEMY_NAV, PARENT } from '@/lib/academy';

// The academy's header. It imports nothing from auth or the database, so it renders the same for every
// visitor, including on the normal 404 page the hidden-until-launch gate serves.
export default function SiteHeader() {
  const pathname = usePathname() ?? '/';
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const current = (href: string) => (pathname === href || pathname.startsWith(`${href}/`) ? 'page' : undefined);

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/learn" className="logo">
          <img src="/logo-mark.svg" alt="" width={40} height={40} />
          {ACADEMY.name}
        </Link>
        <nav className="nav-inline" aria-label="Main">
          <ul>
            {ACADEMY_NAV.map((item) => (
              <li key={item.href}>
                <Link className="nav-link" href={item.href} aria-current={current(item.href)}>{item.label}</Link>
              </li>
            ))}
          </ul>
          <a className="btn btn-secondary" href={PARENT.url}>{PARENT.name} consulting</a>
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
              {ACADEMY_NAV.map((item) => (
                <li key={item.href}>
                  <Link className="nav-link" href={item.href} aria-current={current(item.href)}>{item.label}</Link>
                </li>
              ))}
            </ul>
            <div className="btn-row">
              <a className="btn btn-secondary" href={PARENT.url}>{PARENT.name} consulting</a>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
