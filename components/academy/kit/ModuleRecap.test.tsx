import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import ModuleRecap from './ModuleRecap';

afterEach(cleanup);

describe('ModuleRecap', () => {
  it('lists the takeaways', () => {
    render(<ModuleRecap points={['Check the facts.', 'Keep names out.', 'Be specific.']} />);
    expect(screen.getByText('Module recap')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByText('Keep names out.')).toBeTruthy();
  });
});
