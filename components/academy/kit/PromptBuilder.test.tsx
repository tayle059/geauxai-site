import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import PromptBuilder from './PromptBuilder';

afterEach(cleanup);

const blocks = [
  { id: 'job', label: 'The job', text: 'Write a reminder text.' },
  { id: 'audience', label: 'Audience', text: 'Readers are existing patients.' },
  { id: 'facts', label: 'Facts to use', text: 'The appointment is Thursday at 2 pm.' },
  { id: 'tone', label: 'Tone and length', text: 'Polite and brief.' },
];
const results = [
  { requires: ['job'], output: 'WEAK: generic reminder.', note: 'Generic note.' },
  { requires: ['job', 'facts'], output: 'MID: reminder with facts.', note: 'Mid note.' },
  {
    requires: ['job', 'audience', 'facts', 'tone'],
    output: 'STRONG: full reminder.',
    note: 'Strong note.',
  },
];

const NEUTRAL = 'Pick some building blocks to see what the AI would write.';

describe('PromptBuilder', () => {
  it('shows the weak result with one block and the strong result with all required blocks', async () => {
    const user = userEvent.setup();
    render(<PromptBuilder blocks={blocks} results={results} />);

    expect(screen.getByText('Build the request')).toBeTruthy();
    expect(screen.getByText(NEUTRAL)).toBeTruthy();

    // Keyboard: Tab to the first block and press Space.
    await user.tab();
    const job = screen.getByRole('button', { name: /the job/i });
    expect(document.activeElement).toBe(job);
    await user.keyboard(' ');
    expect(job.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('WEAK: generic reminder.')).toBeTruthy();
    expect(screen.getByText('Generic note.')).toBeTruthy();

    // A block that matches no richer result keeps the weak result.
    await user.click(screen.getByRole('button', { name: /audience/i }));
    expect(screen.getByText('WEAK: generic reminder.')).toBeTruthy();

    // Most specific wins: job + facts (+ audience) gives the two-block result.
    await user.click(screen.getByRole('button', { name: /facts to use/i }));
    expect(screen.getByText('MID: reminder with facts.')).toBeTruthy();
    expect(screen.queryByText('WEAK: generic reminder.')).toBeNull();

    await user.click(screen.getByRole('button', { name: /tone and length/i }));
    expect(screen.getByText('STRONG: full reminder.')).toBeTruthy();
    expect(screen.getByText('Strong note.')).toBeTruthy();

    // Toggling a block off falls back; clearing the job leaves nothing that matches.
    await user.click(screen.getByRole('button', { name: /tone and length/i }));
    expect(screen.getByText('MID: reminder with facts.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /the job/i }));
    expect(screen.queryByText('MID: reminder with facts.')).toBeNull();
    expect(screen.getByText(NEUTRAL)).toBeTruthy();
  });

  it('breaks ties by authored order', async () => {
    const user = userEvent.setup();
    render(
      <PromptBuilder
        blocks={[
          { id: 'a', label: 'Block A', text: 'a' },
          { id: 'b', label: 'Block B', text: 'b' },
        ]}
        results={[
          { requires: ['a'], output: 'FIRST', note: 'n1' },
          { requires: ['b'], output: 'SECOND', note: 'n2' },
        ]}
      />,
    );
    await user.click(screen.getByRole('button', { name: /block b/i }));
    await user.click(screen.getByRole('button', { name: /block a/i }));
    expect(screen.getByText('FIRST')).toBeTruthy();
    expect(screen.queryByText('SECOND')).toBeNull();
  });
});
