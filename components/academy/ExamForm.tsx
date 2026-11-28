'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import BadgeArt from '@/components/academy/BadgeArt';
import { startAttempt, submitAttempt } from '@/lib/learn/exam-actions';
import type { ClientQuestion, ExamResult } from '@/lib/learn/exam';
import type { Course } from '@/lib/learn/types';

type Attempt = { attemptId: string; questions: ClientQuestion[] };

type Props = {
  courseSlug: string;
  course: Pick<Course, 'title' | 'level'>;
  /** Lesson title to lesson URL, so each topic to review links to its lesson. */
  lessonLinks: Record<string, string>;
};

/**
 * The final exam, one question per screen. It only ever holds the questions as the server sends them
 * (options in displayed order, no answer key); grading happens on the server.
 */
export default function ExamForm({ courseSlug, course, lessonLinks }: Props) {
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<ExamResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const focusTarget = useRef<HTMLElement>(null);

  // Move focus to the new question or the result, so keyboard and screen-reader users land on it.
  useEffect(() => {
    if (attempt || result) focusTarget.current?.focus();
  }, [attempt, index, result]);

  async function begin() {
    setBusy(true);
    setError(null);
    try {
      const started = await startAttempt(courseSlug);
      setAttempt(started);
      setIndex(0);
      setAnswers({});
      setResult(null);
      setNudge(false);
    } catch {
      setError('We could not start the exam. Please try again in a moment.');
    } finally {
      setBusy(false);
    }
  }

  async function finish(current: Attempt) {
    setBusy(true);
    setError(null);
    try {
      const submitted = await submitAttempt(current.attemptId, answers);
      if ('incomplete' in submitted) setError(submitted.message);
      else setResult(submitted);
    } catch {
      setError('We could not submit your answers. Your answers are still here; please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return result.passed ? (
      <PassScreen result={result} course={course} focusRef={focusTarget} idPrefix={`exam-${attempt?.attemptId ?? 'pass'}`} />
    ) : (
      <section className="exam-result card" aria-labelledby="exam-result-heading">
        <h2 id="exam-result-heading" ref={focusTarget as React.RefObject<HTMLHeadingElement>} tabIndex={-1}>
          You scored {result.scorePct}%
        </h2>
        <p className="exam-result-lead">You need 80% to pass.</p>
        <p>
          No waiting: you can try again right now. Each try draws a fresh set of questions, so a quick look at
          these lessons is the best way to get ready.
        </p>
        {result.reviewTopics.length > 0 ? (
          <div className="exam-review">
            <h3 id="exam-review-heading">Topics to review</h3>
            <ul aria-labelledby="exam-review-heading">
              {result.reviewTopics.map((topic) => (
                <li key={topic}>
                  {lessonLinks[topic] ? <Link href={lessonLinks[topic]}>{topic}</Link> : <span>{topic}</span>}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="exam-actions">
          <button type="button" className="btn btn-primary" onClick={begin} disabled={busy}>
            {busy ? 'Starting…' : 'Try again'}
          </button>
          <Link className="btn btn-secondary" href={`/learn/${courseSlug}`}>
            Back to the course
          </Link>
        </div>
        <ErrorNote error={error} />
      </section>
    );
  }

  if (!attempt) {
    return (
      <div className="exam-start">
        <button type="button" className="btn btn-primary" onClick={begin} disabled={busy}>
          {busy ? 'Starting…' : 'Start the exam'}
        </button>
        <ErrorNote error={error} />
      </div>
    );
  }

  const { questions } = attempt;
  const question = questions[index];
  const last = index === questions.length - 1;
  const chosen = Object.hasOwn(answers, question.qid) ? answers[question.qid] : undefined;
  const scenarioId = `exam-scenario-${question.qid}`;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (chosen === undefined) {
      setNudge(true);
      return;
    }
    setNudge(false);
    if (last) void finish(attempt!);
    else setIndex(index + 1);
  }

  return (
    <form className="exam-question card" onSubmit={onSubmit} noValidate>
      <div className="exam-progress">
        <p className="exam-count" ref={focusTarget as React.RefObject<HTMLParagraphElement>} tabIndex={-1}>
          Question {index + 1} of {questions.length}
        </p>
        <span className="progress-track" aria-hidden="true">
          <span className="progress-fill" style={{ width: `${((index + 1) / questions.length) * 100}%` }} />
        </span>
      </div>

      {question.scenario ? (
        <p className="exam-scenario" id={scenarioId}>
          {question.scenario}
        </p>
      ) : null}

      <fieldset className="exam-fieldset" aria-describedby={question.scenario ? scenarioId : undefined}>
        <legend className="exam-prompt">{question.prompt}</legend>
        <div className="exam-options">
          {question.options.map((option, i) => (
            <label className="exam-option" key={`${question.qid}-${i}`}>
              <input
                type="radio"
                name={`exam-${question.qid}`}
                value={i}
                checked={chosen === i}
                onChange={() => {
                  setAnswers((prev) => ({ ...prev, [question.qid]: i }));
                  setNudge(false);
                }}
              />
              <span className="exam-option-mark" aria-hidden="true">
                {String.fromCharCode(65 + i)}
              </span>
              <span className="exam-option-text">{option}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="exam-status" role="status" aria-live="polite">
        {nudge ? <p className="exam-nudge">Choose an answer to continue.</p> : null}
      </div>

      <div className="exam-nav">
        {index > 0 ? (
          <button type="button" className="btn btn-secondary" onClick={() => {
              setNudge(false);
              setIndex(index - 1);
            }} disabled={busy}>
            Previous question
          </button>
        ) : null}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {last ? (busy ? 'Submitting…' : 'Submit exam') : 'Next question'}
        </button>
      </div>
      <ErrorNote error={error} />
    </form>
  );
}

function ErrorNote({ error }: { error: string | null }) {
  return error ? (
    <p className="exam-error" role="alert">
      {error}
    </p>
  ) : null;
}

function PassScreen({
  result,
  course,
  focusRef,
  idPrefix,
}: {
  result: ExamResult;
  course: Pick<Course, 'title' | 'level'>;
  focusRef: React.RefObject<HTMLElement | null>;
  idPrefix: string;
}) {
  return (
    <section className="exam-result exam-pass card" aria-labelledby="exam-pass-heading">
      <div className="exam-pass-art">
        <BadgeArt course={course} size={200} idPrefix={idPrefix} />
      </div>
      <div className="exam-pass-body">
        <h2 id="exam-pass-heading" ref={focusRef as React.RefObject<HTMLHeadingElement>} tabIndex={-1}>
          You passed — {result.scorePct}%
        </h2>
        <p className="exam-result-lead">
          You earned the <strong>{course.title}</strong> badge. Its public page lets anyone confirm it is genuine.
        </p>
        <div className="exam-actions">
          {result.badgeId ? (
            <Link className="btn btn-primary" href={`/badges/${result.badgeId}`}>
              View your badge
            </Link>
          ) : null}
          {result.linkedInUrl ? (
            <a className="btn btn-secondary" href={result.linkedInUrl} target="_blank" rel="noopener noreferrer">
              Add to LinkedIn<span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : null}
        </div>
      </div>
    </section>
  );
}
