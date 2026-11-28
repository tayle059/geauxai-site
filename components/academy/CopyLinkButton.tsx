'use client';

import { useEffect, useRef, useState } from 'react';

type State = 'idle' | 'copied' | 'failed';

/** Shows the badge link next to a "Copy link" button; falls back to a visible message if the clipboard is blocked. */
export default function CopyLinkButton({ url }: { url: string }) {
  const [state, setState] = useState<State>('idle');
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    clearTimeout(timer.current);
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(url);
      setState('copied');
    } catch {
      setState('failed');
      input.current?.select(); // the link is already selected for a manual copy
    }
    timer.current = setTimeout(() => setState('idle'), 4000);
  }

  return (
    <div className="badge-copy">
      <label className="sr-only" htmlFor="badge-link">
        Badge link
      </label>
      <input
        id="badge-link"
        ref={input}
        className="badge-copy-input"
        type="text"
        readOnly
        value={url}
        onFocus={(event) => event.currentTarget.select()}
      />
      <button type="button" className="btn btn-secondary" onClick={copy}>
        {state === 'copied' ? 'Copied' : 'Copy link'}
      </button>
      <p role="status" className="badge-copy-status">
        {state === 'copied' ? 'Copied' : state === 'failed' ? "Couldn't copy automatically. Select the link and copy it." : ''}
      </p>
    </div>
  );
}
