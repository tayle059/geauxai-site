'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  BIZ_PLACEHOLDER, EXAMPLE_GROUPS, NELA_EXAMPLES, TONES, TOWN_DEFAULT,
  type Block, type Channel, type ExampleGroup, type Input, type Tone,
} from '@/lib/nela-examples';
import { Check } from './Blocks';
import { prefersReducedMotion } from './useTypewriter';

type Unit = { bad: boolean; text: string };

const strip = (s: string) => s.replace(/^!!/, '');
const isBad = (s: string) => s.startsWith('!!');
const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const NOUN: Record<string, string> = { table: 'row', list: 'line', quiz: 'question', ticket: 'line', week: 'day', sign: 'rule' };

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
  const bizName = biz.trim() || BIZ_PLACEHOLDER;
  const fill = (s: string) => s.replaceAll('{biz}', bizName).replaceAll('{town}', town.trim() || TOWN_DEFAULT);

  const isMessage = ex.output.kind === 'message';
  const key = isMessage ? `${ex.id}:${tone}` : ex.id;

  // Flatten the output into clickable units in render order, remembering where each block starts.
  const units: Unit[] = [];
  const blockStart: number[] = [];
  let unitNoun = 'sentence';
  const add = (raw: string, text: string, noun: string) => {
    units.push({ bad: isBad(raw), text });
    if (isBad(raw)) unitNoun = noun;
  };
  if (ex.output.kind === 'message') {
    for (const s of ex.output.tones[tone]) add(s, fill(strip(s)), 'sentence');
  } else {
    ex.output.blocks.forEach((b, bi) => {
      blockStart[bi] = units.length;
      const noun = NOUN[b.type];
      if (b.type === 'table') for (const r of b.rows) add(r[0], r.map((c, i) => fill(i ? c : strip(c))).join(' · '), noun);
      if (b.type === 'list') for (const it of b.items) add(it, fill(strip(it)), noun);
      if (b.type === 'quiz') b.questions.forEach((qq, qi) =>
        add(qq.q, `${qi + 1}. ${fill(strip(qq.q))} ${qq.options.map((o, oi) => `${LETTERS[oi]}) ${o}`).join(', ')}`, noun));
      if (b.type === 'ticket') for (const s of b.sections) for (const [l, v] of s.rows) add(l, `${s.title}: ${strip(l)}, ${v}`, noun);
      if (b.type === 'week') for (const d of b.days) add(d.day, `${strip(d.day)}: ${d.slots.map(([c, j]) => `${c}, ${j}`).join('; ')}`, noun);
      if (b.type === 'sign') for (const [en, es] of b.rules) add(en, `${strip(en)} / ${es}`, noun);
    });
  }
  const fullText = units.map((u) => u.text).join(' ');

  // ── animation: type a message, or reveal units one by one ──
  const cardRef = useRef<HTMLElement>(null);
  const targetRef = useRef(0);
  targetRef.current = isMessage ? fullText.length : units.length;
  const [visible, setVisible] = useState(false);
  // Progress is tagged with the example it belongs to, so switching never flashes the old state.
  const [anim, setAnim] = useState({ key: '', n: 0 });
  const count = anim.key === key ? anim.n : 0;

  // Deep link: /examples?example=<id>#try opens that example.
  useEffect(() => {
    const want = new URLSearchParams(window.location.search).get('example');
    const match = NELA_EXAMPLES.find((e) => e.id === want);
    if (match) { setGroup(match.group); setId(match.id); }
  }, []);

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
    const step = isMessage ? 22 : 340;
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

  function pick(i: number) {
    if (solved || !done) return;
    if (units[i].bad) setSpot({ ...spot, found: true });
    else if (!wrong.includes(i)) setSpot({ ...spot, wrong: [...wrong, i] });
  }

  function chooseGroup(g: ExampleGroup) {
    setGroup(g);
    setId(NELA_EXAMPLES.find((e) => e.group === g)!.id);
  }

  // A clickable unit: hidden until revealed, then a button visitors can pick.
  // Called as a plain function (not a component) so buttons keep their identity between renders.
  function unit(i: number, className: string, children: ReactNode) {
    if (i >= count) return null;
    const cls = ['unit', className, wrong.includes(i) && 'is-ok', units[i].bad && solved && 'is-bad'].filter(Boolean).join(' ');
    const label = `${units[i].text}${wrong.includes(i) ? ' (checks out)' : ''}${units[i].bad && solved ? ' (needs fixing)' : ''}`;
    return (
      <button key={`u${i}`} type="button" className={cls} onClick={() => pick(i)} disabled={!done || solved || wrong.includes(i)} aria-label={label}>
        {children}
      </button>
    );
  }

  const status = !visible || count === 0 ? 'Getting ready' : done ? (isMessage ? 'Draft ready' : 'Done') : ex.working;

  // ── output blocks ──
  function renderBlock(b: Block, bi: number) {
    const s = blockStart[bi];
    switch (b.type) {
      case 'stats':
        return done ? (
          <dl key={bi} className="lab-stats">
            {b.items.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{fill(v)}</dd></div>)}
          </dl>
        ) : null;
      case 'bars': {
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
      case 'table':
        return (
          <div key={bi} className="lab-out-block">
            {b.title && <p className="lab-out-title">{fill(b.title)}</p>}
            <div className="lab-grid-wrap">
              <div className="lab-grid" style={{ '--cols': b.columns.length } as CSSProperties}>
                <div className="lab-grid-head" aria-hidden="true">{b.columns.map((c) => <span key={c}>{c}</span>)}</div>
                {b.rows.map((r, ri) => unit(s + ri, 'lab-grid-row',
                  r.map((c, ci) => <span key={ci} data-label={b.columns[ci]}>{fill(ci ? c : strip(c))}</span>)))}
              </div>
            </div>
          </div>
        );
      case 'list':
        return (
          <div key={bi} className="lab-out-block">
            {b.title && <p className="lab-out-title">{fill(b.title)}</p>}
            <ul className="lab-list">
              {b.items.map((it, ii) => (s + ii < count ? <li key={ii}>{unit(s + ii, '', fill(strip(it)))}</li> : null))}
            </ul>
          </div>
        );
      case 'ticket': {
        let r = s;
        return (
          <div key={bi} className="ticket">
            <div className="ticket-head">
              <p className="ticket-title">{fill(b.title)}</p>
              <dl className="ticket-meta">{b.meta.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>
            </div>
            {b.sections.map((sec) => (
              <div key={sec.title} className="ticket-sec">
                <p className="ticket-sec-title">{sec.title}</p>
                {sec.rows.map(([l, v]) => unit(r++, 'ticket-row', <><span>{strip(l)}</span><span>{v}</span></>))}
              </div>
            ))}
          </div>
        );
      }
      case 'week':
        return (
          <div key={bi} className="lab-out-block">
            <p className="lab-out-title">{fill(b.title)}</p>
            <div className="week-grid">
              {b.days.map((d, di) => unit(s + di, 'week-day', <>
                <span className="week-name">{strip(d.day)}</span>
                {d.slots.map(([c, j]) => <span key={c} className="week-slot"><b>{c}</b>{j}</span>)}
              </>))}
            </div>
          </div>
        );
      case 'sign':
        return (
          <div key={bi} className="sign">
            <div className="sign-head"><p className="sign-title">{b.title}</p><p className="sign-sub">{b.subtitle}</p></div>
            <ol className="sign-rules">
              {b.rules.map(([en, es], ri) => (s + ri < count ? (
                <li key={ri}>
                  {unit(s + ri, 'sign-rule', <>
                    <span className="sign-num" aria-hidden="true">{ri + 1}</span>
                    <span className="sign-en">{strip(en)}</span>
                    <span className="sign-es">{es}</span>
                  </>)}
                </li>
              ) : null))}
            </ol>
          </div>
        );
      case 'quiz':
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
              {b.questions.map((qq, qi) => (s + qi < count ? (
                <li key={qi}>
                  {unit(s + qi, 'quiz-q', <>
                    <span className="quiz-num" aria-hidden="true">{qi + 1}</span>
                    <span className="quiz-text">{fill(strip(qq.q))}</span>
                    <span className="quiz-opts">
                      {qq.options.map((o, oi) => <span key={oi} className="quiz-opt"><i aria-hidden="true">{LETTERS[oi]}</i>{o}</span>)}
                    </span>
                  </>)}
                </li>
              ) : null))}
            </ol>
            {done && <p className="quiz-foot">{b.footer}</p>}
          </div>
        );
    }
  }

  // ── message drafts, shown where they'd actually go ──
  function renderMessage(channel: Channel) {
    const body = (
      <p className="lab-draft">
        {done ? units.map((u, i) => (
          <span key={i}>
            <button type="button" className={['seg', wrong.includes(i) && 'is-ok', u.bad && solved && 'is-bad'].filter(Boolean).join(' ')}
              onClick={() => pick(i)} disabled={solved || wrong.includes(i)}
              aria-label={`${u.text}${wrong.includes(i) ? ' (checks out)' : ''}${u.bad && solved ? ' (needs fixing)' : ''}`}>{u.text}</button>{' '}
          </span>
        )) : (
          <>
            <span className="sr-only">{fullText}</span>
            <span aria-hidden="true">{fullText.slice(0, count)}<span className="caret" /></span>
          </>
        )}
      </p>
    );
    if (channel.type === 'text') {
      return (
        <div className="msg-phone">
          <div className="msg-to"><span>To:</span> {channel.to}</div>
          <div className="msg-thread"><div className="msg-bubble">{body}</div></div>
          <div className="msg-compose" aria-hidden="true"><span>Text message</span><i>↑</i></div>
        </div>
      );
    }
    if (channel.type === 'email') {
      return (
        <div className="msg-email">
          <div className="em-row"><span>To</span>{channel.to}</div>
          <div className="em-row"><span>Subject</span><b>{channel.subject}</b></div>
          <div className="em-body">{body}<p className="em-sign">{bizName}</p></div>
        </div>
      );
    }
    return (
      <div className="msg-post">
        <div className="post-head">
          <span className="post-avatar" aria-hidden="true">{bizName.charAt(0).toUpperCase()}</span>
          <div><b>{bizName}</b><span>Just now · Public</span></div>
        </div>
        <div className="post-body">{body}</div>
        <div className="post-photo" aria-hidden="true"><span>＋ Add your photo of this week’s boil</span></div>
        <div className="post-actions" aria-hidden="true"><span>Like</span><span>Comment</span><span>Share</span></div>
      </div>
    );
  }

  return (
    <div className="lab" id="try">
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
              {ex.output.kind === 'message' ? renderMessage(ex.output.channel) : (
                <div className="inset draft-box lab-output">
                  {!done && <span className="sr-only">{fullText}</span>}
                  {ex.output.blocks.map(renderBlock)}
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
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSpot({ ...spot, revealed: true })}>Show me</button>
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

function Stars({ n }: { n: number }) {
  return <span className="stars" aria-label={`${n} out of 5 stars`}>{'★★★★★'.slice(0, n)}<span className="stars-off">{'★★★★★'.slice(n)}</span></span>;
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
    case 'cards':
      return (
        <div className="lab-cards">
          {input.cards.map((c) => (
            <div key={c.title} className="quote-card">
              <div className="quote-top"><b>{c.title}</b><span>{c.tag}</span></div>
              <p className="quote-price">{c.lines[0]}</p>
              {c.lines.slice(1).map((l) => <p key={l} className="quote-line">{l}</p>)}
            </div>
          ))}
        </div>
      );
    case 'reviews':
      return (
        <div className="lab-reviews">
          <p className="reviews-summary">{input.summary}</p>
          {input.reviews.map((r) => (
            <div key={r.name} className="review">
              <div className="review-top"><span className="review-avatar" aria-hidden="true">{r.name.charAt(0)}</span><b>{r.name}</b><Stars n={r.stars} /></div>
              <p>{r.text}</p>
            </div>
          ))}
        </div>
      );
    case 'recipe':
      return (
        <div className="recipe-card">
          <p className="recipe-title">{input.title}</p>
          <p className="recipe-sub">{input.subtitle}</p>
          {input.lines.map((l, i) => <p key={i} className="recipe-line">{l}</p>)}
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
      return (
        <div className="inset lab-doc">
          {input.title && <p className="doc-title">{input.title}</p>}
          {input.lines.map((l, i) => {
            const m = l.match(/^(§[\d.]+ [^.]+\.)(.*)$/);
            return <p key={i}>{m ? <><b>{m[1]}</b>{m[2]}</> : fill(l)}</p>;
          })}
          {input.footer && <p className="doc-foot">{input.footer}</p>}
        </div>
      );
    default:
      return <div className="lab-notes">{input.lines.map((l, i) => <p key={i}>{fill(l)}</p>)}</div>;
  }
}
