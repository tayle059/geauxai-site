'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  compCourse,
  lookupBadgeForRevoke,
  revokeBadgeAction,
  type AdminActionResult,
  type BadgeLookupResult,
} from '@/lib/learn/admin-actions';

type Status = { kind: 'idle' | 'working' } | { kind: 'done'; result: AdminActionResult };

const SERVER_ERROR = { ok: false, error: 'Something went wrong. Please try again.' } as const;

function Result({ status }: { status: Status }) {
  return (
    <div aria-live="polite">
      {status.kind === 'done' && (
        <p className={`status${status.result.ok ? '' : ' is-error'}`}>{status.result.ok ? status.result.message : status.result.error}</p>
      )}
    </div>
  );
}

/** Comp a course: free lifetime access for the account with this email. */
export function CompForm({ courses }: { courses: { slug: string; title: string }[] }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setStatus({ kind: 'working' });
    let result: AdminActionResult;
    try {
      result = await compCourse(String(data.get('email') ?? ''), String(data.get('course') ?? ''));
    } catch {
      result = SERVER_ERROR;
    }
    setStatus({ kind: 'done', result });
    if (result.ok) {
      form.reset();
      router.refresh();
    }
  }

  return (
    <form className="form" onSubmit={onSubmit}>
      <div className="field">
        <label htmlFor="comp-email">Student email</label>
        <input className="input" id="comp-email" name="email" type="email" autoComplete="off" required />
      </div>
      <div className="field">
        <label htmlFor="comp-course">Course</label>
        <select className="select" id="comp-course" name="course" required defaultValue={courses[0]?.slug}>
          {courses.map((course) => (
            <option key={course.slug} value={course.slug}>
              {course.title}
            </option>
          ))}
        </select>
      </div>
      <div>
        <button className="btn btn-primary" type="submit" disabled={status.kind === 'working'}>
          {status.kind === 'working' ? 'Granting…' : 'Comp this course'}
        </button>
      </div>
      <Result status={status} />
    </form>
  );
}

/**
 * Revoke a badge, in two steps so the wrong badge is never revoked by a typo: enter the id and look it
 * up, then confirm the student's name and course with a reason. The reason is kept for admins only.
 * The server action re-validates everything on confirm.
 */
export function RevokeBadgeForm() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [found, setFound] = useState<{ badgeId: string; displayName: string; courseTitle: string } | null>(null);

  async function onLookup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus({ kind: 'working' });
    let result: BadgeLookupResult;
    try {
      result = await lookupBadgeForRevoke(String(data.get('badgeId') ?? ''));
    } catch {
      result = SERVER_ERROR;
    }
    if (result.ok) {
      setFound({ badgeId: result.badgeId, displayName: result.displayName, courseTitle: result.courseTitle });
      setStatus({ kind: 'idle' });
    } else {
      setStatus({ kind: 'done', result });
    }
  }

  async function onConfirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!found) return;
    const data = new FormData(event.currentTarget);
    setStatus({ kind: 'working' });
    let result: AdminActionResult;
    try {
      result = await revokeBadgeAction(found.badgeId, String(data.get('reason') ?? ''));
    } catch {
      result = SERVER_ERROR;
    }
    setStatus({ kind: 'done', result });
    if (result.ok) {
      setFound(null);
      router.refresh();
    }
  }

  function cancel() {
    setFound(null);
    setStatus({ kind: 'idle' });
  }

  if (found) {
    return (
      <form className="form" onSubmit={onConfirm}>
        <p>
          <strong>
            Revoke {found.displayName}&rsquo;s badge for {found.courseTitle}?
          </strong>{' '}
          <span className="muted">
            Badge <code>{found.badgeId}</code>
          </span>
        </p>
        <div className="field">
          <label htmlFor="revoke-reason">Reason</label>
          <span className="hint" id="revoke-reason-hint">
            Up to 200 characters. Only admins see it.
          </span>
          <input className="input" id="revoke-reason" name="reason" autoComplete="off" maxLength={200} required aria-describedby="revoke-reason-hint" />
        </div>
        <div className="btn-row">
          <button className="btn btn-primary" type="submit" disabled={status.kind === 'working'}>
            {status.kind === 'working' ? 'Revoking…' : 'Confirm revoke'}
          </button>
          <button className="btn btn-secondary" type="button" onClick={cancel} disabled={status.kind === 'working'}>
            Cancel
          </button>
        </div>
        <Result status={status} />
      </form>
    );
  }

  return (
    <form className="form" onSubmit={onLookup}>
      <div className="field">
        <label htmlFor="revoke-id">Badge id</label>
        <span className="hint" id="revoke-id-hint">
          The 22 characters at the end of the badge link, or copy one from the badges table below.
        </span>
        <input className="input" id="revoke-id" name="badgeId" autoComplete="off" spellCheck={false} maxLength={40} required aria-describedby="revoke-id-hint" />
      </div>
      <div>
        <button className="btn btn-secondary" type="submit" disabled={status.kind === 'working'}>
          {status.kind === 'working' ? 'Looking up…' : 'Find badge'}
        </button>
      </div>
      <Result status={status} />
    </form>
  );
}
