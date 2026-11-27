'use client';

import { useEffect, useId, useRef, useState } from 'react';
import KitCard from './KitCard';

/**
 * One practice question. Practice only: the answer is never stored or sent anywhere, and nothing
 * here counts toward an exam.
 */
export default function QuickCheck({
  question,
  options,
  correct,
  explain,
}: {
  question: string;
  options: string[];
  correct: number;
  explain: string;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const questionId = useId();
  const first = useRef<HTMLButtonElement>(null);
  const reset = useRef(false);

  // "Try again" removes the button the student pressed, so move focus to the first option.
  useEffect(() => {
    if (picked === null && reset.current) {
      reset.current = false;
      first.current?.focus();
    }
  }, [picked]);

  const answered = picked !== null;
  const right = picked === correct;

  return (
    <KitCard eyebrow="Quick check" kind="check">
      <p className="kit-question" id={questionId}>
        {question}
      </p>

      <div className="kit-options" role="group" aria-labelledby={questionId}>
        {options.map((option, i) => {
          const state = !answered || picked !== i ? 'open' : right ? 'right' : 'wrong';
          return (
            <button
              key={i}
              type="button"
              ref={i === 0 ? first : undefined}
              className="kit-option"
              data-state={state}
              aria-pressed={picked === i}
              aria-disabled={answered && picked !== i ? true : undefined}
              onClick={() => {
                if (!answered) setPicked(i);
              }}
            >
              <span className="kit-option-mark" aria-hidden="true">
                {String.fromCharCode(65 + i)}
              </span>
              <span>{option}</span>
            </button>
          );
        })}
      </div>

      <div className="kit-status" role="status" aria-live="polite">
        {answered ? (
          <>
            <p className="kit-verdict" data-state={right ? 'right' : 'wrong'}>
              {right ? 'That is right.' : 'Not quite. Have another look at the options.'}
            </p>
            <p className="kit-explain-text">{explain}</p>
          </>
        ) : null}
      </div>

      {answered ? (
        <div className="kit-actions">
          <button
            type="button"
            className="btn btn-secondary kit-btn"
            onClick={() => {
              reset.current = true;
              setPicked(null);
            }}
          >
            Try again
          </button>
        </div>
      ) : null}
    </KitCard>
  );
}
