import type { Metadata } from 'next';
import { PageHead } from '@/components/academy/PageHead';
import { requireAcademy } from '@/lib/visibility';
import { ACADEMY, GOOGLE_TAG_ID, PARENT } from '@/lib/academy';

// Static title only: no generateMetadata, so nothing here can run before the visibility guard.
export const metadata: Metadata = { title: { absolute: `Privacy policy | ${ACADEMY.name}` } };

const UPDATED = 'November 28, 2026';

export default async function PrivacyPage() {
  await requireAcademy();

  return (
    <>
      <PageHead eyebrow="Privacy" title="Privacy policy" lead={`Plain-language answers about what ${ACADEMY.name} collects and why. Last updated ${UPDATED}.`} />
      <section className="section">
        <div className="container prose">
          <h2 style={{ marginTop: 0 }}>Who we are</h2>
          <p>
            {ACADEMY.name} is run by {PARENT.name}, a small AI consulting practice in {ACADEMY.location}. This policy covers
            {' '}{ACADEMY.domain}. For the consulting website, see the <a href={PARENT.privacyUrl}>{PARENT.name} privacy policy</a>.
            Questions about either? Use the <a href={PARENT.contactUrl}>contact page</a>.
          </p>

          <h2>What we collect</h2>
          <ul>
            <li>
              <strong>Your account.</strong> Your name, your email address and your password. We store the password only in
              hashed form, so we can’t read it. Signing in uses a session cookie that the site needs in order to work; we
              don’t use it for advertising.
            </li>
            <li>
              <strong>Progress and exam attempts.</strong> Which lessons you have finished, and your final exam attempts and
              scores, so you can pick up where you left off.
            </li>
            <li>
              <strong>Badges.</strong> When you pass a final exam you earn a badge. Badges are public by design: anyone with a
              badge’s share link can see it. The name shown is the one on your account when the badge was issued.
            </li>
            <li>
              <strong>Payments.</strong> Payments are processed by Stripe. We never see your full card number. We receive
              receipts and payment status.
            </li>
            <li>
              <strong>Course videos.</strong> Videos are delivered by Bunny Stream.
            </li>
            <li>
              <strong>Basic server logs.</strong> Our hosting provider (Hostinger) keeps standard technical logs, such as IP
              address, browser type and pages requested, to keep the site running and secure.
            </li>
          </ul>

          {GOOGLE_TAG_ID && (
            <>
              <h2>Cookies and advertising</h2>
              <p>
                We use Google’s advertising tag to learn whether our Google ads lead to sign-ups. It uses cookies to count
                visits. Google’s use of this data is described in{' '}
                <a href="https://policies.google.com/technologies/partner-sites" rel="noopener noreferrer">How Google uses information from sites that use its services</a>.
                You can limit ad personalization in your{' '}
                <a href="https://myadcenter.google.com/" rel="noopener noreferrer">Google My Ad Center</a> settings, or block
                cookies in your browser.
              </p>
            </>
          )}

          <h2>How we use it</h2>
          <ul>
            <li>To run your account, deliver courses, track your progress, grade exams and issue badges.</li>
            <li>To send account emails, such as email confirmation and password resets.</li>
            <li>To keep the website secure and working.</li>
          </ul>
          <p>
            We don’t sell or rent your information, and we don’t add you to a mailing list without asking. We share it only
            with the services that run the academy (Hostinger for hosting and email, Stripe for payments and Bunny Stream for
            course video), or when the law requires it.
          </p>

          <h2>How long we keep it</h2>
          <p>
            Account details, progress, exam attempts and orders are kept while your account exists, and order records are
            kept as long as tax and accounting rules require. A badge stays verifiable at its share link unless we revoke it.
          </p>

          <h2>Your choices</h2>
          <p>
            You can ask us to show you, correct or delete the information we have about you, including your account. Send a
            request through the <a href={PARENT.contactUrl}>contact page</a> and we’ll take care of it.
          </p>

          <h2>Children</h2>
          <p>{ACADEMY.name} is for adults and businesses and is not directed at children under 13.</p>

          <h2>Changes</h2>
          <p>If we change this policy, we’ll update it here and change the date at the top.</p>
        </div>
      </section>
    </>
  );
}
