import 'server-only';
import { randomInt } from 'node:crypto';
import { readJsonColumn } from '@/lib/db/json';
import type { DrawnQuestion } from '@/lib/db/schema';
import type { Question } from './types';

export type { DrawnQuestion };

/** What the browser receives for one question: the options in displayed order and never the answer. */
export type ClientQuestion = { qid: string; prompt: string; scenario?: string; options: string[] };

export type GradeResult = { correct: number; total: number; scorePct: number; passed: boolean; reviewTopics: string[] };

/**
 * What a submit returns to the browser. A failed attempt carries only the score and the topics to
 * review; it never says which questions were wrong or what the right answers were.
 */
/** What submitAttempt returns when an answer is missing: nothing was graded or stored. */
export type ExamIncomplete = { incomplete: true; message: string };

/** Deliberately generic: it never says which question is missing. */
export const ANSWER_EVERY_QUESTION = 'Please answer every question.';

/** True when every drawn question has an answer that is one of its displayed options. */
export function answersEveryQuestion(drawn: DrawnQuestion[], answers: Record<string, number>): boolean {
  return drawn.every((d) => {
    const shown = Object.hasOwn(answers, d.qid) ? answers[d.qid] : undefined;
    return typeof shown === 'number' && Number.isInteger(shown) && shown >= 0 && shown < d.order.length;
  });
}

export type ExamResult = {
  scorePct: number;
  passed: boolean;
  reviewTopics: string[];
  badgeId?: string;
  /** LinkedIn "Add to profile" link for the badge (absent when the badge is revoked). */
  linkedInUrl?: string;
};

/** Upper bound on answers accepted from the browser (an exam is far smaller); keeps payloads bounded. */
const MAX_ANSWERS = 500;
const MAX_QID_LENGTH = 100;

const RAND_SCALE = 2 ** 47;
/** Uniform in [0, 1) from crypto.randomInt; the production source of randomness for drawExam. */
export const cryptoRand = (): number => randomInt(RAND_SCALE) / RAND_SCALE;

/** Fisher–Yates shuffle of 0..n-1 driven by `rand` (uniform in [0, 1)). */
function shuffledIndexes(n: number, rand: () => number): number[] {
  const out = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Draws `size` distinct questions (fewer if the bank is smaller) in random order, and shuffles each
 * one's options. `order[displayed]` is the original option index shown at that position.
 */
export function drawExam(bank: Question[], size: number, rand: () => number): DrawnQuestion[] {
  const picked = shuffledIndexes(bank.length, rand).slice(0, Math.max(0, Math.min(size, bank.length)));
  return picked.map((index) => {
    const question = bank[index];
    return { qid: question.id, order: shuffledIndexes(question.options.length, rand) };
  });
}

const isPermutation = (order: number[], n: number): boolean =>
  order.length === n && new Set(order).size === n && order.every((i) => Number.isInteger(i) && i >= 0 && i < n);

/**
 * The drawn questions that can still be shown and graded, paired with their bank entry. A question
 * removed from the bank, or whose option count changed since the draw, is left out of both.
 */
function resolve(bank: Question[], drawn: DrawnQuestion[]): { d: DrawnQuestion; q: Question }[] {
  const byId = new Map(bank.map((q) => [q.id, q]));
  return drawn.flatMap((d) => {
    const q = byId.get(d.qid);
    return q && isPermutation(d.order, q.options.length) ? [{ d, q }] : [];
  });
}

/** The exam as the browser sees it: prompt, optional scenario, options in displayed order. No answer key. */
export function toClientExam(bank: Question[], drawn: DrawnQuestion[]): ClientQuestion[] {
  return resolve(bank, drawn).map(({ d, q }) => ({
    qid: q.id,
    prompt: q.prompt,
    ...(q.scenario === undefined ? {} : { scenario: q.scenario }),
    options: d.order.map((original) => q.options[original]),
  }));
}

/**
 * Grades an attempt. `answers` maps qid to the displayed option index; answers for questions that were
 * not drawn are ignored, and a missing, fractional or out-of-range answer counts as wrong. Passing is
 * 80% (`correct * 5 >= total * 4`); the percentage is floored. `reviewTopics` holds each missed
 * question's topic once, in bank order.
 */
export function gradeAttempt(bank: Question[], drawn: DrawnQuestion[], answers: Record<string, number>): GradeResult {
  const resolved = resolve(bank, drawn);
  const missed = new Set<string>();
  let correct = 0;
  for (const { d, q } of resolved) {
    const shown = Object.hasOwn(answers, q.id) ? answers[q.id] : undefined;
    const right = typeof shown === 'number' && Number.isInteger(shown) && shown >= 0 && shown < d.order.length && d.order[shown] === q.correct;
    if (right) correct++;
    else missed.add(q.id);
  }
  const total = resolved.length;
  const reviewTopics: string[] = [];
  for (const q of bank) {
    if (missed.has(q.id) && !reviewTopics.includes(q.topic)) reviewTopics.push(q.topic);
  }
  return {
    correct,
    total,
    scorePct: total === 0 ? 0 : Math.floor((correct * 100) / total),
    passed: total > 0 && correct * 5 >= total * 4,
    reviewTopics,
  };
}

/**
 * Validates answers sent by the browser: a plain object of string to integer, bounded in size.
 * Returns a clean null-prototype copy, or null when the shape is wrong.
 */
export function parseAnswers(value: unknown): Record<string, number> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return null;
  const entries = Object.entries(value);
  if (entries.length > MAX_ANSWERS) return null;
  const out: Record<string, number> = Object.create(null);
  for (const [qid, index] of entries) {
    if (qid.length > MAX_QID_LENGTH || typeof index !== 'number' || !Number.isSafeInteger(index)) return null;
    out[qid] = index;
  }
  return out;
}

/** The stored draw (R7: a string on MariaDB, parsed on MySQL). Throws when the shape is wrong. */
export function parseDrawn(value: unknown): DrawnQuestion[] {
  const parsed = readJsonColumn(value);
  const ok =
    Array.isArray(parsed) &&
    parsed.every(
      (d) =>
        typeof d === 'object' &&
        d !== null &&
        typeof d.qid === 'string' &&
        Array.isArray(d.order) &&
        d.order.every((i: unknown) => typeof i === 'number' && Number.isInteger(i)),
    );
  if (!ok) throw new Error('Stored exam draw is malformed');
  return (parsed as DrawnQuestion[]).map((d) => ({ qid: d.qid, order: [...d.order] }));
}

/** The stored answers (R7), or an empty object when none or malformed. */
export function parseStoredAnswers(value: unknown): Record<string, number> {
  if (value === null || value === undefined) return {};
  try {
    return parseAnswers(readJsonColumn(value)) ?? {};
  } catch {
    return {};
  }
}
