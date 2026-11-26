'use client';
import { useState } from 'react';
import Link from 'next/link';
import { WORKSHOP_GROUPS, WORKSHOPS, type WorkshopGroup } from '@/lib/site';
import { Check } from './Blocks';

type Filter = 'all' | WorkshopGroup;

export default function WorkshopPicker() {
  const [filter, setFilter] = useState<Filter>('all');
  const shown = filter === 'all' ? WORKSHOPS : WORKSHOPS.filter((w) => w.group === filter);
  const groupName = (id: WorkshopGroup) => WORKSHOP_GROUPS.find((g) => g.id === id)?.name ?? '';
  const options: { id: Filter; name: string }[] = [{ id: 'all', name: `All ${WORKSHOPS.length}` }, ...WORKSHOP_GROUPS];

  return (
    <div>
      <div className="picker" role="group" aria-label="Filter workshops by topic">
        {options.map((o) => (
          <button key={o.id} type="button" aria-pressed={o.id === filter} onClick={() => setFilter(o.id)}>
            {o.name}
          </button>
        ))}
      </div>
      <p className="muted" aria-live="polite" style={{ marginBottom: 'var(--space-3)' }}>
        Showing {shown.length} {shown.length === 1 ? 'workshop' : 'workshops'}. Each runs 90 minutes for up to five people.
      </p>
      <ul className="grid grid-3" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {shown.map((w) => (
          <li key={w.id} className="card">
            <span className="tab">{groupName(w.group)}</span>
            <h3>{w.name}</h3>
            <p>{w.summary}</p>
            <ul className="checklist" aria-label="You leave with">
              <li><Check /><span><strong>You leave with:</strong> {w.leaveWith}</span></li>
            </ul>
            <Link className="card-link" href={`/contact?service=workshop&workshop=${w.id}`}>
              Ask about this workshop
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
