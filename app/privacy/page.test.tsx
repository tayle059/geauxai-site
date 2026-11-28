import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Privacy from './page';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

const heading = () => screen.queryByRole('heading', { name: 'Accounts and course purchases' });

describe('privacy page', () => {
  it('has no academy section while hidden', () => {
    vi.stubEnv('LEARN_PUBLIC', '');
    render(<Privacy />);
    expect(heading()).toBeNull();
    expect(screen.getByRole('heading', { name: 'Who we are' })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Stripe|Bunny/);
  });

  it('has no academy section for any value but "true"', () => {
    vi.stubEnv('LEARN_PUBLIC', 'TRUE');
    render(<Privacy />);
    expect(heading()).toBeNull();
  });

  it('adds the accounts and purchases section when public', () => {
    vi.stubEnv('LEARN_PUBLIC', 'true');
    render(<Privacy />);
    expect(heading()).toBeTruthy();
    const text = document.body.textContent ?? '';
    for (const word of ['Stripe', 'Bunny Stream', 'Hostinger', 'hashed', 'Badges']) expect(text).toContain(word);
  });
});

describe('privacy page consistency', () => {
  const text = () => document.body.textContent ?? '';
  const SHARE_HIDDEN = 'We share it only with the services that run this site and our email (Hostinger), or when the law requires it.';

  it('hidden: keeps the original sharing, use and retention text unchanged', () => {
    vi.stubEnv('LEARN_PUBLIC', '');
    render(<Privacy />);
    expect(text()).toContain(SHARE_HIDDEN);
    expect(text()).not.toMatch(/Stripe|Bunny|session cookie|issue badges|tax and accounting/);
    expect(screen.getAllByRole('listitem')).toHaveLength(8); // 5 collected + 3 uses
  });

  it('public: the sharing sentence names Stripe and Bunny Stream, not the hidden-only wording', () => {
    vi.stubEnv('LEARN_PUBLIC', 'true');
    render(<Privacy />);
    expect(text()).not.toContain(SHARE_HIDDEN);
    expect(text()).toContain('(Hostinger, plus Stripe for payments and Bunny Stream for course video), or when the law requires it.');
  });

  it('public: adds a use line, a retention paragraph and the session cookie note', () => {
    vi.stubEnv('LEARN_PUBLIC', 'true');
    render(<Privacy />);
    expect(text()).toContain('To run your account, deliver courses, track your progress, grade exams and issue badges.');
    expect(text()).toContain('kept as long as tax and accounting rules require');
    expect(text()).toContain('unless we revoke it');
    expect(text()).toContain('Signing in uses a session cookie');
  });
});
