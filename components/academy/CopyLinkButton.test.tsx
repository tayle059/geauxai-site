import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CopyLinkButton from './CopyLinkButton';

const URL_TO_COPY = 'https://geauxaiacademy.com/badges/AbCdEfGhIjKlMnOpQrStUv';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('CopyLinkButton', () => {
  it('copies the link and shows a visible Copied state', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    render(<CopyLinkButton url={URL_TO_COPY} />);
    await user.click(screen.getByRole('button', { name: /copy link/i }));
    expect(writeText).toHaveBeenCalledWith(URL_TO_COPY);
    await waitFor(() => expect(screen.getByRole('button', { name: /copied/i })).toBeTruthy());
    expect(screen.getByRole('status').textContent).toMatch(/copied/i);
  });

  it('shows a helpful message instead of throwing when the clipboard is blocked', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    render(<CopyLinkButton url={URL_TO_COPY} />);
    await user.click(screen.getByRole('button', { name: /copy link/i }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/couldn.t copy/i));
    // The link is still on the page to copy by hand.
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe(URL_TO_COPY);
  });

  it('survives a browser with no clipboard API', async () => {
    const user = userEvent.setup();
    const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    try {
      render(<CopyLinkButton url={URL_TO_COPY} />);
      await user.click(screen.getByRole('button', { name: /copy link/i }));
      await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/couldn.t copy/i));
    } finally {
      if (original) Object.defineProperty(navigator, 'clipboard', original);
    }
  });
});
