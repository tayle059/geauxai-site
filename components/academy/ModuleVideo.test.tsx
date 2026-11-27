import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubAcademyEnv } from '@/test/stub-env';
import ModuleVideo from './ModuleVideo';

beforeEach(() => stubAcademyEnv({ BUNNY_LIBRARY_ID: '999', BUNNY_TOKEN_KEY: 'test-key' }));
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe('ModuleVideo', () => {
  it('embeds a signed Bunny URL that expires in four hours', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(1_700_000_000_000));
    render(<ModuleVideo videoId="abc-123" moduleTitle="Getting started" />);
    const frame = screen.getByTitle('Module introduction: Getting started');
    const src = new URL(frame.getAttribute('src')!);
    expect(src.origin + src.pathname).toBe('https://iframe.mediadelivery.net/embed/999/abc-123');
    expect(src.searchParams.get('expires')).toBe(String(1_700_000_000 + 4 * 60 * 60));
    expect(src.searchParams.get('token')).toMatch(/^[0-9a-f]{64}$/);
    expect(frame.getAttribute('allow')).toBe('accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture');
    expect(frame.getAttribute('loading')).toBe('lazy');
    expect(frame.hasAttribute('allowfullscreen')).toBe(true);
  });
});
