import { describe, expect, it } from 'vitest';
import type { DrawnQuestion } from '@/lib/db/schema';
import type { Question } from './types';
import { cryptoRand, drawExam, gradeAttempt, parseAnswers, parseDrawn, toClientExam } from './exam';

/** Small seeded PRNG (mulberry32) so draws are repeatable in tests. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TOPICS = ['Lesson One', 'Lesson Two', 'Lesson Three', 'Lesson Four'];

/** A bank of `n` questions, four options each, with topics cycling through four lessons. */
function makeBank(n: number): Question[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `q${String(i + 1).padStart(4, '0')}`,
    topic: TOPICS[i % TOPICS.length],
    prompt: `Prompt ${i + 1}`,
    ...(i % 3 === 0 ? { scenario: `Scenario ${i + 1}` } : {}),
    options: ['opt A', 'opt B', 'opt C', 'opt D'].map((o) => `${o} of ${i + 1}`),
    correct: i % 4,
  }));
}

const byId = (bank: Question[]) => new Map(bank.map((q) => [q.id, q]));

/** Displayed index of the right answer for a drawn question. */
const rightIndex = (bank: Question[], d: DrawnQuestion) => d.order.indexOf(byId(bank).get(d.qid)!.correct);
const wrongIndex = (bank: Question[], d: DrawnQuestion) => (rightIndex(bank, d) + 1) % d.order.length;

/** Answers with exactly `k` of the drawn questions right (the first k) and the rest wrong. */
function answersWith(bank: Question[], drawn: DrawnQuestion[], k: number): Record<string, number> {
  return Object.fromEntries(drawn.map((d, i) => [d.qid, i < k ? rightIndex(bank, d) : wrongIndex(bank, d)]));
}

describe('drawExam', () => {
  it('draws size distinct questions', () => {
    const bank = makeBank(30);
    for (let seed = 1; seed <= 20; seed++) {
      const drawn = drawExam(bank, 10, seeded(seed));
      expect(drawn).toHaveLength(10);
      expect(new Set(drawn.map((d) => d.qid)).size).toBe(10);
      for (const d of drawn) expect(byId(bank).has(d.qid)).toBe(true);
    }
  });

  it('never draws more than the bank holds', () => {
    const bank = makeBank(4);
    expect(drawExam(bank, 10, seeded(3))).toHaveLength(4);
  });

  it('two draws with different seeds differ', () => {
    const bank = makeBank(30);
    const a = drawExam(bank, 10, seeded(1));
    const b = drawExam(bank, 10, seeded(2));
    expect(a).not.toEqual(b);
    // The same seed reproduces the same draw, so the difference comes from the randomness.
    expect(drawExam(bank, 10, seeded(1))).toEqual(a);
  });

  it('options are a permutation', () => {
    const bank = makeBank(30);
    let shuffledSomewhere = false;
    for (const d of drawExam(bank, 30, seeded(7))) {
      const q = byId(bank).get(d.qid)!;
      expect([...d.order].sort((x, y) => x - y)).toEqual(q.options.map((_, i) => i));
      if (d.order.some((original, shown) => original !== shown)) shuffledSomewhere = true;
    }
    expect(shuffledSomewhere).toBe(true);
  });

  it('works with the crypto-backed source used in production', () => {
    const bank = makeBank(30);
    const values = Array.from({ length: 1000 }, cryptoRand);
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
    const drawn = drawExam(bank, 10, cryptoRand);
    expect(new Set(drawn.map((d) => d.qid)).size).toBe(10);
  });
});

describe('toClientExam', () => {
  it('toClientExam output has no "correct" key anywhere', () => {
    const bank = makeBank(30);
    const client = toClientExam(bank, drawExam(bank, 30, seeded(5)));
    expect(client).toHaveLength(30);
    expect(JSON.stringify(client)).not.toContain('"correct"');
    for (const q of client) expect(Object.keys(q).sort()).toEqual(q.scenario === undefined ? ['options', 'prompt', 'qid'] : ['options', 'prompt', 'qid', 'scenario']);
  });

  it('shows the options in displayed order', () => {
    const bank = makeBank(8);
    const drawn = drawExam(bank, 8, seeded(9));
    const client = toClientExam(bank, drawn);
    drawn.forEach((d, i) => {
      const q = byId(bank).get(d.qid)!;
      expect(client[i].qid).toBe(d.qid);
      expect(client[i].prompt).toBe(q.prompt);
      expect(client[i].scenario).toBe(q.scenario);
      expect(client[i].options).toEqual(d.order.map((original) => q.options[original]));
    });
  });

  it('skips drawn questions that are no longer in the bank or whose options changed', () => {
    const bank = makeBank(4);
    const drawn: DrawnQuestion[] = [
      { qid: 'q0001', order: [3, 2, 1, 0] },
      { qid: 'gone', order: [0, 1, 2, 3] },
      { qid: 'q0002', order: [0, 1, 2] },
    ];
    expect(toClientExam(bank, drawn).map((q) => q.qid)).toEqual(['q0001']);
  });
});

