import { sql } from 'drizzle-orm';
import {
  boolean,
  datetime,
  index,
  int,
  json,
  mysqlTable,
  primaryKey,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';

/** One question drawn for an exam attempt: its id plus the shuffled order of its answer options. */
export type DrawnQuestion = { qid: string; order: number[] };

const now = () => sql`CURRENT_TIMESTAMP(3)`;
const createdAt = (name: string) => datetime(name, { mode: 'date', fsp: 3 }).notNull().default(now());

// Better Auth's own tables (user, session, account, verification) are added in Task 3.
// userId columns hold Better Auth user ids (strings up to 36 chars).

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
    status: varchar('status', { length: 16, enum: ['paid', 'refunded', 'disputed', 'comp'] }).notNull(),
    createdAt: createdAt('created_at'),
  },
  (t) => [
    uniqueIndex('orders_stripe_session_id_uq').on(t.stripeSessionId),
    index('orders_user_id_idx').on(t.userId),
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
  (t) => [index('badges_user_id_idx').on(t.userId)],
);

/** Stripe event ids already handled, so webhook retries are idempotent. */
export const stripeEvents = mysqlTable('stripe_events', {
  id: varchar('id', { length: 255 }).primaryKey(),
  processedAt: datetime('processed_at', { mode: 'date', fsp: 3 }).notNull().default(now()),
});
