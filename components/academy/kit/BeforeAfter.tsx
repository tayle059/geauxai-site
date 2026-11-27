'use client';

import { useState } from 'react';
import KitCard from './KitCard';

export type BeforeAfterSide = { label: string; body: string };

/** Flip between a weak version and a stronger one of the same thing. */
export default function BeforeAfter({
  before,
  after,
}: {
  before: BeforeAfterSide;
  after: BeforeAfterSide;
}) {
  const [showAfter, setShowAfter] = useState(false);
  const side = showAfter ? after : before;

  return (
    <KitCard eyebrow="Before and after" kind="ba" state={showAfter ? 'after' : 'before'}>
      <button
        type="button"
        className="kit-switch"
        aria-pressed={showAfter}
        onClick={() => setShowAfter((v) => !v)}
      >
        <span className="kit-switch-track" aria-hidden="true">
          <span className="kit-switch-thumb" />
        </span>
        <span>Show the after version</span>
      </button>

      <div className="kit-ba-panel" data-side={showAfter ? 'after' : 'before'} role="status" aria-live="polite">
        <p className="kit-ba-head">
          <span className="kit-tag kit-ba-tag">{showAfter ? 'After' : 'Before'}</span>
          <strong>{side.label}</strong>
        </p>
        <p className="kit-ba-body">{side.body}</p>
      </div>
    </KitCard>
  );
}
