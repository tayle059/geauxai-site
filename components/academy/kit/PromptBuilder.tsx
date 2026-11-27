'use client';

import { useState } from 'react';
import KitCard from './KitCard';

export type PromptBlock = { id: string; label: string; text: string };
export type PromptResult = { requires: string[]; output: string; note: string };

const NEUTRAL = 'Pick some building blocks to see what the AI would write.';

/** Most specific wins: among results whose `requires` are all selected, the one with the most
 *  requirements. Ties go to the first in authored order. */
export function pickResult(results: PromptResult[], selected: ReadonlySet<string>): PromptResult | null {
  let best: PromptResult | null = null;
  for (const r of results) {
    if (!r.requires.every((id) => selected.has(id))) continue;
    if (best === null || r.requires.length > best.requires.length) best = r;
  }
  return best;
}

/**
 * Assemble a request from building blocks and see a pre-written example of what an AI would
 * return. Nothing is sent anywhere: results are fixed text written by the course author.
 */
export default function PromptBuilder({
  blocks,
  results,
}: {
  blocks: PromptBlock[];
  results: PromptResult[];
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const set = new Set(selected);
  const chosen = blocks.filter((b) => set.has(b.id));
  const result = pickResult(results, set);

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <KitCard eyebrow="Build the request" kind="builder">
      <p className="kit-hint">Tap the pieces you want to include. Each one adds a line to your request.</p>

      <div className="kit-blocks" role="group" aria-label="Building blocks">
        {blocks.map((b) => (
          <button
            key={b.id}
            type="button"
            className="kit-block"
            aria-pressed={set.has(b.id)}
            onClick={() => toggle(b.id)}
          >
            <span className="kit-block-mark" aria-hidden="true">
              {set.has(b.id) ? '✓' : '+'}
            </span>
            <span>{b.label}</span>
          </button>
        ))}
      </div>

      <div className="kit-panel">
        <p className="kit-panel-label">Your request</p>
        {chosen.length ? (
          <div className="kit-request">
            {chosen.map((b) => (
              <p key={b.id}>{b.text}</p>
            ))}
          </div>
        ) : (
          <p className="kit-empty">Nothing yet.</p>
        )}
      </div>

      <div className="kit-panel kit-panel-result" role="status" aria-live="polite">
        <p className="kit-panel-label">What the AI would write</p>
        {result ? (
          <>
            <blockquote className="kit-output">{result.output}</blockquote>
            <p className="kit-note-text">{result.note}</p>
          </>
        ) : (
          <p className="kit-empty">{NEUTRAL}</p>
        )}
      </div>
    </KitCard>
  );
}
