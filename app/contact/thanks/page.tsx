import Link from 'next/link';
import type { Metadata } from 'next';
import { PageHead } from '@/components/Blocks';
import { TextUsLine } from '@/components/TextUs';

// Shown after a successful contact form message. Google Ads counts a visit here as a lead, so it is kept
// out of search results and only reached from the form.
export const metadata: Metadata = {
  title: 'Message received',
  robots: { index: false, follow: false },
  alternates: { canonical: '/contact/thanks' },
};

export default function ContactThanks() {
  return (
    <>
      <PageHead
        eyebrow="Message received"
        title="Thank you. Your message is on its way."
        lead="I usually reply within one business day. In the meantime, here are a few things that can help you get ready for your free consultation."
      />
      <section className="section">
        <div className="container">
          <ol className="grid grid-3 steps">
            <li className="card">
              <span className="step-num" aria-hidden="true">1</span>
              <h2 style={{ fontSize: 'var(--text-h3)', lineHeight: 'var(--leading-h3)' }}>Pick one task</h2>
              <p>Think of one thing your team does every week that takes longer than it should.</p>
            </li>
            <li className="card">
              <span className="step-num" aria-hidden="true">2</span>
              <h2 style={{ fontSize: 'var(--text-h3)', lineHeight: 'var(--leading-h3)' }}>Fill out the worksheet</h2>
              <p>The free project brief helps you describe the task. Nothing you type in it is sent anywhere.</p>
              <Link className="card-link" href="/contact#brief">Open the worksheet</Link>
            </li>
            <li className="card">
              <span className="step-num" aria-hidden="true">3</span>
              <h2 style={{ fontSize: 'var(--text-h3)', lineHeight: 'var(--leading-h3)' }}>See AI at work</h2>
              <p>Try the interactive examples and see what AI gets right, and what someone still checks.</p>
              <Link className="card-link" href="/examples">Try the examples</Link>
            </li>
          </ol>
          <div className="btn-row" style={{ marginTop: 'var(--space-6)', alignItems: 'center' }}>
            <Link className="btn btn-secondary" href="/">Back to the home page</Link>
            <TextUsLine prompt="Need me sooner?" />
          </div>
        </div>
      </section>
    </>
  );
}
