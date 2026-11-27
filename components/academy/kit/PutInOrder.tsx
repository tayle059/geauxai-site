'use client';

import { useEffect, useRef, useState } from 'react';
import KitCard from './KitCard';

export type OrderStep = { id: string; text: string; human?: boolean };

/** Small string hash (FNV-1a) used to seed the shuffle. */
function hash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Tiny seeded PRNG (mulberry32). Returns numbers in [0, 1). */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A fixed shuffle of the ids, seeded from the ids themselves so the server and the browser agree
 * and every student sees the same starting order. Never equals the authored order when there are
 * two or more distinct steps.
 */
export function seededOrder(ids: string[]): string[] {
  const out = [...ids];
  const rand = mulberry32(hash(ids.join('\u0000')));
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  if (out.length >= 2 && out.every((id, i) => id === ids[i])) {
    out.push(out.shift() as string); // rotate by one: guaranteed different for distinct ids
  }
  return out;
}

type Focus = { id: string; dir: 'up' | 'down' };

/**
 * Put the steps of a process in the right order using Move up / Move down buttons (no drag
 * needed), then check. Steps marked `human` are the ones a person must do, not the AI.
 */
export default function PutInOrder({ steps }: { steps: OrderStep[] }) {
  const byId = new Map(steps.map((s) => [s.id, s]));
  const authored = steps.map((s) => s.id);
  const [order, setOrder] = useState<string[]>(() => seededOrder(authored));
  const [checked, setChecked] = useState(false);
  const [focusReq, setFocusReq] = useState<Focus | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement | null>());

  // Reordering can drop focus; put it back on the button the student just used.
  useEffect(() => {
    if (focusReq) buttons.current.get(`${focusReq.id}:${focusReq.dir}`)?.focus();
  }, [order, focusReq]);

  function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    setOrder(next);
    setChecked(false);
    setFocusReq({ id: order[index], dir: delta < 0 ? 'up' : 'down' });
  }

  const wrong = new Set(order.filter((id, i) => id !== authored[i]));
  const allRight = wrong.size === 0;
  const hasHuman = steps.some((s) => s.human);

  return (
    <KitCard eyebrow="Put it in order" kind="order">
      <p className="kit-hint">
        Put these steps in the order you would do them. Use the Up and Down buttons, then check.
      </p>

      <ol className="kit-list kit-steps" role="list">
        {order.map((id, i) => {
          const step = byId.get(id);
          if (!step) return null;
          const state = checked ? (wrong.has(id) ? 'wrong' : 'right') : 'open';
          const atTop = i === 0;
          const atBottom = i === order.length - 1;
          return (
            <li key={id} className="kit-step" data-state={state}>
              <span className="kit-step-num" aria-hidden="true">
                {i + 1}
              </span>
              <span className="kit-step-body">
                <span className="kit-step-text">{step.text}</span>
                {step.human ? <span className="kit-tag kit-tag-person">Person checks</span> : null}
                {state === 'wrong' ? <span className="kit-tag kit-tag-bad">Out of place</span> : null}
              </span>
              <span className="kit-step-moves">
                <button
                  type="button"
                  className="kit-move"
                  aria-label={`Move ${step.text} up`}
                  aria-disabled={atTop}
                  ref={(el) => {
                    buttons.current.set(`${id}:up`, el);
                  }}
                  onClick={() => move(i, -1)}
                >
                  <span aria-hidden="true">↑</span> Up
                </button>
                <button
                  type="button"
                  className="kit-move"
                  aria-label={`Move ${step.text} down`}
                  aria-disabled={atBottom}
                  ref={(el) => {
                    buttons.current.set(`${id}:down`, el);
                  }}
                  onClick={() => move(i, 1)}
                >
                  <span aria-hidden="true">↓</span> Down
                </button>
              </span>
            </li>
          );
        })}
      </ol>

      {hasHuman ? (
        <p className="kit-legend">Steps tagged “Person checks” need a person, not the AI.</p>
      ) : null}

      <div className="kit-actions">
        <button type="button" className="btn btn-primary kit-btn" onClick={() => setChecked(true)}>
          Check order
        </button>
      </div>

      <div className="kit-status" role="status" aria-live="polite">
        {checked ? (
          allRight ? (
            <p className="kit-verdict" data-state="right">
              <span aria-hidden="true">✓ </span>That is the right order.
            </p>
          ) : (
            <p className="kit-verdict" data-state="wrong">
              Not quite. {wrong.size} {wrong.size === 1 ? 'step is' : 'steps are'} out of place. Move{' '}
              {wrong.size === 1 ? 'it' : 'them'} and check again.
            </p>
          )
        ) : null}
      </div>
    </KitCard>
  );
}
