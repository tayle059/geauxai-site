import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import BeforeAfter from './BeforeAfter';

afterEach(cleanup);

describe('BeforeAfter', () => {
  it('toggles aria-pressed and content', async () => {
    const user = userEvent.setup();
    render(
      <BeforeAfter
        before={{ label: 'Thin request', body: 'Write a post about king cakes.' }}
        after={{ label: 'Clear request', body: 'Write a three-sentence post for Bayou Bakery.' }}
      />,
    );
    expect(screen.getByText('Before and after')).toBeTruthy();

    const toggle = screen.getByRole('button', { name: /after/i });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText('Thin request')).toBeTruthy();
    expect(screen.getByText('Write a post about king cakes.')).toBeTruthy();
    expect(screen.queryByText('Clear request')).toBeNull();

    await user.tab();
    expect(document.activeElement).toBe(toggle);
    await user.keyboard('{Enter}');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Clear request')).toBeTruthy();
    expect(screen.getByText('Write a three-sentence post for Bayou Bakery.')).toBeTruthy();
    expect(screen.queryByText('Thin request')).toBeNull();

    await user.keyboard(' ');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText('Thin request')).toBeTruthy();
  });
});
