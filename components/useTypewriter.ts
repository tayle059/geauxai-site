'use client';
import { useEffect, useState } from 'react';

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Reveals `text` a few characters at a time once `start` is true. Calls onDone when finished.
export function useTypewriter(text: string, start: boolean, speed = 22, onDone?: () => void) {
  const [count, setCount] = useState(0);
  useEffect(() => setCount(0), [text]);
  useEffect(() => {
    if (!start) return;
    if (prefersReducedMotion()) { setCount(text.length); onDone?.(); return; }
    let i = 0;
    const id = window.setInterval(() => {
      i += 1 + Math.floor(Math.random() * 2);
      if (i >= text.length) { i = text.length; window.clearInterval(id); onDone?.(); }
      setCount(i);
    }, speed);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, start, speed]);
  return { shown: text.slice(0, count), done: count >= text.length };
}
