import { describe, expect, it } from 'vitest';
import { signInNotice } from './auth-notices';

describe('signInNotice', () => {
  it('shows nothing by default', () => {
    expect(signInNotice({})).toBeNull();
  });
  it('verified alone means confirmed', () => {
    expect(signInNotice({ verified: '1' })).toEqual({ kind: 'info', message: 'Your email is confirmed. Please sign in.' });
  });
  it('reset means the password was changed', () => {
    expect(signInNotice({ reset: '1' })).toEqual({ kind: 'info', message: 'Your password was changed. Please sign in.' });
  });
  it('an error wins over verified, for any error value', () => {
    for (const error of ['TOKEN_EXPIRED', 'INVALID_TOKEN', 'anything']) {
      const notice = signInNotice({ verified: '1', error });
      expect(notice?.kind).toBe('error');
      expect(notice?.message).toBe("That confirmation link has expired or isn't valid. Sign in below and we'll email you a fresh one.");
      expect(notice?.message).not.toMatch(/confirmed\./);
    }
  });
});
