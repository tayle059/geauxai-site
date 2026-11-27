import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TryAtWork from './TryAtWork';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('TryAtWork', () => {
  it('shows the task and the suggested tool', () => {
    render(<TryAtWork id="t1" task="List three kinds of customer info." tool="A notebook" />);
    expect(screen.getByText('Try it at work')).toBeTruthy();
    expect(screen.getByText('List three kinds of customer info.')).toBeTruthy();
    expect(screen.getByText('Suggested tool: A notebook')).toBeTruthy();
  });

  it('omits the tool line when there is no tool', () => {
    render(<TryAtWork id="t2" task="Do the thing." />);
    expect(screen.queryByText(/suggested tool/i)).toBeNull();
  });

  it('remembers the checkbox in localStorage under geaux-try:<id>', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<TryAtWork id="t3" task="Do the thing." />);
    await user.tab();
    const box = screen.getByRole('checkbox', { name: /i did this/i }) as HTMLInputElement;
    expect(document.activeElement).toBe(box);
    expect(box.checked).toBe(false);
    await user.keyboard(' ');
    expect(box.checked).toBe(true);
    expect(window.localStorage.getItem('geaux-try:t3')).toBe('1');
    unmount();

    render(<TryAtWork id="t3" task="Do the thing." />);
    const again = (await screen.findByRole('checkbox', { name: /i did this/i })) as HTMLInputElement;
    expect(again.checked).toBe(true);
    await user.click(again);
    expect(window.localStorage.getItem('geaux-try:t3')).toBeNull();
  });

  it('survives localStorage throwing', async () => {
    const user = userEvent.setup();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    render(<TryAtWork id="t4" task="Do the thing." />);
    const box = screen.getByRole('checkbox', { name: /i did this/i }) as HTMLInputElement;
    expect(box.checked).toBe(false);
    await user.tab();
    await user.keyboard(' ');
    expect(box.checked).toBe(true);
    await user.keyboard(' ');
    expect(box.checked).toBe(false);
  });
});
