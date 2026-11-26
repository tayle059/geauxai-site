'use client';
import { useEffect, useRef, useState } from 'react';
import { SITE, TOPICS, WORKSHOPS } from '@/lib/site';

// Builds a plain-text project brief in the visitor's browser. Nothing is sent or stored.
export default function BriefWorksheet({ initialService = 'intro', initialWorkshop = '' }: { initialService?: string; initialWorkshop?: string }) {
  const [business, setBusiness] = useState('');
  const [service, setService] = useState(TOPICS.some((t) => t.id === initialService) ? initialService : 'intro');
  const [workshop, setWorkshop] = useState(WORKSHOPS.some((w) => w.id === initialWorkshop) ? initialWorkshop : '');
  const [task, setTask] = useState('');
  const [goal, setGoal] = useState('');
  const [brief, setBrief] = useState<string | null>(null);
  const [taskError, setTaskError] = useState(false);
  const previewRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (brief) previewRef.current?.focus();
  }, [brief]);

  function build() {
    const t = TOPICS.find((x) => x.id === service) ?? TOPICS[0];
    const lines = [SITE.name.toUpperCase(), `Consultation brief | ${SITE.location}`, ''];
    if (business.trim()) lines.push(`Business: ${business.trim()}`, '');
    lines.push(`Topic to discuss: ${t.name}`);
    if (t.id === 'workshop') lines.push(`Workshop: ${WORKSHOPS.find((w) => w.id === workshop)?.name ?? 'Not sure yet, help me choose'}`);
    lines.push('Consultation: free, with no time limit');
    lines.push('', 'Task to improve', task.trim());
    if (goal.trim()) lines.push('', 'Desired result', goal.trim());
    lines.push('', 'Questions for our conversation', 'How often does the task come up?', 'What information may staff use?', 'Who checks the result?', 'How will we tell whether the change helped?');
    return lines.join('\n');
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!task.trim()) { setTaskError(true); return; }
    setTaskError(false);
    setBrief(build());
  }

  function download(text: string) {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'geaux-ai-project-brief.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const blank = () =>
    [`${SITE.name.toUpperCase()}`, 'Project brief worksheet', '', 'Business (optional):', '', 'Topic to discuss:', '', 'What task would you like to improve? How often does it come up?', '', '', 'What would a better result look like?', ''].join('\n');

  if (brief) {
    return (
      <div className="card">
        <h3 ref={previewRef} tabIndex={-1}>Your project brief</h3>
        <p className="muted no-print">Keep a copy for your meeting. You can also select and copy the text below.</p>
        <pre className="notebook">{brief}</pre>
        <div className="btn-row no-print">
          <button type="button" className="btn btn-primary" onClick={() => download(brief)}>Download .txt</button>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>Print brief</button>
          <button type="button" className="btn btn-secondary" onClick={() => setBrief(null)}>Edit brief</button>
        </div>
      </div>
    );
  }

  return (
    <form className="card form" onSubmit={onSubmit} noValidate>
      <span className="tab">Worksheet</span>
      <h3>Your meeting worksheet</h3>
      <p>Write down one task, who does it now, and what you’d like to improve. Only the task is required. Use a general example and leave out customer details.</p>
      <div className="field">
        <label htmlFor="bw-business">Business name <span className="muted">(optional)</span></label>
        <input className="input" id="bw-business" value={business} onChange={(e) => setBusiness(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="bw-service">What would you like to discuss?</label>
        <select className="select" id="bw-service" value={service} onChange={(e) => setService(e.target.value)}>
          {TOPICS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>
      {service === 'workshop' && (
        <div className="field">
          <label htmlFor="bw-workshop">Which workshop? <span className="muted">(optional)</span></label>
          <select className="select" id="bw-workshop" value={workshop} onChange={(e) => setWorkshop(e.target.value)}>
            <option value="">Not sure yet, help me choose</option>
            {WORKSHOPS.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </div>
      )}
      <div className="field">
        <label htmlFor="bw-task">What task would you like to improve?</label>
        <span className="hint" id="bw-task-hint">Include how often it comes up, if you know.</span>
        <textarea className="textarea" id="bw-task" value={task} onChange={(e) => setTask(e.target.value)} aria-describedby={taskError ? 'bw-task-hint bw-task-error' : 'bw-task-hint'} aria-invalid={taskError || undefined} />
        {taskError && <p className="error" id="bw-task-error">Please describe one task.</p>}
      </div>
      <div className="field">
        <label htmlFor="bw-goal">What would a better result look like? <span className="muted">(optional)</span></label>
        <textarea className="textarea" id="bw-goal" value={goal} onChange={(e) => setGoal(e.target.value)} />
      </div>
      <div className="btn-row">
        <button type="submit" className="btn btn-primary">Preview my brief</button>
        <button type="button" className="btn btn-secondary" onClick={() => download(blank())}>Download blank brief</button>
      </div>
    </form>
  );
}
