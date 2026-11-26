'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  BIZ_PLACEHOLDER, EXAMPLE_GROUPS, NELA_EXAMPLES, TONES, TOWN_DEFAULT,
  type Block, type ExampleGroup, type Input, type Tone,
} from '@/lib/nela-examples';
import { Check } from './Blocks';
import { prefersReducedMotion } from './useTypewriter';

type Unit = { bad: boolean; text: string; cells?: string[] };

const strip = (s: string) => s.replace(/^!!/, '');
const LETTERS = ['A', 'B', 'C', 'D', 'E'];

// Interactive examples: pick what AI does, personalize, then spot the mistake in the AI's work.
// Animation is visual only; screen readers get the finished result.
export default function ExampleLab() {
  const [group, setGroup] = useState<ExampleGroup>(EXAMPLE_GROUPS[0].id);
  const [id, setId] = useState(NELA_EXAMPLES.find((e) => e.group === EXAMPLE_GROUPS[0].id)!.id);
  const [tone, setTone] = useState<Tone>('friendly');
  const [biz, setBiz] = useState('');
  const [town, setTown] = useState('');

  const ex = NELA_EXAMPLES.find((e) => e.id === id) ?? NELA_EXAMPLES[0];
  const inGroup = NELA_EXAMPLES.filter((e) => e.group === group);
  const groupInfo = EXAMPLE_GROUPS.find((g) => g.id === group)!;
  const fill = (s: string) =>
    s.replaceAll('{biz}', biz.trim() || BIZ_PLACEHOLDER).replaceAll('{town}', town.trim() || TOWN_DEFAULT);

  const isMessage = ex.output.kind === 'message';
  const key = isMessage ? `${ex.id}:${tone}` : ex.id;

  // Flatten the output into clickable units (sentences, table rows or list items), in order.
  const units: Unit[] = [];
  let unitNoun = 'sentence';
  if (ex.output.kind === 'message') {
    for (const s of ex.output.tones[tone]) units.push({ bad: s.startsWith('!!'), text: fill(strip(s)) });
  } else {
    for (const b of ex.output.blocks) {
      if (b.type === 'table') for (const r of b.rows) {
        const cells = r.map((c, i) => fill(i === 0 ? strip(c) : c));
        units.push({ bad: r[0].startsWith('!!'), text: cells.join(' · '), cells });
        if (r[0].startsWith('!!')) unitNoun = 'row';
      }
      if (b.type === 'list') for (const it of b.items) {
        units.push({ bad: it.startsWith('!!'), text: fill(strip(it)) });
        if (it.startsWith('!!')) unitNoun = 'line';
      }
      if (b.type === 'quiz') b.questions.forEach((qq, qi) => {
        const opts = qq.options.map((o, oi) => `${LETTERS[oi]}) ${o}`).join(', ');
        units.push({ bad: qq.q.startsWith('!!'), text: `${qi + 1}. ${fill(strip(qq.q))} ${opts}` });
        if (qq.q.startsWith('!!')) unitNoun = 'question';
      });
    }
  }
  const fullText = units.map((u) => u.text).join(' ');

  // ── animation: type a message, or reveal rows/items one by one ──
  const cardRef = useRef<HTMLElement>(null);
  const targetRef = useRef(0);
  targetRef.current = isMessage ? fullText.length : units.length;
  const [visible, setVisible] = useState(false);
  // Progress is tagged with the example it belongs to, so switching never flashes the old state.
  const [anim, setAnim] = useState({ key: '', n: 0 });
  const count = anim.key === key ? anim.n : 0;

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); io.disconnect(); }
    }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    setAnim({ key, n: 0 });
    if (!visible) return;
    if (prefersReducedMotion()) { setAnim({ key, n: Number.MAX_SAFE_INTEGER }); return; }
    let i = 0;
    const step = isMessage ? 22 : 380;
    const timer = window.setInterval(() => {
      i += isMessage ? 2 + Math.floor(Math.random() * 2) : 1;
      if (i >= targetRef.current) { i = Number.MAX_SAFE_INTEGER; window.clearInterval(timer); }
      setAnim({ key, n: i });
    }, step);
    return () => window.clearInterval(timer);
  }, [key, visible, isMessage]);

  const done = count >= targetRef.current;

  // ── spot the mistake (also tagged with its example) ──
  const blank = { key, wrong: [] as number[], found: false, revealed: false };
  const [spotState, setSpot] = useState(blank);
  const spot = spotState.key === key ? spotState : blank;
  const { wrong, found, revealed } = spot;
  const solved = found || revealed;
  const setRevealed = () => setSpot({ ...spot, revealed: true });

  function pick(i: number) {
    if (solved || !done) return;
    if (units[i].bad) setSpot({ ...spot, found: true });
    else if (!wrong.includes(i)) setSpot({ ...spot, wrong: [...wrong, i] });
  }

  function chooseGroup(g: ExampleGroup) {
    setGroup(g);
    setId(NELA_EXAMPLES.find((e) => e.group === g)!.id);
  }

  const unitClass = (i: number, base: string) =>
    [base, wrong.includes(i) && 'is-ok', units[i].bad && solved && 'is-bad'].filter(Boolean).join(' ');
  const unitLabel = (i: number) =>
    `${units[i].text}${wrong.includes(i) ? ' (checks out)' : ''}${units[i].bad && solved ? ' (needs fixing)' : ''}`;

  const status = !visible || count === 0 ? 'Getting ready' : done ? (isMessage ? 'Draft ready' : 'Done') : ex.working;

  // ── output blocks ──
  let u = 0; // running unit index while rendering blocks
  function renderBlock(b: Block, bi: number) {
    if (b.type === 'quiz') {
      const start = u;
      u += b.questions.length;
      return (
        <div key={bi} className="quiz-sheet">
          <div className="quiz-head">
            <div>
              <p className="quiz-title">{fill(b.title)}</p>
              <p className="quiz-sub">{fill(b.subtitle)}</p>
            </div>
            <div className="quiz-fields" aria-hidden="true"><span>Name</span><span>Date</span><span>Score <b>/ {b.questions.length}</b></span></div>
          </div>
          <p className="quiz-instr">{b.instructions}</p>
          <ol className="quiz-qs">
            {b.questions.map((qq, qi) => {
              const i = start + qi;
              if (i >= count) return null;
              return (
                <li key={qi}>
                  <button type="button" className={unitClass(i, 'unit quiz-q')} onClick={() => pick(i)}
                    disabled={!done || solved || wrong.includes(i)} aria-label={unitLabel(i)}>
                    <span className="quiz-num" aria-hidden="true">{qi + 1}</span>
                    <span className="quiz-text">{fill(strip(qq.q))}</span>
                    <span className="quiz-opts">
                      {qq.options.map((o, oi) => (
                        <span key={oi} className="quiz-opt"><i aria-hidden="true">{LETTERS[oi]}</i>{o}</span>
                      ))}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          {done && <p className="quiz-foot">{b.footer}</p>}
        </div>
      );
    }
    if (b.type === 'bars') {
      const max = Math.max(...b.data.map(([, v]) => v));
      return (
        <figure key={bi} className="lab-bars">
          <figcaption>{fill(b.title)}</figcaption>
          {b.data.map(([label, v]) => (
            <div key={label} className="bar-row">
              <span className="bar-label">{label}</span>
              <span className="bar-track"><span className="bar-fill" style={{ width: visible ? `${(v / max) * 100}%` : 0 }} /></span>
              <span className="bar-value">{b.prefix ?? ''}{v.toLocaleString('en-US')}</span>
            </div>
          ))}
        </figure>
      );
    }
    if (b.type === 'table') {
      const start = u;
      u += b.rows.length;
      const style = { '--cols': b.columns.length } as CSSProperties;
      return (
        <div key={bi} className="lab-out-block">
          {b.title && <p className="lab-out-title">{fill(b.title)}</p>}
          <div className="lab-grid-wrap">
            <div className="lab-grid" style={style}>
              <div className="lab-grid-head" aria-hidden="true">{b.columns.map((c) => <span key={c}>{c}</span>)}</div>
              {b.rows.map((_, ri) => {
                const i = start + ri;
                if (i >= count) return null;
                return (
                  <button key={ri} type="button" className={unitClass(i, 'unit lab-grid-row')} onClick={() => pick(i)}
                    disabled={!done || solved || wrong.includes(i)} aria-label={unitLabel(i)}>
                    {units[i].cells!.map((c, ci) => <span key={ci} data-label={b.columns[ci]}>{c}</span>)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );
    }
    const start = u;
    u += b.items.length;
    return (
      <div key={bi} className="lab-out-block">
        {b.title && <p className="lab-out-title">{fill(b.title)}</p>}
        <ul className="lab-list">
          {b.items.map((_, ii) => {
            const i = start + ii;
            if (i >= count) return null;
            return (
              <li key={ii}>
                <button type="button" className={unitClass(i, 'unit')} onClick={() => pick(i)}
                  disabled={!done || solved || wrong.includes(i)} aria-label={unitLabel(i)}>{units[i].text}</button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <div className="lab">
      <div className="lab-controls">
        <div>
          <span className="lab-label" id="lab-type">1. What should AI do?</span>
          <div className="picker" role="group" aria-labelledby="lab-type">
            {EXAMPLE_GROUPS.map((g) => (
              <button key={g.id} type="button" aria-pressed={g.id === group} onClick={() => chooseGroup(g.id)}>{g.name}</button>
            ))}
          </div>
          <p className="muted lab-blurb">{groupInfo.blurb}</p>
          <div className="lab-examples" role="group" aria-label="Choose an example">
            {inGroup.map((e) => (
              <button key={e.id} type="button" aria-pressed={e.id === ex.id} onClick={() => setId(e.id)}>
                <span className="biz">{e.business}</span>
                {e.title}
              </button>
            ))}
          </div>
        </div>
        <div className={`lab-row${isMessage ? '' : ' no-tone'}`}>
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
          {isMessage && (
            <div>
              <span className="lab-label" id="lab-tone">3. Choose a tone</span>
              <div className="picker picker-sm" role="group" aria-labelledby="lab-tone">
                {TONES.map((t) => (
                  <button key={t.id} type="button" aria-pressed={t.id === tone} onClick={() => setTone(t.id)}>{t.name}</button>
                ))}
              </div>
            </div>
          )}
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
            <div><h4>{ex.inputLabel}</h4><InputView input={ex.input} fill={fill} /></div>
          </li>
          <li>
            <span className="num" aria-hidden="true">2</span>
            <div>
              <h4>{ex.outputLabel}{isMessage ? ` · ${TONES.find((t) => t.id === tone)!.name.toLowerCase()}` : ''}</h4>
              {isMessage ? (
                <p className="inset draft-box lab-draft">
                  {done ? units.map((s, i) => (
                    <span key={i}>
                      <button type="button" className={unitClass(i, 'seg')} onClick={() => pick(i)} disabled={solved || wrong.includes(i)} aria-label={unitLabel(i)}>{s.text}</button>{' '}
                    </span>
                  )) : (
                    <>
                      <span className="sr-only">{fullText}</span>
                      <span aria-hidden="true">{fullText.slice(0, count)}<span className="caret" /></span>
                    </>
                  )}
                </p>
              ) : (
                <div className="inset draft-box lab-output">
                  {!done && <span className="sr-only">{fullText}</span>}
                  {ex.output.kind === 'blocks' && ex.output.blocks.map(renderBlock)}
                  {!done && visible && <span className="caret" aria-hidden="true" />}
                </div>
              )}
            </div>
          </li>
          <li className="lab-spot">
            <span className="num" aria-hidden="true">3</span>
            <div aria-live="polite">
              <h4>Your turn: spot the mistake</h4>
              {!done && <p className="muted">Wait for the AI to finish…</p>}
              {done && !solved && (
                <>
                  <p>One {unitNoun} in this result would cause a problem if you used it as is. <strong>Tap the {unitNoun} you’d fix.</strong></p>
                  {wrong.length > 0 && <p className="lab-try">That one checks out. Try another.</p>}
                  {wrong.length >= 2 && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={setRevealed}>Show me</button>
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

function InputView({ input, fill }: { input: Input; fill: (s: string) => string }) {
  switch (input.style) {
    case 'receipts':
      return (
        <div className="lab-receipts">
          {input.slips.map((s, i) => (
            <div key={i} className="slip" style={{ '--tilt': `${[-2, 1.5, -1, 2, -1.5][i % 5]}deg` } as CSSProperties}>
              {s.map((line, li) => <span key={li} className={li === s.length - 1 ? 'slip-total' : li === 0 ? 'slip-vendor' : ''}>{line}</span>)}
            </div>
          ))}
        </div>
      );
    case 'memo':
      return (
        <div className="inset lab-memo">
          <div className="memo-bar" aria-hidden="true">
            <span className="memo-play">▶</span>
            <span className="memo-wave">{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ height: `${30 + ((i * 37) % 70)}%` }} />)}</span>
            <span className="memo-time">0:{String(input.seconds).padStart(2, '0')}</span>
          </div>
          {input.lines.map((l, i) => <p key={i}>{fill(l)}</p>)}
        </div>
      );
    case 'table':
      return (
        <div className="lab-table-wrap">
          <table className="lab-table">
            <thead><tr>{input.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>{input.rows.map((r, i) => <tr key={i}>{r.map((c, ci) => <td key={ci}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
    case 'handbook':
      return (
        <div className="handbook">
          <div className="hb-head">
            <span className="hb-brand">{fill(input.title)}</span>
            <span className="hb-section">{input.section}</span>
          </div>
          <div className="hb-rules">
            {input.rules.map((r) => (
              <div key={r.label} className={`hb-rule${r.tone ? ` is-${r.tone}` : ''}`}>
                <div className="hb-value"><strong>{r.value}</strong><span>{r.unit}</span></div>
                <div className="hb-copy"><p className="hb-label">{r.label}</p><p>{r.text}</p></div>
              </div>
            ))}
          </div>
          <div className="hb-foot"><span>Questions? Ask your shift lead.</span><span>Page {input.page}</span></div>
        </div>
      );
    case 'handwritten':
      return <div className="lab-board">{input.lines.map((l, i) => <p key={i}>{fill(l)}</p>)}</div>;
    case 'doc':
      return <div className="inset lab-doc">{input.lines.map((l, i) => <p key={i}>{fill(l)}</p>)}</div>;
    default:
      return <div className="inset lab-notes">{input.lines.map((l, i) => <p key={i}>{fill(l)}</p>)}</div>;
  }
}
