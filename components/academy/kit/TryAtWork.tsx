'use client';

import { useEffect, useState } from 'react';
import KitCard from './KitCard';

/**
 * A real-world task for the student's own business. The "I did this" tick is remembered in this
 * browser only; if storage is blocked the box still works for the current visit.
 */
export default function TryAtWork({ id, task, tool }: { id: string; task: string; tool?: string }) {
  const key = `geaux-try:${id}`;
  const [done, setDone] = useState(false);

  // Read after mount so server and first client render match.
  useEffect(() => {
    try {
      if (window.localStorage.getItem(key) === '1') setDone(true);
    } catch {
      // Storage blocked or unavailable: start unticked.
    }
  }, [key]);

  function change(checked: boolean) {
    setDone(checked);
    try {
      if (checked) window.localStorage.setItem(key, '1');
      else window.localStorage.removeItem(key);
    } catch {
      // Storage blocked or full: keep the in-memory state.
    }
  }

  return (
    <KitCard eyebrow="Try it at work" kind="try" state={done ? 'done' : 'todo'}>
      <p className="kit-task">{task}</p>
      {tool ? <p className="kit-tool">Suggested tool: {tool}</p> : null}
      <label className="kit-check">
        <input type="checkbox" checked={done} onChange={(e) => change(e.target.checked)} />
        <span>I did this</span>
      </label>
    </KitCard>
  );
}
