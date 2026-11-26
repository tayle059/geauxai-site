'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

const REVEAL = '.section-head, .card, .reveal';

// Site-wide motion: elements ease in as they scroll into view, cards follow the pointer with a soft light,
// and the header firms up once the page scrolls. Everything is skipped for people who prefer reduced motion.
export default function Motion() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const onScroll = () => root.classList.toggle('is-scrolled', window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    const onMove = (ev: PointerEvent) => {
      const card = (ev.target as Element | null)?.closest?.('.card') as HTMLElement | null;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${ev.clientX - r.left}px`);
      card.style.setProperty('--my', `${ev.clientY - r.top}px`);
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); document.removeEventListener('pointermove', onMove); };
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>(REVEAL)).filter(
      // Anything already on screen at load stays put, so nothing flickers; the rest eases in on scroll.
      (el) => !el.classList.contains('is-in') && el.getBoundingClientRect().top > window.innerHeight * 0.92,
    );
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach((el) => {
      const siblings = el.parentElement ? Array.from(el.parentElement.children) : [];
      el.style.setProperty('--reveal-delay', `${Math.min(siblings.indexOf(el), 4) * 90}ms`);
      el.classList.add('will-reveal');
      io.observe(el);
    });
    // Safety net: never leave content hidden.
    const t = window.setTimeout(() => els.forEach((el) => el.classList.add('is-in')), 4000);
    return () => { io.disconnect(); window.clearTimeout(t); };
  }, [pathname]);

  return null;
}
