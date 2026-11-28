import { describe, expect, it } from 'vitest';
import { formatMoney, formatPrice, formatShortDate } from './format';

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

describe('formatMoney', () => {
  it('formats cents in the given currency, always with cents', () => {
    expect(formatMoney(4900, 'usd')).toBe('$49.00');
    expect(formatMoney(0, 'USD')).toBe('$0.00');
    expect(formatMoney(1250, 'eur')).toBe('€12.50');
  });

  it('does not throw on a currency code Intl rejects', () => {
    expect(formatMoney(4900, 'x')).toBe('49.00 X');
  });
});

describe('formatShortDate', () => {
  it('uses America/Chicago, not UTC', () => {
    expect(formatShortDate(new Date('2026-11-28T03:00:00Z'))).toBe('Nov 27, 2026');
    expect(formatShortDate(new Date('2026-07-04T12:00:00Z'))).toBe('Jul 4, 2026');
  });
});
