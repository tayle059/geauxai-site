import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '@/lib/env';

export type MailMessage = { to: string; subject: string; text: string; html: string };

let transport: Transporter | undefined;

function getTransport(host: string): Transporter {
  transport ??= nodemailer.createTransport({
    host,
    port: env.SMTP_PORT ?? 465,
    secure: (env.SMTP_PORT ?? 465) === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  return transport;
}

/**
 * Sends one email from MAIL_FROM over SMTP. When SMTP_HOST is unset and this is not production
 * (local dev, tests), the email is printed to the console instead, link included, so sign-up
 * and password reset can be tried without a mail server.
 */
export async function sendMail({ to, subject, text, html }: MailMessage): Promise<void> {
  const host = env.SMTP_HOST;
  if (!host) {
    if (env.NODE_ENV === 'production') throw new Error('SMTP_HOST is not set');
    console.info(`[mail] SMTP_HOST is not set, so this email was not sent.\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`);
    return;
  }
  await getTransport(host).sendMail({ from: env.MAIL_FROM, to, subject, text, html });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

type Copy = { name: string; url: string };

function layout(greeting: string, lines: string[], url: string, button: string, closing: string) {
  const text = [greeting, '', ...lines, '', url, '', closing, '', 'Geaux AI'].join('\n');
  const safeUrl = escapeHtml(url);
  const html = [
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#1f2933;max-width:520px">',
    `<p>${escapeHtml(greeting)}</p>`,
    ...lines.map((line) => `<p>${escapeHtml(line)}</p>`),
    `<p><a href="${safeUrl}" style="display:inline-block;padding:10px 18px;background:#1f4d3a;color:#ffffff;text-decoration:none;border-radius:6px">${escapeHtml(button)}</a></p>`,
    `<p style="font-size:14px;color:#52606d">Or paste this link into your browser:<br>${safeUrl}</p>`,
    `<p>${escapeHtml(closing)}</p>`,
    '<p>Geaux AI</p>',
    '</div>',
  ].join('\n');
  return { text, html };
}

/** A first name we are willing to print: 1 to 30 letters, apostrophes or hyphens, nothing else. */
const SAFE_FIRST_NAME = /^[\p{L}'’-]{1,30}$/u;

/**
 * "Hi Pat," when the account name starts with a plain first name, otherwise just "Hi,". Anyone can
 * type any name at sign-up, so a name is only echoed into the email when it cannot carry a link,
 * an address or markup (no dots, slashes, digits, @ or punctuation beyond ' and -).
 */
export function greeting(name: string): string {
  const first = (name ?? '').normalize('NFC').trim().split(/\s+/)[0] ?? '';
  return SAFE_FIRST_NAME.test(first) ? `Hi ${first},` : 'Hi,';
}

export function verificationEmail({ name, url }: Copy) {
  return {
    subject: 'Confirm your email for Geaux AI Academy',
    ...layout(
      greeting(name),
      ['Thanks for creating an account with Geaux AI Academy. Please confirm your email address to finish setting up.'],
      url,
      'Confirm my email',
      "If you didn't create an account, you can ignore this email.",
    ),
  };
}

export function resetPasswordEmail({ name, url }: Copy) {
  return {
    subject: 'Reset your Geaux AI Academy password',
    ...layout(
      greeting(name),
      ['We got a request to reset your Geaux AI Academy password. Use the link below to choose a new one. It expires in an hour.'],
      url,
      'Choose a new password',
      "If you didn't ask for this, you can ignore this email and your password will stay the same.",
    ),
  };
}

export function existingAccountEmail({ url }: { url: string }) {
  // Sent when someone signs up with an address that already has an account. It names no account
  // details, so it is safe even if the sign-up was not made by the address's owner.
  return {
    subject: 'About your Geaux AI Academy sign-up',
    ...layout(
      'Hi,',
      [
        'Someone just tried to create a Geaux AI Academy account with this email address, but one already exists.',
        'If that was you, you can reset your password here and sign in.',
      ],
      url,
      'Reset my password',
      "If it wasn't you, you can ignore this email. Nothing about your account has changed.",
    ),
  };
}
