import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import type { Course } from '@/lib/learn/types';

// Module videos are plain MP4 files served by the academy itself, behind the same access check as the
// lessons. They live in private-videos/<course slug>/ (never in public/, which anyone can download),
// are left out of git, and travel to the server in the deploy archive.

/** Where the video files live. VIDEO_DIR overrides it (tests, or a different folder on the server). */
export function videoRoot(): string {
  return process.env.VIDEO_DIR || path.join(process.cwd(), 'private-videos');
}

/** Only plain names like "module-1-intro.mp4": no folders, no dots at the start, nothing else. */
const SAFE_NAME = /^[a-z0-9][a-z0-9_-]*\.mp4$/;

/** The address a lesson page plays a module video from. */
export function videoPath(courseSlug: string, file: string): string {
  return `/learn/${courseSlug}/video/${encodeURIComponent(file)}`;
}

/**
 * The file on disk for a video this course lists, or null. Only names a module of this course names
 * are served, so no other file can be reached through the video address.
 */
export function findCourseVideo(course: Course, file: string): string | null {
  if (!SAFE_NAME.test(file)) return null;
  if (!course.modules.some((m) => m.video === file)) return null;
  const full = path.join(videoRoot(), course.slug, file);
  try {
    return fs.statSync(full).isFile() ? full : null;
  } catch {
    return null;
  }
}

export type ByteRange = { start: number; end: number };

/**
 * Reads a single HTTP Range header ("bytes=0-99", "bytes=100-", "bytes=-500") against a file size.
 * Returns null for no range (send the whole file), or "invalid" when it cannot be satisfied.
 */
export function parseRange(header: string | null, size: number): ByteRange | null | 'invalid' {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === '' && m[2] === '') || size === 0) return 'invalid';
  let start: number;
  let end: number;
  if (m[1] === '') {
    const suffix = Number(m[2]);
    if (suffix === 0) return 'invalid';
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size) return 'invalid';
  return { start, end };
}
