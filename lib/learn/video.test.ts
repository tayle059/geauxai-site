import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Course } from './types';
import { findCourseVideo, parseRange, videoPath } from './video';

const course = {
  slug: 'ai-basics',
  modules: [
    { slug: 'm1', title: 'M1', video: 'module-1-intro.mp4', recap: [], lessons: [] },
    { slug: 'm2', title: 'M2', recap: [], lessons: [] },
  ],
} as unknown as Course;

let dir: string;
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'videos-'));
  fs.mkdirSync(path.join(dir, 'ai-basics'));
  fs.writeFileSync(path.join(dir, 'ai-basics', 'module-1-intro.mp4'), 'video');
  fs.writeFileSync(path.join(dir, 'ai-basics', 'unlisted.mp4'), 'video');
  fs.writeFileSync(path.join(dir, 'secret.mp4'), 'video');
  vi.stubEnv('VIDEO_DIR', dir);
});
afterAll(() => {
  vi.unstubAllEnvs();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('videoPath', () => {
  it('points at the course’s video address', () => {
    expect(videoPath('ai-basics', 'module-1-intro.mp4')).toBe('/learn/ai-basics/video/module-1-intro.mp4');
  });
});

describe('findCourseVideo', () => {
  it('finds a video a module of this course lists', () => {
    expect(findCourseVideo(course, 'module-1-intro.mp4')).toBe(path.join(dir, 'ai-basics', 'module-1-intro.mp4'));
  });

  it('refuses files the course does not list, even if they exist', () => {
    expect(findCourseVideo(course, 'unlisted.mp4')).toBeNull();
  });

  it('refuses anything that is not a plain name', () => {
    for (const name of ['../secret.mp4', '..\\secret.mp4', 'ai-basics/module-1-intro.mp4', '.module.mp4', 'Module.mp4', 'module-1-intro.mp4.txt', '']) {
      expect(findCourseVideo(course, name), name).toBeNull();
    }
  });

  it('returns null when a listed file is missing', () => {
    const other = { ...course, slug: 'no-files' } as Course;
    expect(findCourseVideo(other, 'module-1-intro.mp4')).toBeNull();
  });
});

describe('parseRange', () => {
  it('reads the common forms', () => {
    expect(parseRange(null, 1000)).toBeNull();
    expect(parseRange('bytes=0-99', 1000)).toEqual({ start: 0, end: 99 });
    expect(parseRange('bytes=500-', 1000)).toEqual({ start: 500, end: 999 });
    expect(parseRange('bytes=-200', 1000)).toEqual({ start: 800, end: 999 });
    expect(parseRange('bytes=900-5000', 1000)).toEqual({ start: 900, end: 999 });
    expect(parseRange('bytes=-5000', 1000)).toEqual({ start: 0, end: 999 });
  });

  it('rejects ranges it cannot satisfy', () => {
    for (const header of ['bytes=1000-', 'bytes=5-2', 'bytes=-', 'bytes=-0', 'items=0-1', 'bytes=0-1,5-6', 'nonsense']) {
      expect(parseRange(header, 1000), header).toBe('invalid');
    }
    expect(parseRange('bytes=0-1', 0)).toBe('invalid');
  });
});
