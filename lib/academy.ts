// The academy's fixed identity. The address is a constant, not read from the environment, so a bad
// setting can never put a wrong permanent link on a badge or on someone's LinkedIn profile.

export const ACADEMY = {
  name: 'Geaux AI Academy',
  url: 'https://geauxaiacademy.com',
  /** Shown in copy and on badges, without the scheme. */
  domain: 'geauxaiacademy.com',
  blurb: 'Short, practical AI courses for small business owners, with hands-on activities in every lesson.',
  location: 'Northeast Louisiana',
} as const;

/** The company behind the academy, and where its contact page and consulting live. */
export const PARENT = {
  name: 'Geaux AI',
  url: 'https://geauxai.tech',
  contactUrl: 'https://geauxai.tech/contact',
  privacyUrl: 'https://geauxai.tech/privacy',
} as const;

/** Google tag (Google Ads / Analytics), e.g. 'AW-123456789'. Empty means no tag and no tracking cookies. */
export const GOOGLE_TAG_ID = '';

export const ACADEMY_NAV = [
  { href: '/learn', label: 'Courses' },
  { href: '/account', label: 'My account' },
] as const;