describe('gradeAttempt', () => {
  it('16 of 20 passes and 15 of 20 fails', () => {
    const bank = makeBank(60);
    const drawn = drawExam(bank, 20, seeded(11));
    const pass = gradeAttempt(bank, drawn, answersWith(bank, drawn, 16));
    expect(pass).toMatchObject({ correct: 16, total: 20, scorePct: 80, passed: true });
    const fail = gradeAttempt(bank, drawn, answersWith(bank, drawn, 15));
    expect(fail).toMatchObject({ correct: 15, total: 20, scorePct: 75, passed: false });
  });

  it('scorePct floors (79.9 → 79)', () => {
    const bank = makeBank(1000);
    const drawn = drawExam(bank, 1000, seeded(13));
    const result = gradeAttempt(bank, drawn, answersWith(bank, drawn, 799));
    expect(result).toMatchObject({ correct: 799, total: 1000, scorePct: 79, passed: false });
    // 7 of 9 is 77.8%: floored, never rounded up.
    const small = drawExam(makeBank(9), 9, seeded(2));
    expect(gradeAttempt(makeBank(9), small, answersWith(makeBank(9), small, 7)).scorePct).toBe(77);
  });

  it('answers for undrawn qids are ignored', () => {
    const bank = makeBank(30);
    const drawn = drawExam(bank, 5, seeded(17));
    const drawnIds = new Set(drawn.map((d) => d.qid));
    const extra = Object.fromEntries(bank.filter((q) => !drawnIds.has(q.id)).map((q) => [q.id, 0]));
    const result = gradeAttempt(bank, drawn, { ...extra, ...answersWith(bank, drawn, 3), 'not-a-question': 1 });
    expect(result).toMatchObject({ correct: 3, total: 5, scorePct: 60, passed: false });
  });

  it('out-of-range, fractional and missing answers count as wrong', () => {
    const bank = makeBank(30);
    const drawn = drawExam(bank, 4, seeded(19));
    const [a, b, c] = drawn;
    const answers: Record<string, number> = { [a.qid]: 4, [b.qid]: -1, [c.qid]: rightIndex(bank, c) + 0.5 };
    expect(gradeAttempt(bank, drawn, answers)).toMatchObject({ correct: 0, total: 4, scorePct: 0, passed: false });
  });

  it('grades on displayed indexes, not original ones', () => {
    const bank = makeBank(4);
    const drawn: DrawnQuestion[] = [{ qid: 'q0002', order: [3, 2, 1, 0] }]; // q0002 is right at original 1, shown at 2
    expect(gradeAttempt(bank, drawn, { q0002: 2 }).correct).toBe(1);
    expect(gradeAttempt(bank, drawn, { q0002: 1 }).correct).toBe(0);
  });

  it('reviewTopics lists missed topics once', () => {
    const bank = makeBank(40);
    const drawn = drawExam(bank, 40, seeded(23));
    const answers = Object.fromEntries(
      drawn.map((d) => {
        const topic = byId(bank).get(d.qid)!.topic;
        const miss = topic === 'Lesson Two' || topic === 'Lesson Four';
        return [d.qid, miss ? wrongIndex(bank, d) : rightIndex(bank, d)];
      }),
    );
    const result = gradeAttempt(bank, drawn, answers);
    expect(result.reviewTopics).toEqual(['Lesson Two', 'Lesson Four']); // unique, in bank order
    expect(gradeAttempt(bank, drawn, answersWith(bank, drawn, 40)).reviewTopics).toEqual([]);
  });

  it('a perfect score passes with 100 and an empty exam never passes', () => {
    const bank = makeBank(10);
    const drawn = drawExam(bank, 5, seeded(29));
    expect(gradeAttempt(bank, drawn, answersWith(bank, drawn, 5))).toMatchObject({ scorePct: 100, passed: true });
    expect(gradeAttempt(bank, [], {})).toMatchObject({ correct: 0, total: 0, scorePct: 0, passed: false });
  });

  it('prototype keys in answers are harmless', () => {
    const bank = makeBank(4);
    const drawn: DrawnQuestion[] = [{ qid: 'q0001', order: [0, 1, 2, 3] }];
    const answers = JSON.parse('{"__proto__": 0, "constructor": 0}') as Record<string, number>;
    expect(gradeAttempt(bank, drawn, answers).correct).toBe(0);
  });
});

describe('parseAnswers (input from the browser)', () => {
  it('accepts an object of string to integer', () => {
    expect(parseAnswers({ q1: 0, q2: 3 })).toEqual({ q1: 0, q2: 3 });
    expect(parseAnswers({})).toEqual({});
  });

  it('rejects anything else', () => {
    for (const bad of [null, undefined, 'x', 3, [1, 2], { q1: '1' }, { q1: 1.5 }, { q1: null }, { q1: Number.NaN }, { q1: Infinity }]) {
      expect(parseAnswers(bad)).toBeNull();
    }
  });

  it('rejects oversized payloads', () => {
    const big = Object.fromEntries(Array.from({ length: 501 }, (_, i) => [`q${i}`, 0]));
    expect(parseAnswers(big)).toBeNull();
    expect(parseAnswers({ ['x'.repeat(101)]: 0 })).toBeNull();
  });
});

describe('parseDrawn (R7: JSON may come back as a string)', () => {
  const drawn: DrawnQuestion[] = [
    { qid: 'a', order: [1, 0, 2] },
    { qid: 'b', order: [0, 1] },
  ];

  it('reads an already-parsed value or a JSON string the same way', () => {
    expect(parseDrawn(drawn)).toEqual(drawn);
    expect(parseDrawn(JSON.stringify(drawn))).toEqual(drawn);
  });

  it('throws on a malformed value', () => {
    expect(() => parseDrawn('not json')).toThrow();
    expect(() => parseDrawn('{"qid":"a"}')).toThrow();
    expect(() => parseDrawn([{ qid: 1, order: [0] }])).toThrow();
    expect(() => parseDrawn([{ qid: 'a', order: ['0'] }])).toThrow();
  });
});
