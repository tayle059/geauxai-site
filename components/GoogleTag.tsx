import Script from 'next/script';
import { GOOGLE_TAG_ID } from '@/lib/academy';

/** Google tag for Google Ads conversion tracking. Renders nothing until GOOGLE_TAG_ID is set in lib/academy.ts. */
export default function GoogleTag() {
  if (!GOOGLE_TAG_ID) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_TAG_ID}`} strategy="afterInteractive" />
      <Script id="google-tag" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GOOGLE_TAG_ID}');`}
      </Script>
    </>
  );
}
