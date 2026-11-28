import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  datetime,
  index,
  int,
  json,
  mysqlTable,
  primaryKey,
  text,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';

/** One question drawn for an exam attempt: its id plus the shuffled order of its answer options. */
export type DrawnQuestion = { qid: string; order: number[] };

const now = () => sql`CURRENT_TIMESTAMP(3)`;
const createdAt = (name: string) => datetime(name, { mode: 'date', fsp: 3 }).notNull().default(now());

// Better Auth's own tables (user, session, account, verification, rateLimit). Shapes follow what
// `@better-auth/cli generate` emits for the mysql drizzle adapter (TS keys camelCase, columns snake_case);
// the Better Auth drizzle adapter looks tables and fields up by their TS key. Better Auth sets the
// timestamps itself, the DB defaults are only a fallback. Ids are strings up to 36 chars, which is
// what the userId columns of the academy tables below hold.

export const user = mysqlTable('user', {
  id: varchar('id', { length: 36 }).primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: createdAt('created_at'),
  updatedAt: datetime('updated_at', { mode: 'date', fsp: 3 })
    .notNull()
    .default(now())
    .$onUpdate(() => new Date()),
});

export const session = mysqlTable(
  'session',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    expiresAt: datetime('expires_at', { mode: 'date', fsp: 3 }).notNull(),
    token: varchar('token', { length: 255 }).notNull().unique(),
    createdAt: createdAt('created_at'),
    updatedAt: datetime('updated_at', { mode: 'date', fsp: 3 })
      .notNull()
      .default(now())
      .$onUpdate(() => new Date()),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (t) => [index('session_user_id_idx').on(t.userId)],
);

export const account = mysqlTable(
  'account',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    accountId: varchar('account_id', { length: 255 }).notNull(),
    providerId: varchar('provider_id', { length: 255 }).notNull(),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: datetime('access_token_expires_at', { mode: 'date', fsp: 3 }),
    refreshTokenExpiresAt: datetime('refresh_token_expires_at', { mode: 'date', fsp: 3 }),
    scope: text('scope'),
    password: text('password'),
    createdAt: createdAt('created_at'),
    updatedAt: datetime('updated_at', { mode: 'date', fsp: 3 })
      .notNull()
      .default(now())
      .$onUpdate(() => new Date()),
  },
  (t) => [index('account_user_id_idx').on(t.userId)],
);

export const verification = mysqlTable(
  'verification',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    identifier: varchar('identifier', { length: 255 }).notNull(),
    value: text('value').notNull(),
    expiresAt: datetime('expires_at', { mode: 'date', fsp: 3 }).notNull(),
    createdAt: createdAt('created_at'),
    updatedAt: datetime('updated_at', { mode: 'date', fsp: 3 })
      .notNull()
      .default(now())
      .$onUpdate(() => new Date()),
  },
  (t) => [index('verification_identifier_idx').on(t.identifier)],
);

/** Better Auth's database-backed rate limiter (`rateLimit.storage: 'database'`). */
export const rateLimit = mysqlTable('rate_limit', {
  id: varchar('id', { length: 36 }).primaryKey(),
  key: varchar('key', { length: 255 }).notNull().unique(),
  count: int('count').notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
});

export const orders = mysqlTable(
  'orders',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    userId: varchar('user_id', { length: 36 }).notNull(),
    courseSlug: varchar('course_slug', { length: 100 }).notNull(),
    kind: varchar('kind', { length: 16, enum: ['purchase', 'comp'] }).notNull(),
    stripeSessionId: varchar('stripe_session_id', { length: 255 }),
    stripePaymentIntentId: varchar('stripe_payment_intent_id', { length: 255 }),
    amountCents: int('amount_cents').notNull(),
    currency: varchar('currency', { length: 3 }).notNull(),
    receiptUrl: varchar('receipt_url', { length: 1024 }),
    // paid / refunded / disputed / comp, plus 'review': Stripe took the money but the session granted
    // nothing (bad metadata, amount or currency). No enrollment; the admin view lists these for a person.
    status: varchar('status', { length: 16, enum: ['paid', 'refunded', 'disputed', 'comp', 'review'] }).notNull(),
    createdAt: createdAt('created_at'),
  },
  (t) => [
    uniqueIndex('orders_stripe_session_id_uq').on(t.stripeSessionId),
    index('orders_user_id_idx').on(t.userId),
    // Refunds and disputes arrive keyed by payment intent, possibly before the session completes. At
    // most one order per payment intent (NULLs repeat freely, so comp orders are unaffected).
    uniqueIndex('orders_stripe_payment_intent_id_uq').on(t.stripePaymentIntentId),
  ],
);

export const enrollments = mysqlTable(
  'enrollments',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    userId: varchar('user_id', { length: 36 }).notNull(),
    courseSlug: varchar('course_slug', { length: 100 }).notNull(),
    orderId: varchar('order_id', { length: 36 }).notNull(),
    status: varchar('status', { length: 16, enum: ['active', 'revoked'] }).notNull(),
    createdAt: createdAt('created_at'),
  },
  (t) => [uniqueIndex('enrollments_user_course_uq').on(t.userId, t.courseSlug)],
);

export const lessonProgress = mysqlTable(
  'lesson_progress',
  {
    userId: varchar('user_id', { length: 36 }).notNull(),
    courseSlug: varchar('course_slug', { length: 100 }).notNull(),
    lessonSlug: varchar('lesson_slug', { length: 100 }).notNull(),
    completedAt: datetime('completed_at', { mode: 'date', fsp: 3 }).notNull().default(now()),
  },
  (t) => [primaryKey({ columns: [t.userId, t.courseSlug, t.lessonSlug] })],
);

export const examAttempts = mysqlTable(
  'exam_attempts',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    userId: varchar('user_id', { length: 36 }).notNull(),
    courseSlug: varchar('course_slug', { length: 100 }).notNull(),
    drawn: json('drawn').$type<DrawnQuestion[]>().notNull(),
    answers: json('answers').$type<Record<string, number>>(),
    scorePct: int('score_pct'),
    passed: boolean('passed'),
    startedAt: datetime('started_at', { mode: 'date', fsp: 3 }).notNull().default(now()),
    submittedAt: datetime('submitted_at', { mode: 'date', fsp: 3 }),
  },
  (t) => [index('exam_attempts_user_course_idx').on(t.userId, t.courseSlug)],
);

export const badges = mysqlTable(
  'badges',
  {
    id: varchar('id', { length: 22 }).primaryKey(),
    userId: varchar('user_id', { length: 36 }).notNull(),
    courseSlug: varchar('course_slug', { length: 100 }).notNull(),
    attemptId: varchar('attempt_id', { length: 36 }).notNull(),
    displayName: varchar('display_name', { length: 255 }).notNull(),
    issuedAt: datetime('issued_at', { mode: 'date', fsp: 3 }).notNull().default(now()),
    revokedAt: datetime('revoked_at', { mode: 'date', fsp: 3 }),
    revokedReason: varchar('revoked_reason', { length: 500 }),
  },
  (t) => [
    index('badges_user_id_idx').on(t.userId),
    // One badge per student per course: issueBadge relies on this to be race-safe.
    uniqueIndex('badges_user_course_uq').on(t.userId, t.courseSlug),
  ],
);

/** Stripe event ids already handled, so webhook retries are idempotent. */
export const stripeEvents = mysqlTable('stripe_events', {
  id: varchar('id', { length: 255 }).primaryKey(),
  processedAt: datetime('processed_at', { mode: 'date', fsp: 3 }).notNull().default(now()),
});
