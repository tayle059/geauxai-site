'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { compCourse, revokeBadgeAction, type AdminActionResult } from '@/lib/learn/admin-actions';

type Status = { kind: 'idle' | 'working' } | { kind: 'done'; result: AdminActionResult };

const SERVER_ERROR: AdminActionResult = { ok: false, error: 'Something went wrong. Please try again.' };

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

/** Revoke a badge by id. The reason is kept for admins only. */
export function RevokeBadgeForm() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setStatus({ kind: 'working' });
    let result: AdminActionResult;
    try {
      result = await revokeBadgeAction(String(data.get('badgeId') ?? ''), String(data.get('reason') ?? ''));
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
        <label htmlFor="revoke-id">Badge id</label>
        <span className="hint" id="revoke-id-hint">
          The 22 characters at the end of the badge link, or copy one from the badges table below.
        </span>
        <input className="input" id="revoke-id" name="badgeId" autoComplete="off" spellCheck={false} maxLength={40} required aria-describedby="revoke-id-hint" />
      </div>
      <div className="field">
        <label htmlFor="revoke-reason">Reason</label>
        <span className="hint" id="revoke-reason-hint">
          Up to 200 characters. Only admins see it.
        </span>
        <input className="input" id="revoke-reason" name="reason" autoComplete="off" maxLength={200} required aria-describedby="revoke-reason-hint" />
      </div>
      <div>
        <button className="btn btn-secondary" type="submit" disabled={status.kind === 'working'}>
          {status.kind === 'working' ? 'Revoking…' : 'Revoke badge'}
        </button>
      </div>
      <Result status={status} />
    </form>
  );
}
