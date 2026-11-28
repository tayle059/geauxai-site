'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';

/** Ends the session and returns to the public home page (the academy's own pages may be hidden). */
export default function SignOutButton() {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'working' | 'error'>('idle');

  async function onClick() {
    setState('working');
    try {
      const { error } = await authClient.signOut();
      if (error) throw new Error('sign-out failed');
      router.push('/');
      router.refresh();
    } catch {
      setState('error');
    }
  }

  return (
    <div className="account-signout">
      <button type="button" className="btn btn-secondary" onClick={onClick} disabled={state === 'working'}>
        {state === 'working' ? 'Signing out…' : 'Sign out'}
      </button>
      <div aria-live="polite">
        {state === 'error' && <p className="status is-error">Sorry, we couldn’t sign you out. Please try again.</p>}
      </div>
    </div>
  );
}
