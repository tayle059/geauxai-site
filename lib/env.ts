import { z } from 'zod';

const required = z.string().min(1);

/**
 * Environment contract for the academy. SMTP_* are only required in production: elsewhere
 * `sendMail` logs the email to the console instead of sending (ruling R1).
 */
const schema = z
  .object({
    NODE_ENV: z.string().optional(),
    DATABASE_URL: required,
    BETTER_AUTH_SECRET: required,
    BETTER_AUTH_URL: required,
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().positive().optional(),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    MAIL_FROM: z.string().min(1).default('Geaux AI <contact@geauxai.tech>'),
    STRIPE_SECRET_KEY: required,
    STRIPE_WEBHOOK_SECRET: required,
    BUNNY_LIBRARY_ID: required,
    BUNNY_TOKEN_KEY: required,
    ADMIN_EMAILS: required,
    // The header Better Auth reads the client IP from, for rate limiting (default x-forwarded-for).
    AUTH_IP_HEADER: z.string().optional(),
    // Comma-separated reverse-proxy IPs or CIDR ranges, so a multi-hop forwarded header can be read.
    AUTH_TRUSTED_PROXIES: z.string().optional(),
    PREVIEW_KEY: required,
    LEARN_PUBLIC: z.string().default('false'),
    // Set to "true" at launch and never unset: badge pages stay verifiable even if LEARN_PUBLIC is later switched off.
    LEARN_LAUNCHED: z.string().default('false'),
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV !== 'production') return;
    for (const key of ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS'] as const) {
      if (value[key] === undefined) {
        ctx.addIssue({ code: 'custom', path: [key], message: 'Required in production' });
      }
    }
  });

export type Env = z.infer<typeof schema>;

const KEYS = Object.keys(schema.shape) as (keyof Env)[];

/** Blank values (e.g. an empty line in .env) count as unset. */
function readProcessEnv(): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const key of KEYS) {
    const value = process.env[key];
    out[key] = value === '' ? undefined : value;
  }
  return out;
}

/** Parses and validates process.env. Throws one error naming every missing or invalid variable. */
export function getEnv(): Env {
  const result = schema.safeParse(readProcessEnv());
  if (!result.success) {
    const problems = result.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment: ${problems}`);
  }
  return result.data;
}

/**
 * Validated environment. Validation is lazy: nothing is checked until a field is read, so
 * importing this module never throws (e.g. during `next build` with no env vars set).
 */
export const env: Env = new Proxy({} as Env, {
  get(_target, prop) {
    if (typeof prop !== 'string') return undefined;
    return getEnv()[prop as keyof Env];
  },
  has: (_target, prop) => typeof prop === 'string' && (KEYS as string[]).includes(prop),
  ownKeys: () => KEYS as string[],
  getOwnPropertyDescriptor: (_target, prop) =>
    typeof prop === 'string' && (KEYS as string[]).includes(prop)
      ? { enumerable: true, configurable: true, value: getEnv()[prop as keyof Env] }
      : undefined,
});
