import { afterEach, describe, expect, it, vi } from 'vitest';
import { existingAccountEmail, greeting, resetPasswordEmail, sendMail, verificationEmail } from './mail';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function stubEnv(overrides: Record<string, string>) {
  const base: Record<string, string> = {
    DATABASE_URL: 'mysql://root@127.0.0.1:3306/academy',
    BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret',
    BETTER_AUTH_URL: 'http://localhost:3000',
    STRIPE_SECRET_KEY: 'sk_test_x',
    STRIPE_WEBHOOK_SECRET: 'whsec_x',
    BUNNY_LIBRARY_ID: '1',
    BUNNY_TOKEN_KEY: 'k',
    ADMIN_EMAILS: 'owner@geauxai.tech',
    PREVIEW_KEY: 'p',
    SMTP_HOST: '',
  };
  for (const [key, value] of Object.entries({ ...base, ...overrides })) vi.stubEnv(key, value);
}

describe('sendMail', () => {
  it('logs the email, including its link, when SMTP_HOST is unset outside production', async () => {
    stubEnv({ NODE_ENV: 'test' });
    const log = vi.spyOn(console, 'info').mockImplementation(() => {});
    await sendMail({ to: 'a@b.c', subject: 'Hi', text: 'Go to https://example.com/x', html: '<p>hi</p>' });
    const printed = log.mock.calls.flat().join('\n');
    expect(printed).toContain('a@b.c');
    expect(printed).toContain('https://example.com/x');
  });
});

describe('email copy', () => {
  it('verification email carries the link, is signed Geaux AI and escapes the name', () => {
    const mail = verificationEmail({ name: '<b>Pat</b>', url: 'https://x.test/v?a=1&b=2' });
    expect(mail.text).toContain('https://x.test/v?a=1&b=2');
    expect(mail.text).toMatch(/Geaux AI\s*$/);
    expect(mail.html).toContain('https://x.test/v?a=1&amp;b=2');
    expect(mail.html).not.toContain('<b>Pat</b>');
  });

  it('reset email carries the link and is signed Geaux AI', () => {
    const mail = resetPasswordEmail({ name: 'Pat', url: 'https://x.test/r' });
    expect(mail.text).toContain('https://x.test/r');
    expect(mail.text).toMatch(/Geaux AI\s*$/);
  });

  it('existing-account notice carries the reset link, names no account and is signed Geaux AI', () => {
    const mail = existingAccountEmail({ url: 'https://x.test/account/forgot' });
    expect(mail.text).toContain('https://x.test/account/forgot');
    expect(mail.text).toMatch(/Geaux AI\s*$/);
  });
});

describe('greeting', () => {
  it('greets by a plain first name, including accents, apostrophes and hyphens', () => {
    expect(greeting('Pat Lee')).toBe('Hi Pat,');
    expect(greeting('  José  Martínez ')).toBe('Hi José,');
    expect(greeting("O'Neil")).toBe("Hi O'Neil,");
    expect(greeting('D\u2019Angelo Smith')).toBe('Hi D\u2019Angelo,');
    expect(greeting('Mary-Kate')).toBe('Hi Mary-Kate,');
    expect(greeting('Zoë')).toBe('Hi Zoë,');
    expect(greeting('Zoe\u0308')).toBe('Hi Zo\u00eb,'); // decomposed accent, normalised first
    expect(greeting('x'.repeat(30))).toBe(`Hi ${'x'.repeat(30)},`);
  });

  it('falls back to "Hi," for anything that could carry a link, an address or markup', () => {
    for (const name of [
      '',
      '   ',
      'evil.com',
      'www.evil.com Pat',
      'https://evil.test',
      'http://x',
      'pat@example.com',
      '<b>Pat</b>',
      'Pat!',
      'R2D2',
      'Pat,',
      'Click:here',
      'x'.repeat(31),
      'evil\u3002com', // ideographic full stop
    ]) {
      expect(greeting(name), JSON.stringify(name)).toBe('Hi,');
    }
  });

  it('is what the verification and reset emails use', () => {
    expect(verificationEmail({ name: 'Visit evil.com now', url: 'https://x.test/v' }).text.startsWith('Hi Visit,')).toBe(true);
    const mail = resetPasswordEmail({ name: 'evil.com', url: 'https://x.test/r' });
    expect(mail.text.startsWith('Hi,\n')).toBe(true);
    expect(mail.text).not.toContain('evil.com');
    expect(mail.html).not.toContain('evil.com');
  });
});
