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
