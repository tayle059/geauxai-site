/** US dollars from cents, with no cents shown when the price is whole dollars ($49, $49.50). */
export function formatPrice(priceCents: number): string {
  const dollars = priceCents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

/** An amount in minor units with its ISO currency ("$49.00", "€12.50"); falls back to "49.00 XYZ" for a code Intl rejects. */
export function formatMoney(amountCents: number, currency: string): string {
  const code = currency.trim().toUpperCase();
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: code }).format(amountCents / 100);
  } catch {
    return `${(amountCents / 100).toFixed(2)} ${code}`.trim();
  }
}

/** "Nov 27, 2026", in America/Chicago (the practice's home time zone). */
export function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: 'short', day: 'numeric' }).format(date);
}
