'use client';
import { useEffect, useRef, useState } from 'react';
import type { Example } from '@/lib/site';
import { Check } from './Blocks';
import { prefersReducedMotion, useTypewriter } from './useTypewriter';

// The sample-task card, played out: notes come in, the draft writes itself, then the staff check appears.
// Screen readers get the full text straight away; the typing is visual only.
export default function LiveDraft({ e }: { e: Example }) {
  const ref = useRef<HTMLElement>(null);
  const [phase, setPhase] = useState<0 | 1 | 2 | 3>(0); // 0 waiting, 1 reading notes, 2 drafting, 3 reviewed

  useEffect(() => {
    setPhase(0);
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion()) { setPhase(3); return; }
    let t: number | undefined;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setPhase(1);
        t = window.setTimeout(() => setPhase(2), 900);
        io.disconnect();
      }
    }, { threshold: 0.35 });
    io.observe(el);
    return () => { io.disconnect(); window.clearTimeout(t); };
  }, [e.id]);

  const { shown } = useTypewriter(e.draft, phase >= 2, 24, () => window.setTimeout(() => setPhase(3), 500));
  const drafting = phase === 2 && shown.length < e.draft.length;

  return (
    <article ref={ref} className={`card live-draft phase-${phase}`} aria-labelledby={`ex-${e.id}`}>
      <div className="live-head">
        <span className="tab">Sample task</span>
        <span className={`ai-status${drafting ? ' is-busy' : ''}`} aria-hidden="true">
          <span className="ai-dot" />
          {phase < 2 ? 'Reading notes' : drafting ? 'AI drafting' : 'Draft ready'}
        </span>
      </div>
      <h3 id={`ex-${e.id}`}>{e.title}</h3>
      <ol className="rail">
        <li className="step-notes">
          <span className="num" aria-hidden="true">1</span>
          <div><h4>Starting notes</h4><p>{e.notes}</p></div>
        </li>
        <li className="step-draft">
          <span className="num" aria-hidden="true">2</span>
          <div>
            <h4>AI draft</h4>
            <p className="inset draft-box">
              <span className="sr-only">{e.draft}</span>
              <span aria-hidden="true">{phase >= 2 ? shown : ''}{phase < 3 && <span className="caret" />}</span>
              {phase < 2 && <span className="shimmer" aria-hidden="true"><i /><i /><i /></span>}
            </p>
          </div>
        </li>
        <li className="step-review">
          <span className="num num-check" aria-hidden="true">{phase === 3 ? <Check /> : 3}</span>
          <div><h4>Staff review</h4><p>{e.review}</p></div>
        </li>
      </ol>
    </article>
  );
}
