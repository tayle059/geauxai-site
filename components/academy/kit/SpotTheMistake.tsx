'use client';

import { useId, useState } from 'react';
import KitCard from './KitCard';

export type SpotLine = { text: string; mistake?: string };

/**
 * Read a short piece of writing and find what is wrong with it. Every line is a real button, so it
 * works with a mouse, a finger, or Tab then Enter/Space. Practice only: nothing is stored or sent.
 */
export default function SpotTheMistake({ title, lines }: { title: string; lines: SpotLine[] }) {
  /** Indexes of lines the student has tried, in the order tried. */
  const [tried, setTried] = useState<number[]>([]);
  const [last, setLast] = useState<number | null>(null);
  const uid = useId();

  const total = lines.filter((l) => l.mistake).length;
  const found = tried.filter((i) => lines[i]?.mistake).length;
  const lastLine = last === null ? undefined : lines[last];

  function pick(index: number) {
    setLast(index);
    setTried((prev) => (prev.includes(index) ? prev : [...prev, index]));
  }

  return (
    <KitCard eyebrow="Spot the mistake" kind="spot">
      <p className="kit-title">{title}</p>
      <p className="kit-hint">Tap or press Enter on any line you think is a problem.</p>

      <ol className="kit-list kit-lines" role="list">
        {lines.map((line, i) => {
          const isTried = tried.includes(i);
          const isFound = isTried && Boolean(line.mistake);
          const state = isFound ? 'found' : isTried ? 'clear' : 'open';
          const explainId = `${uid}-${i}-explain`;
          return (
            <li key={i} data-state={state}>
              <button
                type="button"
                className="kit-line"
                data-state={state}
                aria-describedby={isFound ? explainId : undefined}
                onClick={() => pick(i)}
              >
                <span className="kit-line-text">{line.text}</span>
                {isFound ? <span className="kit-tag kit-tag-bad">Mistake found</span> : null}
                {state === 'clear' ? <span className="kit-tag kit-tag-quiet">Checked</span> : null}
              </button>
              {isFound ? (
                <p className="kit-explain" id={explainId}>
                  {line.mistake}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>

      <div className="kit-status" role="status" aria-live="polite">
        <span className="kit-count">
          Found {found} of {total}
        </span>
        {lastLine && !lastLine.mistake ? (
          <span className="kit-note">Looks fine — keep looking.</span>
        ) : null}
        {lastLine?.mistake ? <span className="sr-only">Mistake found. {lastLine.mistake}</span> : null}
        {total > 0 && found === total ? (
          <span className="kit-note kit-note-good">You caught them all.</span>
        ) : null}
      </div>
    </KitCard>
  );
}
