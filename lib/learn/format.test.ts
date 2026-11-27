import { describe, expect, it } from 'vitest';
import { formatPrice } from './format';

describe('formatPrice', () => {
  it('drops cents when the price is whole dollars', () => {
    expect(formatPrice(4900)).toBe('$49');
    expect(formatPrice(0)).toBe('$0');
  });

  it('keeps cents otherwise', () => {
    expect(formatPrice(4950)).toBe('$49.50');
    expect(formatPrice(12999)).toBe('$129.99');
  });
});
