import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getCourses = vi.fn();
vi.mock('@/lib/learn/catalog', () => ({ getCourses: (...args: unknown[]) => getCourses(...args) }));

import { academySitemapEntries } from './launch';
import { ACADEMY } from '@/lib/academy';

const published = { slug: 'ai-basics', draft: false };
const draft = { slug: 'secret-draft', draft: true };

beforeEach(() => {
  // Mirror the real catalog: drafts only when asked for.
  getCourses.mockImplementation(({ includeDrafts }: { includeDrafts: boolean }) =>
    [published, draft].filter((c) => includeDrafts || !c.draft),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  getCourses.mockReset();
});

describe('academySitemapEntries', () => {
  it('sitemap has no academy URLs while hidden', () => {
    for (const value of ['', 'false', 'TRUE', '1']) {
      vi.stubEnv('LEARN_PUBLIC', value);
      expect(academySitemapEntries()).toEqual([]);
    }
    vi.unstubAllEnvs();
    delete process.env.LEARN_PUBLIC;
    expect(academySitemapEntries()).toEqual([]);
  });

  it('sitemap lists learn and non-draft courses when public', () => {
    vi.stubEnv('LEARN_PUBLIC', 'true');
    const entries = academySitemapEntries();
    expect(entries.map((e) => e.url)).toEqual([`${ACADEMY.url}/learn`, `${ACADEMY.url}/learn/ai-basics`]);
    for (const e of entries) {
      expect(e.priority).toBe(0.7);
      expect(e.changeFrequency).toBe('monthly');
    }
  });

  it('draft courses never appear in the sitemap', () => {
    vi.stubEnv('LEARN_PUBLIC', 'true');
    expect(getCourses).not.toHaveBeenCalledWith({ includeDrafts: true });
    expect(academySitemapEntries().some((e) => e.url.includes('secret-draft'))).toBe(false);
    expect(getCourses).toHaveBeenCalledWith({ includeDrafts: false });
  });

  it('never lists terms, account or badges pages', () => {
    vi.stubEnv('LEARN_PUBLIC', 'true');
    const urls = academySitemapEntries().map((e) => e.url).join(' ');
    expect(urls).not.toMatch(/\/(terms|account|badges)/);
  });

  it('fails closed to an empty list when the catalog throws', () => {
    vi.stubEnv('LEARN_PUBLIC', 'true');
    getCourses.mockImplementation(() => {
      throw new Error('boom');
    });
    expect(academySitemapEntries()).toEqual([]);
  });
});
