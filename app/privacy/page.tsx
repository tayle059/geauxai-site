import Link from 'next/link';
import type { Metadata } from 'next';
import { PageHead } from '@/components/Blocks';
import { GOOGLE_TAG_ID, SITE } from '@/lib/site';

export const metadata: Metadata = {
  title: { absolute: `Privacy Policy | ${SITE.name}` },
  description: 'What Geaux AI collects through this website, how it is used, and the choices you have.',
  alternates: { canonical: '/privacy' },
};

const UPDATED = 'November 27, 2026';

export default function Privacy() {
  return (
    <>
      <PageHead eyebrow="Privacy" title="Privacy policy" lead={`Plain-language answers about what this website collects and why. Last updated ${UPDATED}.`} />
      <section className="section">
        <div className="container prose">
          <h2 style={{ marginTop: 0 }}>Who we are</h2>
          <p>
            {SITE.name} is a small AI consulting practice serving businesses across {SITE.location}. This policy covers
            the website at <Link href="/">geauxai.tech</Link>. If you have a question about it, use the{' '}
            <Link href="/contact">contact form</Link>.
          </p>

          <h2>What we collect</h2>
          <ul>
            <li>
              <strong>The contact form.</strong> When you send a message, we receive your name, email address, business
              name (if you add one), subject and message. We ask you to leave customer details out of the message.
            </li>
            <li>
              <strong>Text messages.</strong> If you text us, we see your phone number and what you send, the same as
              any text message.
            </li>
            <li>
              <strong>The project-brief worksheet.</strong> Anything you type into the worksheet stays in your browser.
              It is not sent to us unless you choose to copy it into a message.
            </li>
            <li>
              <strong>Interactive examples.</strong> The examples on this site run in your browser and use made-up sample
              data. Nothing you click or type in them is sent to us.
            </li>
            <li>
              <strong>Basic server logs.</strong> Like nearly every website, our hosting provider (Hostinger) keeps
              standard technical logs, such as IP address, browser type and pages requested, to keep the site running
              and secure.
            </li>
          </ul>

          {GOOGLE_TAG_ID && (
            <>
              <h2>Cookies and advertising</h2>
              <p>
                We use Google’s advertising tag to learn whether our Google ads lead to inquiries. It uses cookies to
                count visits, for example when someone reaches our message-received page after sending the contact
                form. Google’s use of this data is described in{' '}
                <a href="https://policies.google.com/technologies/partner-sites" rel="noopener noreferrer">How Google uses information from sites that use its services</a>.
                You can limit ad personalization in your{' '}
                <a href="https://myadcenter.google.com/" rel="noopener noreferrer">Google My Ad Center</a> settings, or block
                cookies in your browser.
              </p>
            </>
          )}

          <h2>How we use it</h2>
          <ul>
            <li>To reply to you and set up a consultation if you want one.</li>
            <li>To do the work you ask us to do.</li>
            <li>To keep the website secure and working.</li>
          </ul>
          <p>
            We don’t sell or rent your information, and we don’t add you to a mailing list without asking. We share it
            only with the services that run this site and our email (Hostinger), or when the law requires it.
          </p>

          <h2>How long we keep it</h2>
          <p>
            Messages stay in our business email for as long as they are useful for working with you, and we delete them
            on request. The contact form itself does not store copies on the website.
          </p>

          <h2>Your choices</h2>
          <p>
            You can ask us to show you, correct or delete the information we have about you. Send a request through the{' '}
            <Link href="/contact">contact form</Link> and we’ll take care of it.
          </p>

          <h2>Children</h2>
          <p>This website is for businesses and is not directed at children under 13.</p>

          <h2>Changes</h2>
          <p>If we change this policy, we’ll update it here and change the date at the top.</p>
        </div>
      </section>
    </>
  );
}
