import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubAcademyEnv } from '@/test/stub-env';
import { signedEmbedUrl } from './video';

beforeEach(() => stubAcademyEnv({ BUNNY_LIBRARY_ID: '999', BUNNY_TOKEN_KEY: 'test-key' }));
afterEach(() => vi.unstubAllEnvs());

describe('video', () => {
  it('signedEmbedUrl uses the Bunny token formula', () => {
    expect(signedEmbedUrl('abc-123', 1700000000)).toBe(
      'https://iframe.mediadelivery.net/embed/999/abc-123?token=754a652e752913c07cba244d5a2265195773a17ba0c994ad81dbbf1b54e9817c&expires=1700000000',
    );
  });
});
