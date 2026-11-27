import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  signInEmail: vi.fn(),
  signUpEmail: vi.fn(),
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
  push: vi.fn(),
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: {
    signIn: { email: mocks.signInEmail },
    signUp: { email: mocks.signUpEmail },
    requestPasswordReset: mocks.requestPasswordReset,
    resetPassword: mocks.resetPassword,
  },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));

import AuthForm, { safeNext } from './AuthForm';

function type(label: RegExp | string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
function submit(name: RegExp) {
  fireEvent.click(screen.getByRole('button', { name }));
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('safeNext', () => {
  it('defaults to /account', () => {
    expect(safeNext()).toBe('/account');
    expect(safeNext('')).toBe('/account');
  });
  it('keeps same-site paths', () => {
    expect(safeNext('/learn/foo?x=1')).toBe('/learn/foo?x=1');
  });
  it('rejects anything that could leave the site', () => {
    for (const bad of ['//evil.com', '/\\evil.com', 'https://evil.com', 'evil.com', 'javascript:alert(1)', '/ok\\path', '/a\nb']) {
      expect(safeNext(bad)).toBe('/account');
    }
  });
});

describe('AuthForm', () => {
  it('sign-up shows check-your-email on success', async () => {
    mocks.signUpEmail.mockResolvedValue({ data: { user: {} }, error: null });
    render(<AuthForm mode="sign-up" />);
    type('Name on your badges', 'Pat Example');
    type('Email', 'pat@example.com');
    type('Password', 'a-long-enough-password');
    submit(/create account/i);
    expect(await screen.findByText('Check your email to confirm your account.')).toBeTruthy();
    expect(mocks.signUpEmail).toHaveBeenCalledWith({
      name: 'Pat Example',
      email: 'pat@example.com',
      password: 'a-long-enough-password',
      callbackURL: '/account/sign-in?verified=1',
    });
  });

  it('sign-up closed shows a neutral message', async () => {
    mocks.signUpEmail.mockResolvedValue({ data: null, error: { code: 'SIGNUP_CLOSED', message: 'Sign-up is not open yet.', status: 400 } });
    render(<AuthForm mode="sign-up" />);
    type('Name on your badges', 'Pat');
    type('Email', 'pat@example.com');
    type('Password', 'a-long-enough-password');
    submit(/create account/i);
    expect(await screen.findByText("Sign-ups aren't open yet.")).toBeTruthy();
  });

  it('sign-in shows server error text and marks fields invalid', async () => {
    mocks.signInEmail.mockResolvedValue({ data: null, error: { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password', status: 401 } });
    render(<AuthForm mode="sign-in" />);
    type('Email', 'pat@example.com');
    type('Password', 'wrong-password-1');
    submit(/sign in/i);
    expect(await screen.findByText('Invalid email or password')).toBeTruthy();
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText('Password').getAttribute('aria-invalid')).toBe('true');
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it('sign-in on an unverified account says a new link was sent', async () => {
    mocks.signInEmail.mockResolvedValue({ data: null, error: { code: 'EMAIL_NOT_VERIFIED', message: 'Email not verified', status: 403 } });
    render(<AuthForm mode="sign-in" />);
    type('Email', 'pat@example.com');
    type('Password', 'a-long-enough-password');
    submit(/sign in/i);
    expect(await screen.findByText('Please confirm your email first. We just sent you a new link.')).toBeTruthy();
  });

  it('sign-in success goes to a safe next, else /account', async () => {
    mocks.signInEmail.mockResolvedValue({ data: { user: {} }, error: null });
    const { unmount } = render(<AuthForm mode="sign-in" next="/learn/intro" />);
    type('Email', 'pat@example.com');
    type('Password', 'a-long-enough-password');
    submit(/sign in/i);
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/learn/intro'));
    unmount();

    render(<AuthForm mode="sign-in" next="//evil.com" />);
    type('Email', 'pat@example.com');
    type('Password', 'a-long-enough-password');
    submit(/sign in/i);
    await waitFor(() => expect(mocks.push).toHaveBeenLastCalledWith('/account'));
  });

  it('forgot shows the same message whether or not the email exists', async () => {
    const message = 'If that email has an account, a reset link is on its way.';

    mocks.requestPasswordReset.mockResolvedValueOnce({ data: { status: true }, error: null });
    const first = render(<AuthForm mode="forgot" />);
    type('Email', 'known@example.com');
    submit(/send reset link/i);
    const known = (await screen.findByText(message)).textContent;
    first.unmount();

    mocks.requestPasswordReset.mockResolvedValueOnce({ data: null, error: { code: 'USER_NOT_FOUND', message: 'User not found', status: 400 } });
    render(<AuthForm mode="forgot" />);
    type('Email', 'unknown@example.com');
    submit(/send reset link/i);
    const unknown = (await screen.findByText(message)).textContent;

    expect(unknown).toBe(known);
    expect(mocks.requestPasswordReset).toHaveBeenCalledWith({ email: 'unknown@example.com', redirectTo: '/account/reset' });
    expect(screen.queryByText(/not found/i)).toBeNull();
  });

  it('reset rejects passwords under 10 characters before calling the server', async () => {
    render(<AuthForm mode="reset" token="tok123" />);
    type('New password', 'short');
    submit(/change password/i);
    expect(await screen.findByText('Use at least 10 characters.')).toBeTruthy();
    expect(screen.getByLabelText('New password').getAttribute('aria-invalid')).toBe('true');
    expect(mocks.resetPassword).not.toHaveBeenCalled();
  });

  it('reset success routes to sign-in with reset=1', async () => {
    mocks.resetPassword.mockResolvedValue({ data: { status: true }, error: null });
    render(<AuthForm mode="reset" token="tok123" />);
    type('New password', 'a-long-enough-password');
    submit(/change password/i);
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/account/sign-in?reset=1'));
    expect(mocks.resetPassword).toHaveBeenCalledWith({ newPassword: 'a-long-enough-password', token: 'tok123' });
  });
});
