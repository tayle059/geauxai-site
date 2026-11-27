'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CONTACT_FORM } from '@/lib/data';

type State = { kind: 'idle' | 'sending' | 'sent' | 'error'; message?: string };

// Same-origin on the live site (/cms); the absolute URL is only for local previews.
function feedbackUrl() {
  const local = typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);
  return local ? `https://geauxai.tech${CONTACT_FORM.feedbackPath}` : CONTACT_FORM.feedbackPath;
}

function ErrorIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{ flex: 'none', marginTop: 2 }}>
      <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M8 4.5v4M8 11v.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default function ContactForm({ defaultSubject = '' }: { defaultSubject?: string }) {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const business = String(data.get('business') ?? '').trim();
    if (business) data.set('your-message', `Business: ${business}\n\n${data.get('your-message') ?? ''}`);
    data.delete('business');
    data.set('_wpcf7', String(CONTACT_FORM.formId));
    data.set('_wpcf7_version', CONTACT_FORM.version);
    data.set('_wpcf7_locale', 'en_US');
    data.set('_wpcf7_unit_tag', `wpcf7-f${CONTACT_FORM.formId}-o1`);
    data.set('_wpcf7_container_post', '0');
    setErrors({});
    setState({ kind: 'sending' });
    try {
      const res = await fetch(feedbackUrl(), { method: 'POST', body: data });
      const json = await res.json();
      if (json.status === 'mail_sent') {
        form.reset();
        setState({ kind: 'sent', message: 'Thanks, your message is on its way. We usually reply within one business day.' });
        router.push('/contact/thanks');
      } else if (json.status === 'validation_failed') {
        const map: Record<string, string> = {};
        for (const f of json.invalid_fields ?? []) map[f.field] = f.message;
        setErrors(map);
        setState({ kind: 'error', message: 'Please check the highlighted fields.' });
      } else {
        setState({ kind: 'error', message: 'Sorry, your message couldn’t be sent. Please try again in a moment.' });
      }
    } catch {
      setState({ kind: 'error', message: 'Sorry, your message couldn’t be sent. Please check your connection and try again.' });
    }
  }

  const field = (name: string, hint?: string) =>
    errors[name] ? { 'aria-invalid': true, 'aria-describedby': [hint, `${name}-error`].filter(Boolean).join(' ') } : hint ? { 'aria-describedby': hint } : {};
  const err = (name: string) =>
    errors[name] ? <p className="error" id={`${name}-error`}><ErrorIcon />{errors[name]}</p> : null;

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="your-name">Your name</label>
        <input className="input" id="your-name" name="your-name" autoComplete="name" required {...field('your-name')} />
        {err('your-name')}
      </div>
      <div className="field">
        <label htmlFor="your-email">Email</label>
        <input className="input" id="your-email" name="your-email" type="email" autoComplete="email" required {...field('your-email')} />
        {err('your-email')}
      </div>
      <div className="field">
        <label htmlFor="business">Business name <span className="muted">(optional)</span></label>
        <input className="input" id="business" name="business" autoComplete="organization" />
      </div>
      <div className="field">
        <label htmlFor="your-subject">Subject</label>
        <input className="input" id="your-subject" name="your-subject" defaultValue={defaultSubject} required {...field('your-subject')} />
        {err('your-subject')}
      </div>
      <div className="field">
        <label htmlFor="your-message">What task would you like to improve?</label>
        <span className="hint" id="msg-hint">A general example is fine. Please leave out customer details.</span>
        <textarea className="textarea" id="your-message" name="your-message" required {...field('your-message', 'msg-hint')} />
        {err('your-message')}
      </div>
      <div className="honeypot" aria-hidden="true">
        <label htmlFor={CONTACT_FORM.honeypot}>Leave this empty</label>
        <input id={CONTACT_FORM.honeypot} name={CONTACT_FORM.honeypot} tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>
      <div>
        <button className="btn btn-primary" type="submit" disabled={state.kind === 'sending'}>
          {state.kind === 'sending' ? 'Sending…' : 'Send message'}
        </button>
        <p className="muted" style={{ marginTop: 'var(--space-2)', fontSize: 'var(--text-small)' }}>We only use your details to reply to you. See our <Link href="/privacy">privacy policy</Link>.</p>
      </div>
      <div aria-live="polite">
        {state.message && <p className={`status${state.kind === 'error' ? ' is-error' : ''}`}>{state.message}</p>}
      </div>
    </form>
  );
}
