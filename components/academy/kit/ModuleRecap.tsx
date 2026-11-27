'use client';

import KitCard from './KitCard';

/** The few things to remember from a module. */
export default function ModuleRecap({ points }: { points: string[] }) {
  return (
    <KitCard eyebrow="Module recap" kind="recap">
      <ul className="kit-list kit-points" role="list">
        {points.map((p, i) => (
          <li key={i}>
            <span className="kit-recap-mark" aria-hidden="true">
              ✓
            </span>
            <span>{p}</span>
          </li>
        ))}
      </ul>
    </KitCard>
  );
}
