'use client';
import { useEffect, useRef, useState } from 'react';
import {
  BIZ_PLACEHOLDER, EXAMPLE_GROUPS, NELA_EXAMPLES, TONES, TOWN_DEFAULT,
  type ExampleGroup, type Tone,
} from '@/lib/nela-examples';
import { Check } from './Blocks';
import { prefersReducedMotion } from './useTypewriter';

// Interactive examples: pick a business, personalize, change the tone, then spot the AI's mistake.
// The typing is visual only; screen readers get the full draft at once.
export default function ExampleLab() {
  const [group, setGroup] = useState<ExampleGroup>('farm');
  const [id, setId] = useState(NELA_EXAMPLES[0].id);
  const [tone, setTone] = useState<Tone>('friendly');
  const [biz, setBiz] = useState('');
  const [town, setTown] = useState('');

  const ex = NELA_EXAMPLES.find((e) => e.id === id) ?? NELA_EXAMPLES[0];
  const inGroup = NELA_EXAMPLES.filter((e) => e.group === group);
  const fill = (s: string) =>
    s.replaceAll('{biz}', biz.trim() || BIZ_PLACEHOLDER).replaceAll('{town}', town.trim() || TOWN_DEFAULT);
  const segments = ex.drafts[tone].map((s) => ({ bad: s.startsWith('!!'), text: fill(s.replace(/^!!/, '')) }));
  const fullText = segments.map((s) => s.text).join(' ');
  const key = `${ex.id}:${tone}`;

  // ── typing ──
  const cardRef = useRef<HTMLElement>(null);
  const lengthRef = useRef(fullText.length);
  lengthRef.current = fullText.length;
  const [visible, setVisible] = useState(false);
  const [count, setCount] = useState(0);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); io.disconnect(); }
    }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    setCount(0);
    if (!visible) return;
    if (prefersReducedMotion()) { setCount(Number.MAX_SAFE_INTEGER); return; }
    let i = 0;
    const timer = window.setInterval(() => {
      i += 2 + Math.floor(Math.random() * 2);
      if (i >= lengthRef.current) { i = Number.MAX_SAFE_INTEGER; window.clearInterval(timer); }
      setCount(i);
    }, 22);
    return () => window.clearInterval(timer);
  }, [key, visible]);

  const done = count >= fullText.length;

  // ── spot the mistake ──
  const [wrong, setWrong] = useState<number[]>([]);
  const [found, setFound] = useState(false);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => { setWrong([]); setFound(false); setRevealed(false); }, [key]);
  const solved = found || revealed;

  function pick(i: number) {
    if (solved) return;
    if (segments[i].bad) setFound(true);
    else if (!wrong.includes(i)) setWrong([...wrong, i]);
  }

  function chooseGroup(g: ExampleGroup) {
    setGroup(g);
    setId(NELA_EXAMPLES.find((e) => e.group === g)!.id);
  }

  const status = !visible || count === 0 ? 'Reading notes' : done ? 'Draft ready' : 'AI drafting';

  return (
    <div className="lab">
      <div className="lab-controls">
        <div>
          <span className="lab-label" id="lab-type">1. Pick your kind of business</span>
          <div className="picker" role="group" aria-labelledby="lab-type">
            {EXAMPLE_GROUPS.map((g) => (
              <button key={g.id} type="button" aria-pressed={g.id === group} onClick={() => chooseGroup(g.id)}>{g.name}</button>
            ))}
          </div>
          <div className="lab-examples" role="group" aria-label="Choose an example">
            {inGroup.map((e) => (
              <button key={e.id} type="button" aria-pressed={e.id === ex.id} onClick={() => setId(e.id)}>
                <span className="biz">{e.business}</span>
                {e.title}
              </button>
            ))}
          </div>
        </div>
        <div className="lab-row">
          <div>
            <span className="lab-label">2. Make it yours <span className="muted">(optional)</span></span>
            <div className="lab-personal">
              <div className="field">
                <label htmlFor="lab-biz">Business name</label>
                <input className="input" id="lab-biz" value={biz} maxLength={40} placeholder={BIZ_PLACEHOLDER} onChange={(e) => setBiz(e.target.value)} autoComplete="organization" />
              </div>
              <div className="field">
                <label htmlFor="lab-town">Town</label>
                <input className="input" id="lab-town" value={town} maxLength={30} placeholder={TOWN_DEFAULT} onChange={(e) => setTown(e.target.value)} autoComplete="address-level2" />
              </div>
            </div>
          </div>
          <div>
            <span className="lab-label" id="lab-tone">3. Choose a tone</span>
            <div className="picker picker-sm" role="group" aria-labelledby="lab-tone">
              {TONES.map((t) => (
                <button key={t.id} type="button" aria-pressed={t.id === tone} onClick={() => setTone(t.id)}>{t.name}</button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <article ref={cardRef} className={`card live-draft lab-card${done ? ' is-done' : ''}${solved ? ' is-solved' : ''}`} aria-labelledby="lab-title">
        <div className="live-head">
          <span className="tab">{ex.business}</span>
          <span className={`ai-status${visible && !done ? ' is-busy' : ''}`} aria-hidden="true"><span className="ai-dot" />{status}</span>
        </div>
        <h3 id="lab-title">{ex.title}</h3>
        <ol className="rail">
          <li>
            <span className="num" aria-hidden="true">1</span>
            <div><h4>The owner’s quick notes</h4><p className="inset lab-notes">{fill(ex.notes)}</p></div>
          </li>
          <li>
            <span className="num" aria-hidden="true">2</span>
            <div>
              <h4>AI draft · {TONES.find((t) => t.id === tone)!.name.toLowerCase()}</h4>
              <p className="inset draft-box lab-draft">
                {done ? (
                  segments.map((s, i) => {
                    const cls = ['seg', wrong.includes(i) && 'is-ok', s.bad && solved && 'is-bad'].filter(Boolean).join(' ');
                    return (
                      <span key={i}>
                        <button type="button" className={cls} onClick={() => pick(i)} disabled={solved || wrong.includes(i)} aria-label={`${s.text}${wrong.includes(i) ? ' (checks out)' : ''}${s.bad && solved ? ' (needs fixing)' : ''}`}>{s.text}</button>{' '}
                      </span>
                    );
                  })
                ) : (
                  <>
                    <span className="sr-only">{fullText}</span>
                    <span aria-hidden="true">{fullText.slice(0, count)}<span className="caret" /></span>
                  </>
                )}
              </p>
            </div>
          </li>
          <li className="lab-spot">
            <span className="num" aria-hidden="true">3</span>
            <div aria-live="polite">
              <h4>Your turn: spot the mistake</h4>
              {!done && <p className="muted">Wait for the draft…</p>}
              {done && !solved && (
                <>
                  <p>One sentence in this draft would cause a problem if it went out. <strong>Tap the sentence you’d fix.</strong></p>
                  {wrong.length > 0 && <p className="lab-try">That line matches the notes. Try another.</p>}
                  {wrong.length >= 2 && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRevealed(true)}>Show me</button>
                  )}
                </>
              )}
              {solved && (
                <div className="lab-answer">
                  <p className="lab-verdict">{found ? (wrong.length === 0 ? 'Good catch, first try!' : 'Good catch!') : 'Here’s the one to fix.'}</p>
                  <p>{ex.why}</p>
                  <p className="lab-fix"><span>Better:</span> {fill(ex.fix)}</p>
                </div>
              )}
            </div>
          </li>
          <li className="lab-review">
            <span className={`num${solved ? ' num-check' : ''}`} aria-hidden="true">{solved ? <Check /> : 4}</span>
            <div><h4>Staff review</h4><p>{ex.review}</p></div>
          </li>
        </ol>
        <p className="muted lab-note">Sample scenario. Details are made up to show how the process works.</p>
      </article>
    </div>
  );
}
