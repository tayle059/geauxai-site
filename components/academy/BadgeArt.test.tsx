import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import BadgeArt, { wrapTitle } from './BadgeArt';

afterEach(cleanup);

describe('wrapTitle', () => {
  it('keeps a short title on one line at the largest size', () => {
    const { lines, fontSize } = wrapTitle('AI Basics');
    expect(lines).toEqual(['AI Basics']);
    expect(fontSize).toBeGreaterThanOrEqual(40);
  });

  it('wraps a longer title across at most 3 lines without losing words', () => {
    const title = 'AI for the Front Desk and Back Office Workflows';
    const { lines } = wrapTitle(title);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines.join(' ')).toBe(title);
  });

  it('shrinks the type before it ever exceeds 3 lines', () => {
    const short = wrapTitle('Prompting for Owners');
    const long = wrapTitle('Automating Customer Follow-Up and Scheduling for Small Teams in Northeast Louisiana');
    expect(long.lines.length).toBeLessThanOrEqual(3);
    expect(long.fontSize).toBeLessThan(short.fontSize);
  });

  it('truncates with an ellipsis only when even the smallest size cannot fit', () => {
    const { lines } = wrapTitle(`${'Supercalifragilistic '.repeat(12)}`.trim());
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines[lines.length - 1].endsWith('…')).toBe(true);
  });

  it('never leaves a single word wider than a line', () => {
    const { lines } = wrapTitle('Pneumonoultramicroscopicsilicovolcanoconiosis');
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines.join('').length).toBeGreaterThan(10);
  });
});

describe('BadgeArt', () => {
  const course = { title: 'AI Basics for Small Business', level: 'Beginner' as const };

  it('is an image with an accessible label naming the course and issuer', () => {
    render(<BadgeArt course={course} size={160} />);
    const svg = screen.getByRole('img', { name: 'AI Basics for Small Business badge from Geaux AI' });
    expect(svg.tagName.toLowerCase()).toBe('svg');
    expect(svg.getAttribute('width')).toBe('160');
    expect(svg.getAttribute('height')).toBe('160');
    expect(svg.getAttribute('viewBox')).toBe('0 0 600 600');
  });

  it('draws the course title, the academy name and the brand colors', () => {
    const { container } = render(<BadgeArt course={course} size={600} />);
    const text = container.textContent ?? '';
    expect(text).toContain('GEAUX AI ACADEMY');
    expect(text.replace(/\s+/g, ' ')).toContain('AI Basics');
    const markup = container.innerHTML.toUpperCase();
    for (const color of ['#1F4D3A', '#E2B23C', '#FBF6EC']) expect(markup).toContain(color);
  });

  it('puts a long title on at most 3 lines', () => {
    const { container } = render(
      <BadgeArt course={{ title: 'Automating Customer Follow-Up and Scheduling for Small Teams' }} size={300} />,
    );
    expect(container.querySelectorAll('[data-title-line]').length).toBeLessThanOrEqual(3);
    expect(container.querySelectorAll('[data-title-line]').length).toBeGreaterThanOrEqual(2);
  });

  it('escapes odd characters in a title (rendered as text, never as markup)', () => {
    const { container } = render(<BadgeArt course={{ title: '<script>alert(1)</script> & Co' }} size={160} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('<script>');
  });
});
