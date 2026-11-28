import '@fontsource-variable/fraunces';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/public-sans';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import SiteHeader from '@/components/academy/SiteHeader';
import SiteFooter from '@/components/academy/SiteFooter';
import GoogleTag from '@/components/GoogleTag';
import { ACADEMY, PARENT } from '@/lib/academy';

export const metadata: Metadata = {
  metadataBase: new URL(ACADEMY.url),
  title: { default: `${ACADEMY.name} | Practical AI courses for small business`, template: `%s | ${ACADEMY.name}` },
  description: ACADEMY.blurb,
  icons: { icon: [{ url: '/logo-mark.svg', type: 'image/svg+xml' }], apple: '/apple-icon.png' },
};

export const viewport: Viewport = { themeColor: '#FBF6EC', width: 'device-width', initialScale: 1 };

const orgLd = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'EducationalOrganization',
  name: ACADEMY.name,
  url: ACADEMY.url,
  logo: `${ACADEMY.url}/logo-mark.svg`,
  description: ACADEMY.blurb,
  parentOrganization: { '@type': 'Organization', name: PARENT.name, url: PARENT.url },
}).replace(/</g, '\\u003c');

// The shared chrome reads nothing from auth, the database or the environment contract, so a database
// outage or a missing variable can only break academy routes, and every visitor sees the same chrome.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
        <GoogleTag />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: orgLd }} />
      </body>
    </html>
  );
}
