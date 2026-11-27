'use client';

import { useEffect, useRef, useState } from 'react';
import KitCard from './KitCard';

export type PathOutcome = 'good' | 'okay' | 'poor';
export type PathNode = {
  text: string;
  choices?: { label: string; to: string }[];
  outcome?: PathOutcome;
};

const OUTCOMES: Record<PathOutcome, { label: string; glyph: string }> = {
  good: { label: 'Good call', glyph: '✓' },
  okay: { label: 'Works, but…', glyph: '~' },
  poor: { label: 'Risky', glyph: '!' },
};

type Step = { id: string; via?: string };

/**
 * A short branching scenario. The student picks, sees what happens, and can start over to try the
 * other branches. A node may carry both an outcome (feedback on the path so far) and more choices.
 */
export default function ChoosePath({
  start,
  nodes,
}: {
  start: string;
  nodes: Record<string, PathNode>;
}) {
  const [path, setPath] = useState<Step[]>([{ id: start }]);
  const nodeRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  const step = path[path.length - 1];
  const node: PathNode | undefined = nodes[step.id];

  // Choosing removes the button the student just used, so hand focus to the new step.
  useEffect(() => {
    if (moved.current) nodeRef.current?.focus();
  }, [path]);

  function choose(label: string, to: string) {
    moved.current = true;
    setPath((prev) => [...prev, { id: to, via: label }]);
  }
  function restart() {
    moved.current = true;
    setPath([{ id: start }]);
  }

  const outcome = node?.outcome ? OUTCOMES[node.outcome] : undefined;

  return (
    <KitCard eyebrow="Choose your path" kind="path">
      <div className="kit-node" ref={nodeRef} tabIndex={-1} data-outcome={node?.outcome}>
        {step.via ? (
          <p className="kit-trail">
            You chose: <strong>{step.via}</strong>
          </p>
        ) : null}
        {outcome ? (
          <p className="kit-outcome" data-outcome={node?.outcome}>
            <span aria-hidden="true" className="kit-outcome-glyph">
              {outcome.glyph}
            </span>
            <span>{outcome.label}</span>
          </p>
        ) : null}
        <p className="kit-node-text">{node ? node.text : 'This step is missing from the lesson.'}</p>
        {node?.choices?.length ? (
          <div className="kit-choices" role="group" aria-label="Your options">
            {node.choices.map((c) => (
              <button
                key={`${c.to}:${c.label}`}
                type="button"
                className="kit-choice"
                onClick={() => choose(c.label, c.to)}
              >
                {c.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {path.length > 1 ? (
        <div className="kit-actions">
          <button type="button" className="btn btn-secondary kit-btn" onClick={restart}>
            Start over
          </button>
        </div>
      ) : null}
    </KitCard>
  );
}
