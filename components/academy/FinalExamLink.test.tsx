import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import FinalExamLink from './FinalExamLink';

afterEach(cleanup);

describe('FinalExamLink', () => {
  it('links to the exam once every lesson is done', () => {
    render(<FinalExamLink courseSlug="demo" allDone />);
    expect(screen.getByRole('link', { name: 'Final exam' }).getAttribute('href')).toBe('/learn/demo/exam');
  });

  it('renders nothing while lessons remain', () => {
    const { container } = render(<FinalExamLink courseSlug="demo" allDone={false} />);
    expect(container.innerHTML).toBe('');
  });
});
