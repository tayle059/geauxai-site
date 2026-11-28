import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Viewer } from '@/lib/access';

// The course page is an async server component; its data sources are replaced so it can be rendered here.
const mocks = vi.hoisted(() => ({
  viewer: null as Viewer | null,
  owned: false,
}));

vi.mock('@/lib/visibility', () => ({ requireAcademy: vi.fn(async () => mocks.viewer) }));
vi.mock('@/lib/learn/enrollment', () => ({ hasAccess: vi.fn(async () => mocks.owned) }));
vi.mock('@/lib/learn/progress', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/learn/progress')>()),
  completedLessonSlugs: vi.fn(async () => new Set<string>()),
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/content/courses', () => {
  const lesson = { slug: 'a', title: 'Lesson A', minutes: 5, file: 'a.mdx', load: async () => ({ default: () => null }) };
  const base = { subtitle: 'Sub', summary: 'Summary', level: 'Beginner', hours: 1, priceCents: 4900, skills: ['A skill'], examSize: 5, draft: false };
  return {
    courses: [
      { ...base, slug: 'live', title: 'Live Course', modules: [{ slug: 'm1', title: 'M1', recap: [], lessons: [lesson] }] },
      { ...base, slug: 'empty', title: 'Empty Course', modules: [{ slug: 'm1', title: 'M1', recap: [], lessons: [] }] },
      { ...base, slug: 'bare', title: 'Bare Course', modules: [] },
    ],
  };
});

import CoursePage from '@/app/(academy)/learn/[course]/page';

const student: Viewer = { id: 's', email: 's@example.com', name: 'S', emailVerified: true, isAdmin: false };

async function show(slug: string) {
  const page = await CoursePage({ params: Promise.resolve({ course: slug }), searchParams: Promise.resolve({}) });
  return render(page);
}

beforeEach(() => {
  mocks.viewer = null;
  mocks.owned = false;
});
afterEach(cleanup);

describe('course page', () => {
  it('states the terms of sale under the Buy button, linking to /terms', async () => {
    await show('live');
    expect(screen.getByRole('button', { name: /Buy course/ })).toBeTruthy();
    const terms = screen.getByRole('link', { name: 'Terms of sale' });
    expect(terms.getAttribute('href')).toBe('/terms');
    expect(terms.closest('p')?.textContent).toBe('By buying, you agree to the Terms of sale.');
  });

  it('renders a course with no lessons yet without crashing, and offers nothing to buy', async () => {
    for (const slug of ['empty', 'bare']) {
      const { unmount } = await show(slug);
      expect(screen.getAllByText('Lessons are on the way. Check back soon.')).toHaveLength(1);
      expect(screen.queryByRole('button', { name: /Buy course/ })).toBeNull();
      unmount();
    }
  });

  it('an owner of a course with no lessons sees a note instead of a broken Continue link', async () => {
    mocks.viewer = student;
    mocks.owned = true;
    await show('empty');
    expect(screen.queryByRole('link', { name: 'Continue' })).toBeNull();
    expect(screen.getByText('Lessons are on the way. Check back soon.')).toBeTruthy();
  });

  it('an owner of a normal course gets the Continue link', async () => {
    mocks.viewer = student;
    mocks.owned = true;
    await show('live');
    expect(screen.getByRole('link', { name: 'Continue' }).getAttribute('href')).toBe('/learn/live/a');
  });
});
