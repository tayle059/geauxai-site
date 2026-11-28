import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOG_DESCRIPTION, CATALOG_TITLE, catalogMetadata, courseMetadata } from '@/lib/learn/seo';
import type { Course } from '@/lib/learn/types';

// The catalog and course pages are what the public sitemap lists, so they become indexable once the
// academy is public. Everything else stays noindex. generateMetadata runs behind the page guard (R10).
const mocks = vi.hoisted(() => ({ requireAcademy: vi.fn() }));
vi.mock('@/lib/visibility', () => ({ requireAcademy: mocks.requireAcademy }));

vi.mock('@/content/courses', () => {
  const lesson = { slug: 'a', title: 'Lesson A', minutes: 5, file: 'a.mdx', load: async () => ({ default: () => null }) };
  const base = { subtitle: 'Sub', level: 'Beginner', hours: 1, priceCents: 4900, skills: [], examSize: 5 };
  const modules = [{ slug: 'm1', title: 'M1', recap: [], lessons: [lesson] }];
  return {
    courses: [
      { ...base, modules, slug: 'live', title: 'Live Course', summary: 'What the live course covers.', draft: false },
      { ...base, modules, slug: 'drafty', title: 'Draft Course', summary: 'Not out yet.', draft: true },
    ],
  };
});

const NOINDEX = { index: false, follow: false };
const INDEX = { index: true, follow: true };
const NOT_FOUND = new Error('NEXT_NOT_FOUND');

const course = (over: Partial<Course> = {}): Course =>
  ({ slug: 'live', title: 'Live Course', summary: 'What the live course covers.', draft: false, ...over }) as Course;

beforeEach(() => {
  mocks.requireAcademy.mockResolvedValue(null);
  vi.stubEnv('LEARN_PUBLIC', 'false');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('catalogMetadata / courseMetadata', () => {
  it('public catalog: indexable, real title and description', () => {
    expect(catalogMetadata(true)).toEqual({
      title: { absolute: CATALOG_TITLE },
      description: CATALOG_DESCRIPTION,
      alternates: { canonical: '/learn' },
      robots: INDEX,
    });
    expect(CATALOG_TITLE).toBe('Courses | Geaux AI Academy');
  });

  it('hidden catalog: noindex', () => {
    expect(catalogMetadata(false).robots).toEqual(NOINDEX);
  });

  it('public course: indexable with the course title and summary', () => {
    expect(courseMetadata(course(), true)).toEqual({
      title: { absolute: 'Live Course | Geaux AI Academy' },
      description: 'What the live course covers.',
      alternates: { canonical: '/learn/live' },
      robots: INDEX,
    });
  });

  it('hidden course, draft course and unknown course: noindex, no description', () => {
    for (const meta of [courseMetadata(course(), false), courseMetadata(course({ draft: true }), true), courseMetadata(undefined, true)]) {
      expect(meta.robots).toEqual(NOINDEX);
      expect(meta.description).toBeUndefined();
    }
  });
});

describe('page generateMetadata', () => {
  const catalogPage = () => import('@/app/(academy)/learn/page');
  const coursePage = () => import('@/app/(academy)/learn/[course]/page');
  const params = (slug: string) => ({ params: Promise.resolve({ course: slug }) });

  it('the catalog is indexable once LEARN_PUBLIC is "true", and noindex while hidden', async () => {
    const { generateMetadata } = await catalogPage();
    expect((await generateMetadata()).robots).toEqual(NOINDEX);
    vi.stubEnv('LEARN_PUBLIC', 'true');
    expect(await generateMetadata()).toMatchObject({ title: { absolute: CATALOG_TITLE }, robots: INDEX });
    vi.stubEnv('LEARN_PUBLIC', 'yes');
    expect((await generateMetadata()).robots).toEqual(NOINDEX);
  });

  it('a course page is indexable once public, but never for a draft', async () => {
    const { generateMetadata } = await coursePage();
    expect((await generateMetadata(params('live'))).robots).toEqual(NOINDEX);
    vi.stubEnv('LEARN_PUBLIC', 'true');
    expect(await generateMetadata(params('live'))).toMatchObject({
      title: { absolute: 'Live Course | Geaux AI Academy' },
      description: 'What the live course covers.',
      robots: INDEX,
    });
    expect((await generateMetadata(params('drafty'))).robots).toEqual(NOINDEX);
    expect((await generateMetadata(params('nope'))).robots).toEqual(NOINDEX);
  });

  it('runs the guard first: a refused visitor gets the 404, not metadata', async () => {
    mocks.requireAcademy.mockRejectedValue(NOT_FOUND);
    vi.stubEnv('LEARN_PUBLIC', 'true');
    const catalog = await catalogPage();
    const coursePg = await coursePage();
    await expect(catalog.generateMetadata()).rejects.toBe(NOT_FOUND);
    await expect(coursePg.generateMetadata(params('live'))).rejects.toBe(NOT_FOUND);
    expect(mocks.requireAcademy).toHaveBeenCalledTimes(2);
  });
});

describe('terms page', () => {
  it('has an absolute title, so the site name is not added twice', async () => {
    const { metadata } = await import('@/app/(academy)/terms/page');
    expect(metadata.title).toEqual({ absolute: 'Terms of sale | Geaux AI Academy' });
  });
});
