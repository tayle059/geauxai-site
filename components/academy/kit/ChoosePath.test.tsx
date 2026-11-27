import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import ChoosePath from './ChoosePath';

afterEach(cleanup);

const nodes = {
  draft: {
    text: 'The draft promises a 24 hour visit. What do you do?',
    choices: [
      { label: 'Leave it in', to: 'keep' },
      { label: 'Fix the line', to: 'fix' },
      { label: 'Ask the assistant', to: 'ask' },
    ],
  },
  keep: { text: 'Now you have a promise you may not keep.', outcome: 'poor' as const },
  ask: {
    text: 'The assistant is only guessing.',
    outcome: 'okay' as const,
    choices: [{ label: 'Go back and decide', to: 'draft' }],
  },
  fix: { text: 'The letter is ready.', outcome: 'good' as const },
};

describe('ChoosePath', () => {
  it('follows choices to an outcome and can restart', async () => {
    const user = userEvent.setup();
    render(<ChoosePath start="draft" nodes={nodes} />);

    expect(screen.getByText('Choose your path')).toBeTruthy();
    expect(screen.getByText(/promises a 24 hour visit/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /start over/i })).toBeNull();

    // Keyboard: Tab to the second choice and press Enter.
    await user.tab();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Fix the line' }));
    await user.keyboard('{Enter}');

    expect(screen.getByText('The letter is ready.')).toBeTruthy();
    expect(screen.getByText('Good call')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Leave it in' })).toBeNull();

    // Start over returns to the first node.
    await user.click(screen.getByRole('button', { name: /start over/i }));
    expect(screen.getByText(/promises a 24 hour visit/i)).toBeTruthy();
    expect(screen.queryByText('Good call')).toBeNull();
    expect(screen.queryByRole('button', { name: /start over/i })).toBeNull();
  });

  it('shows an outcome and choices together, and labels each outcome', async () => {
    const user = userEvent.setup();
    render(<ChoosePath start="draft" nodes={nodes} />);

    await user.click(screen.getByRole('button', { name: 'Ask the assistant' }));
    expect(screen.getByText('Works, but…')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Go back and decide' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Go back and decide' }));
    await user.click(screen.getByRole('button', { name: 'Leave it in' }));
    expect(screen.getByText('Risky')).toBeTruthy();
    expect(screen.getByRole('button', { name: /start over/i })).toBeTruthy();
  });

  it('recovers from a choice that points at a missing node', async () => {
    const user = userEvent.setup();
    render(
      <ChoosePath
        start="a"
        nodes={{ a: { text: 'Start here.', choices: [{ label: 'Go', to: 'nowhere' }] } }}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Go' }));
    expect(screen.getByText(/this step is missing/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /start over/i }));
    expect(screen.getByText('Start here.')).toBeTruthy();
  });
});
