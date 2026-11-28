import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));
vi.mock('@/components/TextUs', () => ({ default: () => null }));

import Header from './Header';
import Footer from './Footer';

afterEach(cleanup);

const coursesLinks = () => screen.queryAllByRole('link', { name: 'Courses' });

describe('Header', () => {
  it('shows no Courses link by default or when showCourses is false', () => {
    const { unmount } = render(<Header />);
    expect(coursesLinks()).toHaveLength(0);
    unmount();
    render(<Header showCourses={false} />);
    expect(coursesLinks()).toHaveLength(0);
  });

  it('links Courses to /learn right after Services when showCourses is true', () => {
    render(<Header showCourses />);
    const links = coursesLinks();
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/learn');
    const labels = screen.getAllByRole('link').map((a) => a.textContent);
    expect(labels.indexOf('Courses')).toBe(labels.indexOf('Services') + 1);
  });

  it('adds Courses to the mobile menu too', async () => {
    const user = userEvent.setup();
    render(<Header showCourses />);
    await user.click(screen.getByRole('button', { name: /open menu/i }));
    expect(coursesLinks()).toHaveLength(2);
  });
});

describe('Footer', () => {
  it('shows no Courses link by default or when showCourses is false', () => {
    const { unmount } = render(<Footer />);
    expect(coursesLinks()).toHaveLength(0);
    unmount();
    render(<Footer showCourses={false} />);
    expect(coursesLinks()).toHaveLength(0);
  });

  it('links Courses to /learn right after Services when showCourses is true', () => {
    render(<Footer showCourses />);
    const links = coursesLinks();
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/learn');
    const labels = screen.getAllByRole('link').map((a) => a.textContent);
    expect(labels.indexOf('Courses')).toBe(labels.indexOf('Services') + 1);
  });
});
