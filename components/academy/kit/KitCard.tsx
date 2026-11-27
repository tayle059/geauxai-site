import { useId } from 'react';
import type { ReactNode } from 'react';

/**
 * Shared frame for every kit activity: a site `.card` with an eyebrow that names the activity.
 * The card is a labelled region so screen-reader users can find each activity from the lesson.
 */
export default function KitCard({
  eyebrow,
  kind,
  state,
  children,
}: {
  eyebrow: string;
  /** Short slug used for the CSS modifier, e.g. "spot" gives `kit-spot`. */
  kind: string;
  /** Optional state modifier such as "done"; styled via `data-state`. */
  state?: string;
  children: ReactNode;
}) {
  const labelId = useId();
  return (
    <section className={`card kit kit-${kind}`} aria-labelledby={labelId} data-state={state}>
      <p className="eyebrow" id={labelId}>
        {eyebrow}
      </p>
      {children}
    </section>
  );
}
