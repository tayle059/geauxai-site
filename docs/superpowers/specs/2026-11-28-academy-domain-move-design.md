# Geaux AI Academy on geauxaiacademy.com — design

Status: approved in conversation · 2026-11-28 ("Yes, start")
Amends: `2026-11-27-online-courses-design.md`, which put the academy inside geauxai.tech.

## Why

- Elizabeth bought `geauxaiacademy.com` (plus `.org` and `.online`) and wants the academy on its own domain.
- No badge has been issued yet, so badge and LinkedIn links can change now without breaking anything.

## Decisions (agreed in conversation)

- **Separate site.** The academy becomes its own app, deployed as a second Hostinger Node.js website on
  `geauxaiacademy.com`.
- **Source.** The app is built from the `academy` branch. That branch is **not** merged into `main`, so the
  live marketing site (`main`, geauxai.tech) carries no academy code, secrets or dependencies.
- **No parking.** The academy domain is not parked on geauxai.tech: a parked domain would show the
  marketing site.
- **Other extensions.** `.org` and `.online` get a permanent (301) redirect to `https://geauxaiacademy.com`.
  They are never used in badge, auth or Stripe URLs.
- **Sender.** Account email keeps the current sender (`contact@geauxai.tech`) until a mailbox on the new
  domain is chosen.
- **Courses link.** At launch, the marketing site gets a "Courses" link to `https://geauxaiacademy.com`.
  That is a separate small change on `main`.

## What changes in the academy app

1. **One fixed constant for the academy's address.** `ACADEMY.url = 'https://geauxaiacademy.com'` drives:
   - badge verification URLs and the LinkedIn `certUrl`
   - the badge share image text
   - `metadataBase`, robots and the sitemap

   It is fixed in code, not read from env, so a bad setting can't produce wrong permanent badge links.
2. **Marketing removed.** Home, about, services, examples, insights and contact pages are removed, along
   with the WordPress data layer and marketing-only components, CSS and images.
3. **Academy chrome.** The academy gets its own header, footer, 404 and error pages ("Geaux AI Academy",
   Courses, My account). They link back to geauxai.tech for the company, contact and consulting.
4. **New pages.**
   - `/` sends visitors to `/learn`. It uses a temporary redirect, from inside the gated tree, so it is
     hidden too.
   - `/privacy` becomes an academy privacy page inside the gated tree.
   - `/terms` stays.
5. **Hidden gate covers the whole domain.** While `LEARN_PUBLIC` is not `true`:
   - Every path except Next's static assets gets the normal 404, unless the visitor holds the preview
     cookie.
   - The existing exceptions stay: the Stripe webhook (POST only), `/api/preview` (GET with the key),
     email-link callbacks, and badges once `LEARN_LAUNCHED` is set.
   - The marked-request rewrite becomes a catch-all. This also closes the percent-encoded-path gap from
     final-review ruling F5.
6. **Host redirect.** `www.geauxaiacademy.com` redirects to the apex domain. The old geauxai.tech `www` and
   `/pricing` redirects leave this app.

## Not in this change (needs Elizabeth or a later step)

- **Hostinger setup:** creating the Hostinger website, setting the environment and deploying. These need
  Stripe and Bunny accounts, because the env validator fails closed without them.
- **Share image:** an academy share image to replace the marketing one.
- **Domain redirects:** the `.org` and `.online` redirects, set once the `.com` site exists.
- **Support contact:** a direct support contact on the academy domain, which Stripe's website review
  expects. For now pages link to geauxai.tech/contact.

## Update, 2026-11-28: no Bunny Stream

Elizabeth chose not to use Bunny. Module videos now work like this:

- **Where they live:** plain MP4 files in `private-videos/<course slug>/`. They are left out of git and shipped
  in the deploy archive. The standalone build copies them in through `outputFileTracingIncludes`.
- **How they play:** they are served by the academy at `/learn/<course>/video/<file>`.
- **Who can play them:** only viewers who can open the course (enrolled students, or admins). The route also
  checks the hidden gate.
- **Which files:** only files a module of that course lists are served, under plain names only.
- **Skipping ahead:** Range requests are supported, so viewers can seek.
- **Settings:** the `BUNNY_*` settings are gone.
- **Later:** a video service can be added if traffic or video length outgrows the hosting plan.
