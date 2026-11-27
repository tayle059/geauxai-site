# Geaux AI online courses — design

Status: draft for Elizabeth's approval · 2026-11-27

## Intent and why

Geaux AI is adding a paid online learning area to geauxai.tech. Small-business people create an account, buy
curated AI courses (rigorous like a college course but condensed), and earn a badge for each course they pass.

Why, in Elizabeth's words: course work is "a great way to supplement income and add repertoire to my business."
That covers all three reasons we discussed:

1. **Income that doesn't depend on consulting hours.**
2. **Reputation.** A serious catalog with verified badges makes Geaux AI an authority, and every badge a
   student shows off advertises the business.
3. **Reach beyond Northeast Louisiana.** The consulting is local, but the courses can sell anywhere.

## Goals (v1)

- **Accounts.** Individuals sign up and sign in. They buy courses one at a time, with lifetime access to each
  course they buy.
- **Catalog.** The design supports dozens of courses. Launch starts small (see open questions).
- **Course shape.**
  - Modules contain lessons.
  - Each module opens with a short video of Elizabeth ("why this matters").
  - Lessons are written, hands-on material with screenshots, worked examples and interactive exercises, in the
    style of the site's existing "spot the mistake" demos.
- **Badge.** Earned by passing an auto-graded final assessment: 80% to pass, retakes allowed. It mixes knowledge
  questions with practical scenarios. Nobody grades by hand.
- **Verification.** Each badge has a public verification page on geauxai.tech and a one-click
  "Add to LinkedIn profile" link.
- **Hidden until launch.** Nobody but Elizabeth can see or reach any part of it until she decides to launch.

## Non-goals (v1, planned for later)

- **Team seats.** An owner buying for staff, with an owner dashboard. Accounts must be designed so this can be
  added without rework.
- **All-access membership.** Planned once there are about 8–10 courses. Pricing must allow adding a recurring
  plan beside per-course purchases.
- **"Geaux AI Certified" premium tier.** A project that Elizabeth reviews by hand.
- **Not planned at all:** forums, discussion, live cohorts, mobile apps, affiliate programs and coupons beyond
  what Stripe gives for free.

## Anti-goals (failure even if it "works")

- **A badge that's easy to fake or to earn without learning.**
  - Assessment answers must never reach the browser.
  - Verification must come from our database, never from anything a student can edit.
- **Payments or accounts that lose money or leak customer data.**
- **A system that eats Elizabeth's time.** Examples: granting access by hand, grading, or handling password
  emails herself.
- **Content that can't be kept current.** AI tools change monthly, so lessons must be cheap to edit.
- **Anything that weakens the current site.** This includes speed, the contact flow, search rankings, and the
  hidden-phone-number and privacy rules.

## Constraints (from the existing project)

- **Front end:** Next.js 16 (App Router, `next build --webpack`, Node 22, `output: 'standalone'`) on Hostinger
  Node.js hosting.
- **Deploys** are by hand: zip upload, then `hosting_deploy`. GitHub is not connected to the hosting.
- **WordPress** runs headless at `/cms` and holds page text and SEO. The public site reads it through the
  wp/v2 REST API.
- **Database:** MySQL is available on the same server and must be reached at `127.0.0.1:3306`, not
  `localhost`.
- **Secrets** go in Hostinger environment variables (`hosting_nodejs_replace-environment-variables`), never in
  the repo. Next.js build-time variables need a rebuild to take effect.
- **Email:** Hostinger business email; `contact@geauxai.tech` is the only mailbox, and `admin@` is an alias of it.
- **Site rules:**
  - The Google Voice number stays encoded (`TEXT_LINE`).
  - Nursing is never mentioned.
  - Positioning is "Northeast Louisiana".
  - The existing design system lives in `app/globals.css`.
- **Privacy page:** `/privacy` exists and must be updated before launch to cover accounts, payments and
  progress data.

## Approaches considered

| | Approach | Trade-off |
|-|-|-|
| A | Hosted platform (Thinkific/Teachable) at `learn.geauxai.tech` | Fastest to first sale. About $82/mo, with less control over the look and the badges. |
| **B** | **Build it into geauxai.tech** | Full control and an exact design match. Interactive exercises and badge pages live on our own domain, with no platform fee (Stripe only). It's the biggest build, and we own the upkeep. |
| C | WordPress course plugin | The site is headless, so plugin pages wouldn't match without most of B's work, and plugins add security upkeep. Dropped. |

**Elizabeth chose B.**

She also decided against a separate free domain (for example a `.store`) as a way to hide the work. A separate
domain hides nothing, and it would split the reputation away from geauxai.tech.

## Decided with Elizabeth

- Individual buyers first; team seats later.
- Per-course pricing at launch; all-access membership later.
- Lesson format: a short video of her per module, then written and hands-on lessons.
- Badge earned by an auto-graded final assessment (80%, retakes) plus a public verification page and a
  LinkedIn link.
- Built into geauxai.tech (approach B).
- **Course writing:** Claude drafts each course with her, and she reviews and approves it. She will not edit courses on her own, so there is no WordPress course editor.
- Invisible to the public until she launches it.

## Builder's calls (proposed, open to change)

### Where it lives

