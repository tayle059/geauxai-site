'use client';
import { useEffect, useState } from 'react';
import { EXAMPLES } from '@/lib/site';
import { useTypewriter } from './useTypewriter';

// A small floating card over the hero photo that keeps turning rough notes into a clean draft.
export default function HeroDemo() {
  const [i, setI] = useState(0);
  const [go, setGo] = useState(false);
  const e = EXAMPLES[i];
  useEffect(() => { setGo(false); const t = window.setTimeout(() => setGo(true), 1100); return () => window.clearTimeout(t); }, [i]);
  const { shown, done } = useTypewriter(e.draft, go, 28);
  useEffect(() => {
    if (!done) return;
    const t = window.setTimeout(() => setI((n) => (n + 1) % EXAMPLES.length), 3800);
    return () => window.clearTimeout(t);
  }, [done]);

  return (
    <div className="hero-demo" aria-hidden="true">
      <div className="hero-demo-row">
        <span className="hero-demo-label">Notes</span>
        <p key={`n-${e.id}`} className="hero-demo-notes">{e.notes}</p>
      </div>
      <div className="hero-demo-arrow"><span className={`ai-dot${done ? '' : ' is-busy'}`} />{done ? 'Ready for a quick staff check' : 'AI drafting'}</div>
      <div className="hero-demo-row">
        <span className="hero-demo-label">Draft</span>
        <p className="hero-demo-draft">{shown}<span className="caret" /></p>
      </div>
    </div>
  );
}
