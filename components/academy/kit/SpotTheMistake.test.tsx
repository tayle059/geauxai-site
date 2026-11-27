import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import SpotTheMistake from './SpotTheMistake';

afterEach(cleanup);

const lines = [
  { text: 'Hi Mr. Landry,' },
  { text: 'Your faucet arrives Tuesday.', mistake: 'The assistant cannot know the ship date.' },
  { text: 'It costs $84.50.', mistake: 'Prices come from your price list.' },
];

describe('SpotTheMistake', () => {
  it('reveals feedback and counts finds', async () => {
    const user = userEvent.setup();
    render(<SpotTheMistake title="Spot the slip" lines={lines} />);

    expect(screen.getByText('Spot the mistake')).toBeTruthy();
    expect(screen.getByText('Spot the slip')).toBeTruthy();
    expect(screen.getByText(/found 0 of 2/i)).toBeTruthy();

    // Tab to the first line (no mistake): gentle note, count unchanged.
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /hi mr\. landry/i }));
    await user.keyboard('{Enter}');
    expect(screen.getByText('Looks fine — keep looking.')).toBeTruthy();
    expect(screen.getByText(/found 0 of 2/i)).toBeTruthy();

    // Enter on a mistake line reveals the explanation and counts it.
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByText('The assistant cannot know the ship date.')).toBeTruthy();
    expect(screen.getByText(/found 1 of 2/i)).toBeTruthy();
    expect(screen.queryByText('Looks fine — keep looking.')).toBeNull();

    // Space works too, and re-pressing a found line does not double count.
    await user.tab();
    await user.keyboard(' ');
    expect(screen.getByText('Prices come from your price list.')).toBeTruthy();
    expect(screen.getByText(/found 2 of 2/i)).toBeTruthy();
    await user.keyboard(' ');
    expect(screen.getByText(/found 2 of 2/i)).toBeTruthy();
  });
});
