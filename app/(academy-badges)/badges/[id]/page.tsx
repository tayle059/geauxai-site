import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import BadgeArt from '@/components/academy/BadgeArt';
import CopyLinkButton from '@/components/academy/CopyLinkButton';
import { badgeUrl, formatBadgeDate, getBadge, isBadgeId, isRevoked, linkedInAddUrl } from '@/lib/learn/badges';
import { requireBadgeVisibility } from '@/lib/visibility';
import '@/components/academy/badge.css';

type Props = { params: Promise<{ id: string }> };

const CHECK = (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Share title and description; runs behind the same guard as the page (R10). noindex comes from the group layout. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await requireBadgeVisibility();
  const { id } = await params;
  const found = isBadgeId(id) ? await getBadge(id) : null;
  if (!found) return {};
  const { badge, course } = found;
  const title = `${badge.displayName} — ${course.title} badge`;
  const description = `${badge.displayName} earned the ${course.title} badge from Geaux AI Academy on ${formatBadgeDate(badge.issuedAt)}. Verify it here.`;
  return {
    title,
    description,
    openGraph: { title: `${title} | Geaux AI`, description, type: 'website', url: badgeUrl(badge.id) },
    twitter: { card: 'summary_large_image', title: `${title} | Geaux AI`, description },
  };
}

export default async function BadgePage({ params }: Props) {
  await requireBadgeVisibility();
  const { id } = await params;
  const found = isBadgeId(id) ? await getBadge(id) : null;
  if (!found) notFound();

  const { badge, course } = found;
  const revoked = isRevoked(badge);
  const url = badgeUrl(badge.id);

  return (
    <section className="section">
      <div className="container">
        <span className="eyebrow">Geaux AI Academy</span>
        <div className="badge-layout">
          <div className={revoked ? 'badge-art is-revoked' : 'badge-art'}>
            <BadgeArt course={course} size={360} revoked={revoked} />
          </div>

          <div className="badge-details">
            {revoked ? (
              <p className="badge-status badge-status-revoked">Revoked on {formatBadgeDate(badge.revokedAt!)}</p>
            ) : (
              <p className="badge-status badge-status-valid">
                {CHECK}
                <span>Valid</span>
              </p>
            )}

            <h1 className="badge-name">{badge.displayName}</h1>
            <p className="lead">
              {revoked ? 'earned' : 'has earned'} the <strong>{course.title}</strong> badge.
            </p>
            {revoked ? (
              <p className="badge-note">This badge has been revoked and no longer counts as a valid credential.</p>
            ) : null}

            <dl className="badge-facts">
              <div>
                <dt>Issued</dt>
                <dd>{formatBadgeDate(badge.issuedAt)}</dd>
              </div>
              <div>
                <dt>Issued by</dt>
                <dd>Geaux AI</dd>
              </div>
              <div>
                <dt>Level</dt>
                <dd>{course.level}</dd>
              </div>
            </dl>

            {course.skills.length > 0 ? (
              <div className="badge-skills">
                <h2>Skills covered</h2>
                <ul className="checklist">
                  {course.skills.map((skill) => (
                    <li key={skill}>
                      {CHECK}
                      <span>{skill}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="badge-actions">
              {revoked ? null : (
                <a className="btn btn-primary" href={linkedInAddUrl(badge, course)} target="_blank" rel="noopener noreferrer">
                  Add to LinkedIn profile
                </a>
              )}
              <CopyLinkButton url={url} />
            </div>

            <p className="badge-fineprint">
              Geaux AI Academy badges are issued only to students who pass the course&apos;s final exam. This page is
              the public record: if it shows Valid, the badge is genuine.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
