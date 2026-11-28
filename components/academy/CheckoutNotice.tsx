/**
 * Shown near the Buy button after the buy route sent the viewer back with `?checkout=unavailable`
 * (Stripe could not start a Checkout Session). Renders nothing for any other value.
 */
export default function CheckoutNotice({ checkout }: { checkout?: string | string[] }) {
  if (checkout !== 'unavailable') return null;
  return (
    <p className="buy-note" role="status">
      Checkout is temporarily unavailable. Please try again in a few minutes.
    </p>
  );
}
