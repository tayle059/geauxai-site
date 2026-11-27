import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import QuickCheck from './QuickCheck';

afterEach(cleanup);

const props = {
  question: 'What is the safest way to use the draft?',
  options: ['Send it as written', 'Read it and fix the facts', 'Only use it if it sounds sure'],
  correct: 1,
  explain: 'A confident tone is not evidence. A person confirms the facts.',
};

describe('QuickCheck', () => {
  it('shows explanation after answering, right or wrong', async () => {
    const user = userEvent.setup();
    render(<QuickCheck {...props} />);

    expect(screen.getByText('Quick check')).toBeTruthy();
    expect(screen.getByText(props.question)).toBeTruthy();
    expect(screen.queryByText(props.explain)).toBeNull();

    // Wrong answer via keyboard.
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /send it as written/i }));
    await user.keyboard('{Enter}');
    expect(screen.getByText(/not quite/i)).toBeTruthy();
    expect(screen.getByText(props.explain)).toBeTruthy();

    // Options are inert while answered.
    await user.click(screen.getByRole('button', { name: /read it and fix/i }));
    expect(screen.getByText(/not quite/i)).toBeTruthy();

    // Try again resets, moves focus to the first option, and a right answer is celebrated.
    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(screen.queryByText(props.explain)).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /send it as written/i }));
    await user.tab();
    await user.keyboard(' ');
    expect(screen.getByText(/that is right/i)).toBeTruthy();
    expect(screen.getByText(props.explain)).toBeTruthy();
    expect(screen.getByRole('button', { name: /try again/i })).toBeTruthy();
  });
});
