import '@fontsource-variable/fraunces';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/public-sans';
import './globals.css';
import './interactive.css';
import './showcase.css';
import type { Metadata, Viewport } from 'next';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Motion from '@/components/Motion';
import GoogleTag from '@/components/GoogleTag';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name} | Small Business AI Consulting in Northeast Louisiana`, template: `%s | ${SITE.name}` },
  description: SITE.blurb,
  icons: { icon: [{ url: '/logo-mark.svg', type: 'image/svg+xml' }], apple: '/apple-icon.png' },
};

export const viewport: Viewport = { themeColor: '#FBF6EC', width: 'device-width', initialScale: 1 };

const orgLd = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'ProfessionalService',
  name: SITE.name,
  url: SITE.url,
  logo: `${SITE.url}/logo-mark.svg`,
  description: SITE.blurb,
  areaServed: ['Ouachita', 'Richland', 'Franklin', 'Morehouse', 'Caldwell', 'West Carroll', 'East Carroll', 'Madison', 'Tensas', 'Union', 'Lincoln', 'Jackson'].map((p) => ({
    '@type': 'AdministrativeArea',
    name: `${p} Parish, Louisiana`,
  })),
  founder: { '@type': 'Person', name: 'Elizabeth Taylor', jobTitle: 'Founder', image: `${SITE.url}/elizabeth-taylor.jpg` },
  address: { '@type': 'PostalAddress', addressRegion: 'LA', addressCountry: 'US' },
}).replace(/</g, '\\u003c');

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Read the switch directly (not through lib/env or lib/access) so the public chrome never touches auth or the database.
  const showCourses = process.env.LEARN_PUBLIC === 'true';
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <Header showCourses={showCourses} />
        <main id="main">{children}</main>
        <Footer showCourses={showCourses} />
        <Motion />
        <GoogleTag />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: orgLd }} />
      </body>
    </html>
  );
}
