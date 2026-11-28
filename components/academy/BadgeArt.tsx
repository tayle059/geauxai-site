import type { Course } from '@/lib/learn/types';

const GREEN = '#1F4D3A';
const GOLD = '#E2B23C';
const CREAM = '#FBF6EC';
const MUTED = '#56665D';

const DISPLAY_FONT = "'Fraunces Variable', Georgia, 'Times New Roman', serif";
const BODY_FONT = "'Public Sans Variable', system-ui, -apple-system, 'Segoe UI', sans-serif";

/** Widest a line of title text may be inside the cream disc, in viewBox units. */
const LINE_WIDTH = 320;
/** Average glyph width of the bold display serif, as a fraction of the font size (a little generous). */
const GLYPH_WIDTH = 0.58;
/** Type sizes to try, largest first, with the most lines each may use (big type stays short). */
const SIZES: { size: number; maxLines: number }[] = [
  { size: 46, maxLines: 2 },
  { size: 40, maxLines: 2 },
  { size: 34, maxLines: 3 },
  { size: 29, maxLines: 3 },
  { size: 25, maxLines: 3 },
  { size: 22, maxLines: 3 },
];

/** Greedy word wrap; null when any single word is wider than a line. */
function wrapWords(words: string[], maxChars: number): string[] | null {
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    if (word.length > maxChars) return null;
    if (!line) line = word;
    else if (line.length + 1 + word.length <= maxChars) line += ` ${word}`;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Splits a course title into at most 3 lines for the badge face and picks the type size: the largest
 * that fits. Only when even the smallest size overflows are words broken and the end replaced by "…".
 */
export function wrapTitle(title: string): { lines: string[]; fontSize: number } {
  const words = title.trim().split(/\s+/).filter(Boolean);
  for (const { size, maxLines } of SIZES) {
    const lines = wrapWords(words, Math.floor(LINE_WIDTH / (size * GLYPH_WIDTH)));
    if (lines && lines.length <= maxLines) return { lines, fontSize: size };
  }

  const { size } = SIZES[SIZES.length - 1];
  const maxChars = Math.floor(LINE_WIDTH / (size * GLYPH_WIDTH));
  const pieces = words.flatMap((word) => word.match(new RegExp(`.{1,${maxChars}}`, 'gu')) ?? []);
  const lines = wrapWords(pieces, maxChars) ?? [];
  if (lines.length <= 3) return { lines, fontSize: size };
  const last = lines[2];
  lines.length = 3;
  lines[2] = `${last.length >= maxChars ? last.slice(0, maxChars - 1) : last}…`;
  return { lines, fontSize: size };
}

/** Where the title block sits on the cream face, in viewBox units (shared with the share image). */
export function badgeLayout(title: string) {
  const { lines, fontSize } = wrapTitle(title);
  const lineHeight = fontSize * 1.14;
  const blockTop = 292 - (lines.length * lineHeight) / 2;
  return { lines, fontSize, lineHeight, blockTop };
}

type Props = {
  /** Only the title (and optionally the level) is drawn. */
  course: Pick<Course, 'title'> & Partial<Pick<Course, 'level'>>;
  /** Rendered width and height in CSS pixels; the drawing itself scales (600 units square). */
  size: number;
  /** Gives the internal gradient and text-path ids a prefix; set it when two badges share one page. */
  idPrefix?: string;
  /**
   * Draw the lettering (default). The share image renderer cannot draw SVG text, so it passes false
   * and sets the same lettering itself, using `badgeLayout` for the positions.
   */
  withText?: boolean;
  /** A revoked badge keeps its face but the lower lettering reads REVOKED instead of VERIFIED BADGE. */
  revoked?: boolean;
};

/**
 * The Geaux AI Academy badge: a green seal with a gold rim and the brand name set around it, a cream
 * face carrying the G-mark and the course title. Inline SVG, so it stays sharp at any size.
 */
export default function BadgeArt({ course, size, idPrefix = 'badge', withText = true, revoked = false }: Props) {
  const { lines, fontSize, lineHeight, blockTop } = badgeLayout(course.title);
  const goldId = `${idPrefix}-gold`;
  const greenId = `${idPrefix}-green`;
  const faceId = `${idPrefix}-face`;
  const topId = `${idPrefix}-top`;
  const bottomId = `${idPrefix}-bottom`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 600 600"
      width={size}
      height={size}
      role="img"
      aria-label={`${course.title} badge from Geaux AI`}
    >
      <defs>
        <linearGradient id={goldId} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor="#F4D77E" />
          <stop offset="0.5" stopColor={GOLD} />
          <stop offset="1" stopColor="#B88A26" />
        </linearGradient>
        <radialGradient id={greenId} cx="0.5" cy="0.38" r="0.7">
          <stop offset="0" stopColor="#2A6048" />
          <stop offset="0.6" stopColor={GREEN} />
          <stop offset="1" stopColor="#163A2B" />
        </radialGradient>
        <radialGradient id={faceId} cx="0.5" cy="0.4" r="0.75">
          <stop offset="0" stopColor="#FFFCF5" />
          <stop offset="1" stopColor={CREAM} />
        </radialGradient>
        {/* Top arc reads left to right over the crown; bottom arc reads left to right under the base. */}
        <path id={topId} d="M 84 300 A 216 216 0 0 1 516 300" />
        <path id={bottomId} d="M 64 300 A 236 236 0 0 0 536 300" />
      </defs>

      {/* rim and seal */}
      <circle cx="300" cy="300" r="297" fill={`url(#${goldId})`} />
      <circle cx="300" cy="300" r="287" fill={`url(#${greenId})`} />
      <circle cx="300" cy="300" r="277" fill="none" stroke={CREAM} strokeOpacity="0.4" strokeWidth="1.5" />
      <circle cx="300" cy="300" r="256" fill="none" stroke={GOLD} strokeWidth="3.5" strokeLinecap="round" pathLength="160" strokeDasharray="0.01 0.99" />

      {/* lettering band */}
      {withText ? (
        <>
          <text fill={CREAM} fontFamily={BODY_FONT} fontWeight="700" fontSize="27" letterSpacing="6.5" textAnchor="middle">
            <textPath href={`#${topId}`} startOffset="50%">
              GEAUX AI ACADEMY
            </textPath>
          </text>
          <text fill={GOLD} fontFamily={BODY_FONT} fontWeight="700" fontSize="22" letterSpacing="6" textAnchor="middle">
            <textPath href={`#${bottomId}`} startOffset="50%">
              {revoked ? 'REVOKED' : 'VERIFIED BADGE'}
            </textPath>
          </text>
        </>
      ) : null}
      <path d="M 76 300 l 9 -9 l 9 9 l -9 9 z" fill={GOLD} />
      <path d="M 506 300 l 9 -9 l 9 9 l -9 9 z" fill={GOLD} />

      {/* face */}
      <circle cx="300" cy="300" r="206" fill="none" stroke={`url(#${goldId})`} strokeWidth="4" />
      <circle cx="300" cy="300" r="200" fill={`url(#${faceId})`} />

      {/* the G-mark from the site logo */}
      <g transform="translate(264 122) scale(1.125)">
        <rect width="64" height="64" rx="16" fill={GREEN} />
        <path
          d="M42.5 22 A14 14 0 1 0 46 32 H34"
          fill="none"
          stroke={CREAM}
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M50 10 Q50.8 15.2 56 16 Q50.8 16.8 50 22 Q49.2 16.8 44 16 Q49.2 15.2 50 10 Z" fill={GOLD} />
      </g>

      {/* course title, rule and level */}
      {withText
        ? lines.map((line, index) => (
            <text
              key={index}
              data-title-line=""
              x="300"
              y={blockTop + (index + 0.5) * lineHeight}
              fill={GREEN}
              fontFamily={DISPLAY_FONT}
              fontWeight="700"
              fontSize={fontSize}
              textAnchor="middle"
              dominantBaseline="central"
            >
              {line}
            </text>
          ))
        : null}
      <rect x="240" y="388" width="120" height="3" rx="1.5" fill={`url(#${goldId})`} />
      {withText && course.level ? (
        <text x="300" y="424" fill={MUTED} fontFamily={BODY_FONT} fontWeight="700" fontSize="19" letterSpacing="4" textAnchor="middle">
          {course.level.toUpperCase()}
        </text>
      ) : null}
      <path d="M300 448 Q301.4 457 310 458.5 Q301.4 460 300 469 Q298.6 460 290 458.5 Q298.6 457 300 448 Z" fill={GOLD} />
    </svg>
  );
}
