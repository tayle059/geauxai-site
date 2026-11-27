'use client';

import { useState } from 'react';
import { TEXT_LINE } from '@/lib/site';

// The number is decoded only after a tap, so it is never in the HTML that bots scrape.
const decode = (enc: string) => {
  try {
    return atob(enc).split('').reverse().join('');
  } catch {
    return '';
  }
};
const pretty = (d: string) => `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
const smsHref = (d: string) => `sms:+1${d}?&body=${encodeURIComponent('Hi Geaux AI, ')}`;

export default function TextUs({ variant = 'button', label = 'Text us' }: { variant?: 'button' | 'link'; label?: string }) {
  const [digits, setDigits] = useState('');
  const [copied, setCopied] = useState(false);
  if (!TEXT_LINE) return null;

  function reveal() {
    const d = decode(TEXT_LINE);
    if (d.length !== 10) return;
    setDigits(d);
    // On phones, go straight to the messaging app.
    if (window.matchMedia('(pointer: coarse)').matches) window.location.href = smsHref(d);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(pretty(digits));
      setCopied(true);
    } catch {
      /* clipboard blocked: the number is still shown */
    }
  }

  if (!digits) {
    return (
      <button type="button" className={variant === 'button' ? 'btn btn-secondary' : 'text-us-link'} onClick={reveal}>
        {label}
      </button>
    );
  }
  return (
    <span className="text-us-shown" aria-live="polite">
      <a href={smsHref(digits)}>{pretty(digits)}</a>
      {variant === 'button' && (
        <button type="button" className="text-us-copy" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
      )}
    </span>
  );
}

/** "Prefer to text? Text us" as one short line; renders nothing when no texting number is set. */
export function TextUsLine({ prompt = 'Prefer to text?' }: { prompt?: string }) {
  if (!TEXT_LINE) return null;
  return (
    <p className="text-us-line">
      <span>{prompt}</span> <TextUs variant="link" />
    </p>
  );
}
