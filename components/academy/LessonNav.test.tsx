import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Course } from '@/lib/learn/types';
import LessonNav from './LessonNav';
import ProgressBar from './ProgressBar';

afterEach(cleanup);

const lesson = (slug: string, title: string) => ({ slug, title, minutes: 6, file: `${slug}.mdx`, load: async () => ({ default: () => null }) });
const course: Course = {
  slug: 'demo',
  title: 'Demo course',
  subtitle: '',
  summary: '',
  level: 'Beginner',
  hours: 1,
  priceCents: 4900,
  skills: [],
  draft: false,
  examSize: 5,
  modules: [
    { slug: 'm1', title: 'First module', recap: [], lessons: [lesson('a', 'Lesson A'), lesson('b', 'Lesson B')] },
    { slug: 'm2', title: 'Second module', recap: [], lessons: [lesson('c', 'Lesson C')] },
  ],
};

describe('LessonNav', () => {
  it('shows per-module counts, marks finished lessons and flags the current one', () => {
    render(
      <LessonNav
        course={course}
        currentLesson="b"
        completed={['a']}
        modules={[
          { slug: 'm1', done: 1, total: 2 },
          { slug: 'm2', done: 0, total: 1 },
        ]}
      />,
    );
    const nav = screen.getByRole('navigation', { name: 'Course outline' });
    expect(within(nav).getByText('1 of 2 lessons complete')).toBeTruthy();
    expect(within(nav).getByText('0 of 1 lessons complete')).toBeTruthy();
    expect(within(nav).getByText('(complete)').closest('a')?.getAttribute('href')).toBe('/learn/demo/a');
    expect(within(nav).getAllByText('(complete)')).toHaveLength(1);
    const current = within(nav).getByRole('link', { name: /Lesson B/ });
    expect(current.getAttribute('aria-current')).toBe('page');
    expect(within(nav).getByRole('link', { name: /Lesson C/ }).getAttribute('aria-current')).toBeNull();
  });
});

describe('ProgressBar', () => {
  it('exposes the value to assistive tech and clamps it', () => {
    const { rerender } = render(<ProgressBar pct={50} label="2 of 4 lessons complete" />);
    const bar = screen.getByRole('progressbar', { name: '2 of 4 lessons complete' });
    expect(bar.getAttribute('aria-valuenow')).toBe('50');
    rerender(<ProgressBar pct={140} label="x" />);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');
  });
});
