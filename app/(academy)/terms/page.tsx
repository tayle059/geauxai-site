import type { Metadata } from 'next';
import { PageHead } from '@/components/academy/PageHead';
import { requireAcademy } from '@/lib/visibility';
import { ACADEMY, PARENT } from '@/lib/academy';

// Static title only: no generateMetadata, so nothing here can run before the visibility guard. noindex comes from the group layout.
// Absolute, so the root layout's "%s | Geaux AI" template does not add the site name a second time.
export const metadata: Metadata = { title: { absolute: `Terms of sale | ${ACADEMY.name}` } };

// Owner to confirm before launch. Edit the refund wording here; it is shown in the Refunds section below.
const REFUND_POLICY =
  "Refunds within 14 days of purchase if you've completed less than 30% of the course. Email or use the contact page to request one.";

const UPDATED = 'November 28, 2026';

export default async function TermsPage() {
  await requireAcademy();

  return (
    <>
      <PageHead
        eyebrow="Geaux AI Academy"
        title="Terms of sale"
        lead={`Plain-English terms for buying a course from Geaux AI Academy. Last updated ${UPDATED}.`}
      />
      <section className="section">
        <div className="container prose">
          <h2 style={{ marginTop: 0 }}>What you are buying</h2>
          <p>
            When you buy a course, you get lifetime access to that course for one person: the person whose account
            made the purchase. Access cannot be transferred, resold or shared. “Lifetime” means for as long as the
            course is offered; if we ever retire a course, we will tell you ahead of time.
          </p>

          <h2>Price and taxes</h2>
          <p>
            The price is shown in US dollars on the course page before you pay. Payments are charged in USD through
            Stripe. Sales tax is added at checkout where it is required.
          </p>

          <h2>Your account and access</h2>
          <p>
            You need an account, with a verified email address, to buy and take a course. Keep your sign-in details to
            yourself. You are responsible for what happens under your account.
          </p>

          <h2>Refunds</h2>
          <p>{REFUND_POLICY}</p>

          <h2>Badges</h2>
          <p>
            We issue a {PARENT.name} badge when you pass a course’s final exam. We may revoke a badge if a payment is
            charged back or if we find that the exam was passed dishonestly.
          </p>

          <h2>Acceptable use</h2>
          <ul>
            <li>Do not share your account or let someone else use it.</li>
            <li>Do not share, copy or post exam questions or answers.</li>
            <li>Do not copy, record or redistribute course videos or materials.</li>
          </ul>
          <p>We may suspend an account that breaks these rules.</p>

          <h2>Changes to courses</h2>
          <p>
            We update courses from time to time to keep them accurate and useful. Updates to a course you own are
            included. We may also change these terms; the date at the top shows when they last changed.
          </p>

          <h2>Contact</h2>
          <p>
            Questions about an order, a refund or these terms? Use the <a href={PARENT.contactUrl}>contact page</a>.
          </p>

          <h2>Governing law</h2>
          <p>These terms are governed by the laws of the State of Louisiana.</p>
        </div>
      </section>
    </>
  );
}
