/** Course progress as a labelled meter. `pct` is 0 to 100; `label` names what is measured, e.g. "2 of 4 lessons complete". */
export default function ProgressBar({ pct, label }: { pct: number; label: string }) {
  const value = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <div className="progress">
      <div className="progress-head">
        <span className="progress-label">{label}</span>
        <span className="progress-pct">{value}%</span>
      </div>
      <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-label={label}>
        <span className="progress-fill" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
