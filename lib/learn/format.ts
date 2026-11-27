/** US dollars from cents, with no cents shown when the price is whole dollars ($49, $49.50). */
export function formatPrice(priceCents: number): string {
  const dollars = priceCents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}
