'use client';
import { useState } from 'react';
import { EXAMPLES } from '@/lib/site';
import { ExampleCard } from './Blocks';

export default function ExamplePicker() {
  const [active, setActive] = useState(EXAMPLES[0].id);
  const current = EXAMPLES.find((e) => e.id === active) ?? EXAMPLES[0];
  return (
    <div>
      <div className="picker" role="group" aria-label="Choose a sample task">
        {EXAMPLES.map((e) => (
          <button key={e.id} type="button" aria-pressed={e.id === active} onClick={() => setActive(e.id)}>
            {e.title}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <ExampleCard e={current} />
      </div>
    </div>
  );
}
