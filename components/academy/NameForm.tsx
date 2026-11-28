'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';

const NAME_MAX = 80;

type State = { kind: 'idle' | 'saving' | 'saved' | 'error'; message?: string };

/** "Name on your badges": changes the account name. Badges already issued keep the name they were issued with. */
export default function NameForm({ initialName }: { initialName: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: 'idle' });

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get('name') ?? '').trim();
    if (name.length < 1 || name.length > NAME_MAX) {
      setState({ kind: 'error', message: `Enter a name between 1 and ${NAME_MAX} characters.` });
      return;
    }
    setState({ kind: 'saving' });
    try {
      const { error } = await authClient.updateUser({ name });
      if (error) {
        setState({ kind: 'error', message: 'Sorry, we couldn’t save your name. Please try again in a moment.' });
        return;
      }
      setState({ kind: 'saved', message: 'Saved. New badges will use this name.' });
      router.refresh();
    } catch {
      setState({ kind: 'error', message: 'Sorry, we couldn’t reach the server. Please check your connection and try again.' });
    }
  }

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="badge-name">Name on your badges</label>
        <span className="hint" id="badge-name-hint">
          This is the name printed on badges you earn from now on. Badges you already have keep the name they were issued with.
        </span>
        <input
          className="input"
          id="badge-name"
          name="name"
          autoComplete="name"
          defaultValue={initialName}
          required
          aria-describedby="badge-name-hint"
          {...(state.kind === 'error' ? { 'aria-invalid': true as const } : {})}
        />
      </div>
      <div>
        <button className="btn btn-secondary" type="submit" disabled={state.kind === 'saving'}>
          {state.kind === 'saving' ? 'Saving…' : 'Save name'}
        </button>
      </div>
      <div aria-live="polite">
        {state.message && <p className={`status${state.kind === 'error' ? ' is-error' : ''}`}>{state.message}</p>}
      </div>
    </form>
  );
}
