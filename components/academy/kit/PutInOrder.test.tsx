import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import PutInOrder, { seededOrder } from './PutInOrder';

afterEach(cleanup);

const steps = [
  { id: 'read', text: 'Read the draft', human: true },
  { id: 'facts', text: 'Check the facts', human: true },
  { id: 'fix', text: 'Fix any promises' },
  { id: 'send', text: 'Send it' },
];
const authored = steps.map((s) => s.text);

function currentOrder(): string[] {
  return screen.getAllByRole('listitem').map((li) => {
    const match = authored.find((t) => li.textContent?.includes(t));
    return match ?? '';
  });
}

describe('seededOrder', () => {
  it('is deterministic and never equals the authored order', () => {
    const ids = steps.map((s) => s.id);
    expect(seededOrder(ids)).toEqual(seededOrder(ids));
    expect(seededOrder(ids)).not.toEqual(ids);
    expect([...seededOrder(ids)].sort()).toEqual([...ids].sort());
    for (const n of [2, 3, 5, 8]) {
      const many = Array.from({ length: n }, (_, i) => `step-${i}`);
      expect(seededOrder(many)).not.toEqual(many);
    }
    expect(seededOrder(['only'])).toEqual(['only']);
  });
});

describe('PutInOrder', () => {
  it('reports correct only for the authored order', async () => {
    const user = userEvent.setup();
    render(<PutInOrder steps={steps} />);

    expect(screen.getByText('Put it in order')).toBeTruthy();
    expect(currentOrder()).not.toEqual(authored);
    expect(screen.getAllByText('Person checks')).toHaveLength(2);

    // The first shuffle is wrong.
    await user.click(screen.getByRole('button', { name: /check order/i }));
    expect(screen.getByText(/not quite/i)).toBeTruthy();
    expect(screen.queryByText(/that is the right order/i)).toBeNull();
    expect(screen.getAllByText('Out of place').length).toBeGreaterThan(0);

    // Reorder with the keyboard until it matches the authored order (selection sort with Move up).
    for (let target = 0; target < authored.length; target += 1) {
      let at = currentOrder().indexOf(authored[target]);
      while (at > target) {
        const up = screen.getByRole('button', { name: `Move ${authored[target]} up` });
        up.focus();
        await user.keyboard('{Enter}');
        at -= 1;
      }
    }
    expect(currentOrder()).toEqual(authored);

    // Moving cleared the stale result; checking now reports correct.
    expect(screen.queryByText(/not quite/i)).toBeNull();
    await user.click(screen.getByRole('button', { name: /check order/i }));
    expect(screen.getByText(/that is the right order/i)).toBeTruthy();
    expect(screen.queryByText('Out of place')).toBeNull();

    // Any change makes it incorrect again.
    await user.click(screen.getByRole('button', { name: 'Move Send it up' }));
    await user.click(screen.getByRole('button', { name: /check order/i }));
    expect(screen.getByText(/not quite/i)).toBeTruthy();
  });

  it('keeps the first move-up inert and keeps focus on the moved step', async () => {
    const user = userEvent.setup();
    render(<PutInOrder steps={steps} />);
    const first = currentOrder()[0];
    const up = screen.getByRole('button', { name: `Move ${first} up` });
    expect(up.getAttribute('aria-disabled')).toBe('true');
    const second = currentOrder()[1];
    const down = screen.getByRole('button', { name: `Move ${second} down` });
    down.focus();
    await user.keyboard(' ');
    expect(currentOrder()[2]).toBe(second);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: `Move ${second} down` }));
  });
});
