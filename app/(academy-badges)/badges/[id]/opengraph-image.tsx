import { ImageResponse } from 'next/og';
import { canSeeBadges, getViewerOrNull } from '@/lib/visibility';
import BadgeArt, { badgeLayout } from '@/components/academy/BadgeArt';
import type { Course } from '@/lib/learn/types';
import { getBadge, isBadgeId, isRevoked } from '@/lib/learn/badges';

export const alt = 'Geaux AI Academy verified badge';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const GREEN = '#1F4D3A';
const GOLD = '#E2B23C';
const CREAM = '#FBF6EC';
const MUTED = '#56665D';
const ERROR = '#A8321C';

/** The badge is drawn at 470px from a 600-unit drawing. */
const BADGE = 470;
const K = BADGE / 600;

/** Rough advance widths of Geist bold capitals, in em, so spaced lettering looks even. */
const capWidth = (char: string) => (char === ' ' ? 0.3 : char === 'I' ? 0.26 : 'MW'.includes(char) ? 0.86 : 0.64);

/**
 * Lettering set around the seal, one rotated letter at a time. ImageResponse cannot draw SVG text or
 * text on a path, so this recreates the arcs from positioned divs.
 */
function arcLetters(text: string, radius: number, fontSize: number, tracking: number, color: string, side: 'top' | 'bottom') {
  const advances = [...text].map((char) => capWidth(char) * fontSize + tracking);
  const total = advances.reduce((sum, advance) => sum + advance, 0) / radius;
  const box = fontSize * 1.6;
  let travelled = 0;
  return [...text].map((char, index) => {
    const angle = -total / 2 + (travelled + advances[index] / 2) / radius;
    travelled += advances[index];
    const x = 300 + radius * Math.sin(angle);
    const y = side === 'top' ? 300 - radius * Math.cos(angle) : 300 + radius * Math.cos(angle);
    const turn = side === 'top' ? angle : -angle;
    return (
      <div
        key={index}
        style={{
          position: 'absolute',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          left: (x - box / 2) * K,
          top: (y - box / 2) * K,
          width: box * K,
          height: box * K,
          fontSize: fontSize * K,
          fontWeight: 700,
          color,
          transform: `rotate(${turn}rad)`,
        }}
      >
        {char === ' ' ? '' : char}
      </div>
    );
  });
}

/** Centered line of text at a vertical position given in drawing units. */
const centered = (text: string, y: number, height: number, style: Record<string, string | number>) => (
  <div
    key={`${text}-${y}`}
    style={{ position: 'absolute', display: 'flex', alignItems: 'center', justifyContent: 'center', left: 0, width: BADGE, top: (y - height / 2) * K, height: height * K, ...style }}
  >
    {text}
  </div>
);

/** The seal for the share image: the drawing without its SVG text, with the lettering laid over it. */
function OgBadge({ course, revoked }: { course: Pick<Course, 'title' | 'level'>; revoked: boolean }) {
  const { lines, fontSize, lineHeight, blockTop } = badgeLayout(course.title);
  return (
    <div style={{ position: 'relative', display: 'flex', width: BADGE, height: BADGE }}>
      {BadgeArt({ course, size: BADGE, withText: false, revoked })}
      {arcLetters('GEAUX AI ACADEMY', 226, 27, 6.5, CREAM, 'top')}
      {arcLetters(revoked ? 'REVOKED' : 'VERIFIED BADGE', 226, 22, 6, GOLD, 'bottom')}
      {lines.map((line, index) =>
        centered(line, blockTop + (index + 0.5) * lineHeight, lineHeight, { fontSize: fontSize * K, fontWeight: 700, color: GREEN }),
      )}
      {course.level ? centered(course.level.toUpperCase(), 424, 28, { fontSize: 19 * K, fontWeight: 700, color: MUTED, letterSpacing: 4 * K }) : null}
    </div>
  );
}

const notFound = () => new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });

/** Type sizes step down with length so a long name or title still fits on a few lines. */
const nameSize = (name: string) => (name.length <= 16 ? 76 : name.length <= 26 ? 60 : 46);
const titleSize = (title: string) => (title.length <= 36 ? 40 : title.length <= 60 ? 34 : 28);

/**
 * 1200x630 share image for a badge. This is a metadata route, which the group layout never wraps, so it
 * applies the badge visibility rule itself (R2): public once the academy is public or has launched
 * (LEARN_LAUNCHED), admins only before that, 404 for anyone else. It fails closed: if the environment
 * or the session cannot be read, the visitor is treated as not allowed. When badges are open to all, no
 * session is read. ImageResponse only loads its bundled Geist font, so the text here is Geist, not Fraunces.
 */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  if (!canSeeBadges(null) && !canSeeBadges(await getViewerOrNull())) return notFound();

  const { id } = await params;
  if (!isBadgeId(id)) return notFound();
  const found = await getBadge(id);
  if (!found) return notFound();

  const { badge, course } = found;
  const revoked = isRevoked(badge);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          background: CREAM,
          padding: '0 72px',
          gap: 64,
          borderTop: `14px solid ${GREEN}`,
          borderBottom: `14px solid ${GOLD}`,
        }}
      >
        <div style={{ display: 'flex', opacity: revoked ? 0.4 : 1 }}><OgBadge course={course} revoked={revoked} /></div>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: 4,
              textTransform: 'uppercase',
              color: revoked ? ERROR : GREEN,
            }}
          >
            {revoked ? 'Badge revoked · Geaux AI' : 'Verified badge · Geaux AI'}
          </div>
          <div
            style={{
              display: 'flex',
              marginTop: 28,
              fontSize: nameSize(badge.displayName),
              fontWeight: 700,
              lineHeight: 1.08,
              color: GREEN,
              maxHeight: 240,
              overflow: 'hidden',
            }}
          >
            {badge.displayName}
          </div>
          <div style={{ display: 'flex', width: 120, height: 5, borderRadius: 3, background: GOLD, marginTop: 28 }} />
          <div style={{ display: 'flex', marginTop: 24, fontSize: 28, color: MUTED }}>earned the badge for</div>
          <div
            style={{
              display: 'flex',
              marginTop: 8,
              fontSize: titleSize(course.title),
              fontWeight: 700,
              lineHeight: 1.15,
              color: '#1E2B24',
              maxHeight: 140,
              overflow: 'hidden',
            }}
          >
            {course.title}
          </div>
          <div style={{ display: 'flex', marginTop: 36, fontSize: 24, color: MUTED }}>geauxaiacademy.com</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
