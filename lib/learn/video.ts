import 'server-only';
import { createHash } from 'node:crypto';
import { env } from '@/lib/env';

/** How long a signed embed URL stays valid, in seconds (4 hours). */
export const VIDEO_URL_TTL_SECONDS = 4 * 60 * 60;

/**
 * Bunny Stream token-authenticated embed URL for a module video:
 * token = sha256hex(BUNNY_TOKEN_KEY + videoId + expires). Server-only: the token key never leaves the server.
 */
export function signedEmbedUrl(videoId: string, expiresUnix: number): string {
  const token = createHash('sha256').update(`${env.BUNNY_TOKEN_KEY}${videoId}${expiresUnix}`).digest('hex');
  return `https://iframe.mediadelivery.net/embed/${env.BUNNY_LIBRARY_ID}/${videoId}?token=${token}&expires=${expiresUnix}`;
}
