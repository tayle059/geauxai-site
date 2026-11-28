import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  updateUser: vi.fn(),
  signOut: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  compCourse: vi.fn(),
  revokeBadgeAction: vi.fn(),
  lookupBadgeForRevoke: vi.fn(),
}));

vi.mock('@/lib/auth-client', () => ({ authClient: { updateUser: mocks.updateUser, signOut: mocks.signOut } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }) }));
vi.mock('@/lib/learn/admin-actions', () => ({
  compCourse: mocks.compCourse,
  revokeBadgeAction: mocks.revokeBadgeAction,
  lookupBadgeForRevoke: mocks.lookupBadgeForRevoke,
}));

import { CompForm, RevokeBadgeForm } from './AdminForms';
import NameForm from './NameForm';
import PurchasedNotice from './PurchasedNotice';
import SignOutButton from './SignOutButton';

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('PurchasedNotice', () => {
  const course = { slug: 'ai-basics', title: 'AI Basics' };

  it('welcomes the buyer once they have access, with a link to start', () => {
    render(<PurchasedNotice course={course} enrolled />);
    expect(screen.getByRole('status').textContent).toContain('You’re enrolled in AI Basics.');
    expect(screen.getByRole('link', { name: /Start learning/ }).getAttribute('href')).toBe('/learn/ai-basics');
  });

  it('says the payment is being confirmed, with a refresh link, while the webhook has not run yet', () => {
    render(<PurchasedNotice course={course} enrolled={false} />);
    expect(screen.getByRole('status').textContent).toContain('Your payment is being confirmed. This page updates automatically.');
    expect(screen.getByRole('link', { name: 'Refresh' }).getAttribute('href')).toBe('/account?purchased=ai-basics');
  });

  describe('while pending', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('refreshes the page every 3 seconds, at most 10 times', () => {
      render(<PurchasedNotice course={course} enrolled={false} />);
      expect(mocks.refresh).not.toHaveBeenCalled();
      vi.advanceTimersByTime(2999);
      expect(mocks.refresh).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(mocks.refresh).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(27_000);
      expect(mocks.refresh).toHaveBeenCalledTimes(10);
      vi.advanceTimersByTime(60_000);
      expect(mocks.refresh).toHaveBeenCalledTimes(10);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('cleans up its timer when the notice goes away', () => {
      const cleared = vi.spyOn(globalThis, 'clearInterval');
      const { rerender, unmount } = render(<PurchasedNotice course={course} enrolled={false} />);
      vi.advanceTimersByTime(3000);
      expect(mocks.refresh).toHaveBeenCalledTimes(1);
      // Confirmed: the notice switches to the enrolled message and stops refreshing.
      rerender(<PurchasedNotice course={course} enrolled />);
      expect(cleared).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(30_000);
      expect(mocks.refresh).toHaveBeenCalledTimes(1);

      // Leaving the page mid-wait stops it too.
      rerender(<PurchasedNotice course={course} enrolled={false} />);
      vi.advanceTimersByTime(3000);
      expect(mocks.refresh).toHaveBeenCalledTimes(2);
      unmount();
      expect(cleared).toHaveBeenCalledTimes(2);
      vi.advanceTimersByTime(30_000);
      expect(mocks.refresh).toHaveBeenCalledTimes(2);
      cleared.mockRestore();
    });

    it('never refreshes once enrolled', () => {
      render(<PurchasedNotice course={course} enrolled />);
      vi.advanceTimersByTime(60_000);
      expect(mocks.refresh).not.toHaveBeenCalled();
    });
  });

  it('renders nothing when the slug names no course', () => {
    const { container } = render(<PurchasedNotice enrolled />);
    expect(container.innerHTML).toBe('');
  });
});

describe('NameForm', () => {
  const save = (value: string) => {
    fireEvent.change(screen.getByLabelText('Name on your badges'), { target: { value } });
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
  };

  it('says existing badges keep the name they were issued with', () => {
    render(<NameForm initialName="Pat Lee" />);
    expect((screen.getByLabelText('Name on your badges') as HTMLInputElement).value).toBe('Pat Lee');
    expect(document.body.textContent).toContain('Badges you already have keep the name they were issued with.');
  });

  it('saves the trimmed name through updateUser and refreshes', async () => {
    mocks.updateUser.mockResolvedValue({ error: null });
    render(<NameForm initialName="Pat Lee" />);
    save('  Patricia Lee  ');
    await waitFor(() => expect(mocks.updateUser).toHaveBeenCalledWith({ name: 'Patricia Lee' }));
    await screen.findByText('Saved. New badges will use this name.');
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it('rejects an empty or over-long name without calling the server', async () => {
    render(<NameForm initialName="Pat" />);
    save('   ');
    await screen.findByText('Enter a name between 1 and 80 characters.');
    save('x'.repeat(81));
    await screen.findByText('Enter a name between 1 and 80 characters.');
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it('accepts exactly 80 characters', async () => {
    mocks.updateUser.mockResolvedValue({ error: null });
    render(<NameForm initialName="Pat" />);
    save('x'.repeat(80));
    await waitFor(() => expect(mocks.updateUser).toHaveBeenCalledWith({ name: 'x'.repeat(80) }));
  });

  it('shows a calm error when saving fails, and when the network does', async () => {
    mocks.updateUser.mockResolvedValueOnce({ error: { message: 'nope' } });
    render(<NameForm initialName="Pat" />);
    save('Pat B');
    await screen.findByText(/couldn’t save your name/);
    mocks.updateUser.mockRejectedValueOnce(new Error('offline'));
    save('Pat C');
    await screen.findByText(/couldn’t reach the server/);
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});

describe('SignOutButton', () => {
  it('signs out and goes to the public home page', async () => {
    mocks.signOut.mockResolvedValue({ error: null });
    render(<SignOutButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/'));
  });

  it('stays put and says so when sign-out fails', async () => {
    mocks.signOut.mockResolvedValue({ error: { message: 'x' } });
    render(<SignOutButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await screen.findByText(/couldn’t sign you out/);
    expect(mocks.push).not.toHaveBeenCalled();
  });
});

describe('admin forms', () => {
  it('CompForm sends the email and chosen course and shows the success message', async () => {
    mocks.compCourse.mockResolvedValue({ ok: true, message: 'Gave Pat free access to AI Basics.' });
    render(
      <CompForm
        courses={[
          { slug: 'ai-basics', title: 'AI Basics' },
          { slug: 'other', title: 'Other' },
        ]}
      />,
    );
    fireEvent.change(screen.getByLabelText('Student email'), { target: { value: 'pat@example.com' } });
    fireEvent.change(screen.getByLabelText('Course'), { target: { value: 'other' } });
    fireEvent.click(screen.getByRole('button', { name: 'Comp this course' }));
    await screen.findByText('Gave Pat free access to AI Basics.');
    expect(mocks.compCourse).toHaveBeenCalledWith('pat@example.com', 'other');
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it('CompForm shows a plain error from the server', async () => {
    mocks.compCourse.mockResolvedValue({ ok: false, error: 'No account with that email.' });
    render(<CompForm courses={[{ slug: 'ai-basics', title: 'AI Basics' }]} />);
    fireEvent.change(screen.getByLabelText('Student email'), { target: { value: 'who@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Comp this course' }));
    await screen.findByText('No account with that email.');
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it('RevokeBadgeForm looks the badge up first and revokes only after the admin confirms the name and course', async () => {
    const ID = 'AbCdEfGhIjKlMnOpQrStUv';
    mocks.lookupBadgeForRevoke.mockResolvedValueOnce({ ok: false, error: 'A badge id is 22 letters and numbers.' });
    render(<RevokeBadgeForm />);
    fireEvent.change(screen.getByLabelText('Badge id'), { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Find badge' }));
    await screen.findByText('A badge id is 22 letters and numbers.');
    expect(mocks.lookupBadgeForRevoke).toHaveBeenCalledWith('abc');
    expect(screen.queryByLabelText('Reason')).toBeNull();

    mocks.lookupBadgeForRevoke.mockRejectedValueOnce(new Error('boom'));
    fireEvent.click(screen.getByRole('button', { name: 'Find badge' }));
    await screen.findByText('Something went wrong. Please try again.');

    mocks.lookupBadgeForRevoke.mockResolvedValueOnce({ ok: true, badgeId: ID, displayName: 'Pat Lee', courseTitle: 'AI Basics' });
    fireEvent.change(screen.getByLabelText('Badge id'), { target: { value: ` ${ID} ` } });
    fireEvent.click(screen.getByRole('button', { name: 'Find badge' }));
    await screen.findByText('Revoke Pat Lee’s badge for AI Basics?');
    // Nothing is revoked until the admin confirms.
    expect(mocks.revokeBadgeAction).not.toHaveBeenCalled();

    // Cancel goes back to the id step without revoking.
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByLabelText('Badge id')).toBeTruthy();
    expect(mocks.revokeBadgeAction).not.toHaveBeenCalled();

    mocks.lookupBadgeForRevoke.mockResolvedValueOnce({ ok: true, badgeId: ID, displayName: 'Pat Lee', courseTitle: 'AI Basics' });
    fireEvent.change(screen.getByLabelText('Badge id'), { target: { value: ID } });
    fireEvent.click(screen.getByRole('button', { name: 'Find badge' }));
    await screen.findByText('Revoke Pat Lee’s badge for AI Basics?');

    mocks.revokeBadgeAction.mockResolvedValueOnce({ ok: false, error: 'Give a reason (1 to 200 characters).' });
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Issued in error' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke' }));
    await screen.findByText('Give a reason (1 to 200 characters).');
    // The server checks the id it was shown, not whatever is typed later.
    expect(mocks.revokeBadgeAction).toHaveBeenCalledWith(ID, 'Issued in error');
    expect(mocks.refresh).not.toHaveBeenCalled();

    mocks.revokeBadgeAction.mockRejectedValueOnce(new Error('boom'));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke' }));
    await screen.findByText('Something went wrong. Please try again.');

    mocks.revokeBadgeAction.mockResolvedValueOnce({ ok: true, message: 'Badge revoked.' });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke' }));
    await screen.findByText('Badge revoked.');
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    // Back to the first step for the next one.
    expect(screen.getByLabelText('Badge id')).toBeTruthy();
  });
});