| Path | What it is |
|-|-|
| `/learn` | Catalog |
| `/learn/[course]` | Course page |
| `/learn/[course]/[lesson]` | Lessons (enrolled students only) |
| `/learn/[course]/exam` | Final assessment |
| `/account` | Sign-in, my courses, my badges, receipts |
| `/badges/[id]` | Public badge verification |

Working name for the area: **Geaux AI Academy**. Easy to rename.

### Hidden until launch

- A server-side `LEARN_PUBLIC` environment flag controls visibility.
- While it is off:
  - Every `/learn`, `/account` and `/badges` route returns the normal 404 for everyone except a signed-in
    admin (Elizabeth).
  - These routes are not in the nav, the sitemap or robots, and they carry `noindex`.
  - Stripe runs in test mode.
- Day-to-day building and testing happens locally first.
- Launching means turning the flag on and switching Stripe to live keys.

### Data

- MySQL on Hostinger, with a typed ORM and migrations kept in the repo (Drizzle or Prisma; builder's choice).
- Core tables:
  - users
  - sessions
  - courses
  - modules
  - lessons
  - questions (with a server-only answer key)
  - enrollments
  - lesson progress
  - exam attempts
  - badges
  - orders
- **Team-ready.** Enrollments belong to a user now. The model should allow an `organization` / `seat` owner
  later without migrating existing data.

### Accounts

- Email and password: hashed with argon2 or bcrypt, email verification, reset by email link. Sessions are
  http-only cookies. Sign-in is rate-limited.
- Auth.js (or an equivalent well-maintained library) is preferred over hand-rolled auth.
- Account email comes from Geaux AI through Hostinger SMTP. Credentials go in environment variables, sent from
  a new alias such as `learn@`, which Elizabeth approves.

### Payments

- **Checkout:** Stripe Checkout, the hosted page, so card data never touches our server.
- **Granting access:** a signed webhook (`checkout.session.completed`) grants the enrollment. Access is never
  granted by the redirect alone.
- **Refunds and disputes:** a refund or dispute webhook revokes access.
- **Sales tax:** Stripe Tax handles it.
- **Receipts:** sent by Stripe.
- **Stripe account:** Elizabeth creates it herself and puts the keys in Hostinger.

### Course content

- **Where it lives:** in the repo as typed files, for example `content/courses/<slug>/`: course metadata, modules, lessons as MDX, and a question bank.
- **Answer keys:** the question bank and its answers sit in server-only modules (`import 'server-only'`), so they can never end up in browser code.
- **No WordPress:** course content stays out of WordPress, which keeps handling marketing pages and SEO.
- **Review:** Elizabeth reads each draft on the hidden site, signed in as admin, before it is published.
- **Edits:** every edit is a new draft, review and redeploy cycle.

### Lessons and video

- **Video hosting:** module videos live on a private host that issues signed or limited playback (for example
  Bunny Stream). Only enrolled students can play them. No public YouTube links.
- **Progress:** tracked per lesson. Students can resume where they left off.

### Interactive exercises

- They reuse the patterns in `components/ExampleLab.tsx` and `lib/nela-examples.ts`.
- Exercises are practice only and don't count toward the badge.

### Final assessment

- **Questions:** drawn at random from a per-course question bank. Scenario items are included.
- **Grading:** done on the server. The answer key never reaches the browser.
- **Passing:** 80% passes.
- **Retakes:** allowed after a short cooldown (proposed: 1 hour), with a fresh question draw each time.
- **History:** every attempt is stored.

### Badges

- **What a badge records:**
  - a unique, unguessable ID
  - the student's name as they choose to show it
  - the course
  - the date
  - the skills covered
  - the badge image (one design per course, in the brand style)
- **Verification page:** `/badges/[id]` is public and works even after launch settings change.
- **LinkedIn:** the "Add to profile" link uses LinkedIn's certification URL with the organization name, issue
  date, credential ID and credential URL.
- **Revoking:** Elizabeth can revoke a badge, for example over a chargeback or cheating. The page then says
  "revoked".
- **Open Badges:** Open Badges 3.0 export is a nice-to-have for later.

### Admin for Elizabeth

A small `/account/admin` view:

- students
- orders
- enrollments
- giving someone a course for free (comp)
- revoking a badge
- per-course pass rates

### Legal pages before launch

- Terms of sale, including the refund policy (Elizabeth decides it; 14-day refund if under 30% complete is a
  common default).
- Updated privacy policy.

### Quality

- Tests cover:
  - payments and webhooks
  - access control: a non-enrolled user, or anyone while hidden, can't reach lessons or exams
  - exam grading
  - badge verification
- The existing public pages must stay as fast as they are today.

## Left to the builder

- Choice of libraries: ORM, auth library and video host, within the constraints above.
- Exact page layouts, which follow the existing design system.
- Build order, kept in phases so that each phase is testable while hidden:
  1. accounts
  2. catalog and lessons
  3. checkout
  4. exam and badges
  5. admin
  6. launch switch

## Launch scope (builder's call, Elizabeth can change it)

- **Courses at launch:** 3. That is enough to look like a real catalog without delaying income for months.
- **Topics:** proposed with Elizabeth when the first course is drafted.
- **Build vs. content:** the software is built for dozens of courses, and launch size only affects how much content gets written first.
- **Still to decide before launch:** course prices and the refund policy. Neither blocks the build.
