import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import CheckoutNotice from './CheckoutNotice';

afterEach(cleanup);

describe('CheckoutNotice', () => {
  it('politely says checkout is unavailable when ?checkout=unavailable', () => {
    render(<CheckoutNotice checkout="unavailable" />);
    expect(screen.getByRole('status').textContent).toBe(
      'Checkout is temporarily unavailable. Please try again in a few minutes.',
    );
  });

  it('renders nothing otherwise', () => {
    for (const checkout of [undefined, '', 'other', ['unavailable', 'x']]) {
      const { container } = render(<CheckoutNotice checkout={checkout} />);
      expect(container.innerHTML).toBe('');
      cleanup();
    }
  });
});
