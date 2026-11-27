# Geaux AI Academy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a hidden-until-launch paid course area into geauxai.tech. It covers accounts, per-course Stripe
checkout, interactive lessons, an auto-graded final exam, and publicly verifiable badges.

**Architecture:**

- **Routes:** new App Router groups sit inside the existing Next.js 16 app:
  - `/learn`
  - `/account`
  - `/badges`
  - `/api/auth`
  - `/api/stripe`
  - `/api/preview`
- **Course content:** lives in the repo as typed files plus MDX lessons. It is drafted by Claude and reviewed by
  Elizabeth, never edited in WordPress.
- **Student data:** a new MySQL database on Hostinger, accessed through Drizzle, holds the state each student
  generates (orders, enrollments, progress, attempts, badges).
- **Visibility:** an environment switch, `LEARN_PUBLIC`, keeps every new route a 404 for everyone except
  Elizabeth until launch.

**Tech Stack:**
- Next.js 16.4.6 (webpack build), React 19.1.10, TypeScript 5.9.3
- Data: drizzle-orm 0.45.4, drizzle-kit 0.31.11, mysql2 3.24.6
- Accounts and email: better-auth 1.7.28, nodemailer 8.x (Hostinger SMTP)
- Payments: stripe 23.2.0 (Checkout and webhooks)
- Lessons: @next/mdx 16.4.6
- Video: Bunny Stream (signed embeds)
- Tests: vitest 5.1.2, mysql-memory-server 1.18.0, @testing-library/react 16.3.3, jsdom 31.0.1,
  @vitejs/plugin-react 6.3.0

Pin exact versions in package.json, matching the rest of the project.

**Spec:** `docs/superpowers/specs/2026-11-27-online-courses-design.md`

## Global Constraints

- **Project location:** the project root is `~/.hostinger/geauxai.tech/src`.
  - `@/*` maps to the project root.
  - Some files use CRLF line endings, so keep each file's existing endings.
- **Database host:** in production, MySQL is reached at host `127.0.0.1`, port `3306`, never `localhost`.
  `srv2184.hstgr.io` is only for remote connections from outside Hostinger.
- **Secrets:** every secret lives only in Hostinger environment variables (set with
  `hosting_nodejs_replace-environment-variables`, which replaces the full set, so resend every existing
  variable too) and a git-ignored `.env.local`. None is ever committed.
- **Deploys** run by hand: zip with Windows `tar.exe -a`, excluding node_modules, .next and .git, then
  `hosting_deploy` (Node 22, appType next, outputDirectory .next, build script `next build --webpack`), then
  `wait.mjs build`. A git push does not deploy.
- **Hidden until launch.** While `LEARN_PUBLIC` is anything but `true`:
  - Every `/learn`, `/account` and `/badges` page, and every academy API route, returns the site's normal 404
    to anyone who isn't a verified admin. The only exception is the sign-in pages for someone holding the
    preview cookie.
  - Nothing new appears in the nav, footer, sitemap or robots.
  - All new pages carry `noindex`.
  - Stripe uses test keys.
- **Admin:** an admin is a signed-in user whose verified email is in `ADMIN_EMAILS` (comma-separated). There is no
  role column.
- **Answer keys:** questions with answers are imported only from `server-only` modules. The browser never
  receives `correct`.
- **Exams:**
  - Passing is 80%: `correct * 5 >= total * 4`.
  - Retakes are unlimited with no wait.
  - Every attempt draws fresh questions and shuffles the answer options.
  - A failed attempt shows the score and the topics to review, never the correct answers.
  - A question bank holds at least `3 × examSize` questions.
- **Interactive lessons:** every lesson contains at least two interactive kit components.
- **Public pages stay as they are.** Existing public pages and `components/Header.tsx` / `Footer.tsx` must not
  import auth or database code. A database outage may break only academy routes.
- **Site rules:**
  - `TEXT_LINE` stays encoded.
  - Nursing is never mentioned.
  - Copy says "Northeast Louisiana".
  - Reuse `app/globals.css` tokens and classes (`.container`, `.section`, `.card`, `.btn`, `.btn-primary`,
    `.eyebrow`, `.prose`, `.sr-only`).
- **Names:** the area is called **Geaux AI Academy** in copy, and the issuer on badges is **Geaux AI**.

## Review Focus

1. **Stripe sends the same webhook twice, or a refund arrives before the completion event is processed.** Expect
   no duplicate order or enrollment, and the refund wins, leaving the enrollment `revoked`. Pinned in Task 9.
2. **A student who already owns a course clicks Buy again, or double-clicks Buy.** Expect no second Checkout
   session for an active enrollment; the student is sent to the course. Pinned in Task 9.
3. **The score lands exactly on the boundary.**
   - 16/20 passes and 15/20 fails.
   - Submitting the same attempt twice changes nothing.
   - Submitting another user's attempt is rejected.
   - Answers for question ids that weren't drawn are ignored.

   Pinned in Task 11.
4. **Hidden mode leaks.** While hidden, all of these 404 for an anonymous visitor:
   - `/sitemap.xml` (shows no academy URLs)
   - `/badges/[id]`
   - `/badges/[id]/opengraph-image`
   - `/learn/x/buy`
   - `/api/stripe/checkout`
   - an auth sign-up for a non-admin email

   Pinned in Tasks 4 and 13.
5. **The database is unreachable.** `/`, `/about` and `/contact` still render, with no auth or db import in their
   module graph. Pinned in Task 4.

---

### Task 1: Test harness, env module and database schema

**Files:**
- Create:
  - `vitest.config.ts`
  - `test/setup-db.ts`
  - `lib/env.ts`
  - `lib/db/client.ts`
  - `lib/db/schema.ts`
  - `drizzle.config.ts`
  - `drizzle/` (generated migrations)
  - `.env.example`
- Modify:
  - `package.json` (scripts `test`, `test:watch`, `db:generate`, `db:migrate`, plus dependencies)
  - `.gitignore` (add `.env.local`)
- Test: `lib/db/schema.test.ts`

**Interfaces:**
- **Produces:**
  - `env` object from `lib/env.ts`. Every field is required unless noted:
    - `DATABASE_URL`
    - `BETTER_AUTH_SECRET`
    - `BETTER_AUTH_URL`
    - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`
    - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
    - `BUNNY_LIBRARY_ID`, `BUNNY_TOKEN_KEY`
    - `ADMIN_EMAILS`
    - `PREVIEW_KEY`
    - `LEARN_PUBLIC` (optional, default `'false'`)

    The object is validated with zod 4. Validation is lazy, so importing it never throws during `next build`.
  - `getDb(): MySql2Database<typeof schema>` from `lib/db/client.ts`, a pooled singleton built from
    `DATABASE_URL`.
  - Tables in `lib/db/schema.ts`:
    - `orders`: `id` varchar(36) pk, `userId`, `courseSlug`, `kind` `'purchase'|'comp'`,
      `stripeSessionId` unique nullable, `stripePaymentIntentId` nullable, `amountCents` int, `currency`,
      `receiptUrl` nullable, `status` `'paid'|'refunded'|'disputed'|'comp'`, `createdAt`.
    - `enrollments`: `id`, `userId`, `courseSlug`, `orderId`, `status` `'active'|'revoked'`, `createdAt`.
      Unique on (`userId`, `courseSlug`). An org/seat owner column can be added later without changing
      existing rows.
    - `lessonProgress`: pk (`userId`, `courseSlug`, `lessonSlug`), `completedAt`.
    - `examAttempts`: `id`, `userId`, `courseSlug`, `drawn` json `DrawnQuestion[]`, `answers` json nullable,
      `scorePct` int nullable, `passed` boolean nullable, `startedAt`, `submittedAt` nullable.
    - `badges`: `id` varchar(22) pk, `userId`, `courseSlug`, `attemptId`, `displayName`, `issuedAt`,
      `revokedAt` nullable, `revokedReason` nullable.
    - `stripeEvents`: `id` varchar pk (the Stripe event id), `processedAt`.

    Better Auth's own tables are added in Task 3.
  - `test/setup-db.ts` exports `startTestDb(): Promise<{ url: string; stop(): Promise<void> }>`. It uses
    `mysql-memory-server` and runs the drizzle migrations.

- [ ] **Step 1:** Write `lib/db/schema.test.ts`:
  - `migrations apply to a fresh MySQL`: start the test db and query `information_schema.tables`. Expect the
    table set to contain `orders`, `enrollments`, `lesson_progress`, `exam_attempts`, `badges` and
    `stripe_events`.
  - `enrollment is unique per user and course`: insert two `enrollments` rows with the same
    (`userId`, `courseSlug`). Expect the second insert to reject with `ER_DUP_ENTRY`.
- [ ] **Step 2:** Run `npx vitest run lib/db/schema.test.ts`. Expected: FAIL, because the module is missing.
- [ ] **Step 3:** Implement the schema, client and env module, then run `npm run db:generate`. Vitest runs in the
  `node` environment by default, and `jsdom` applies only to `*.test.tsx`.
- [ ] **Step 4:** Run `npx vitest run lib/db/schema.test.ts`. Expected: PASS. Also run `npx tsc --noEmit` and
  `npx next build --webpack`. Both must succeed, with no env vars set during the build.
- [ ] **Step 5:** Commit: `feat(academy): test harness, env and database schema`

### Task 2: Hostinger databases (ops)

**Files:**
- Create: `.env.local` (git-ignored, never printed in output)

**Interfaces:**
- **Produces:**
  - Hostinger database `u661203672_academy`, assigned to `geauxai.tech` (production).
  - Hostinger database `u661203672_academy_dev`, with a remote connection allowed only from Elizabeth's current
    public IP.
  - Migrations applied to both databases.

- [ ] **Step 1:** Create both databases with `hosting_databases_create` (username `u661203672`, website_domain
  `geauxai.tech`). Use a fresh 24-character mixed-case password for each, kept only in `.env.local` and never
  echoed.
- [ ] **Step 2:** Add a remote connection for the dev database from the current IP
  (`hosting_databases_create-remote-connection`).
- [ ] **Step 3:** Run `npm run db:migrate` against dev using `.env.local`. Expected: drizzle-kit reports the
  migrations applied.
- [ ] **Step 4:** Apply migrations to production:
  1. Temporarily allow the current IP on the production database.
  2. Run `DATABASE_URL=<prod via srv2184.hstgr.io> npm run db:migrate`.
  3. Delete that remote rule (`hosting_databases_delete-remote-connection`).
  4. Run `hosting_databases_list-remote-connections`. Expected: no rule left on the production database.
- [ ] **Step 5:** Nothing to commit. Record the database names, never the passwords, in the memory file
  `geauxai-hostinger-build.md`.

### Task 3: Accounts (Better Auth) and email

**Files:**
- Create:
  - `lib/auth.ts`
  - `lib/auth-client.ts`
  - `lib/mail.ts`
  - `lib/access.ts`
  - `app/api/auth/[...all]/route.ts`
- Modify:
  - `lib/db/schema.ts` (add the Better Auth `user`, `session`, `account`, `verification` and `rateLimit`
    tables, generated with `npx @better-auth/cli generate`)
  - New migration
- Test: `lib/auth.test.ts`, `lib/access.test.ts`

**Interfaces:**
- **Consumes:** `env`, `getDb`.
- **Produces:**
  - `auth` from `lib/auth.ts`:
    - Drizzle adapter (mysql).
    - `emailAndPassword` with `requireEmailVerification: true` and `minPasswordLength: 10`.
    - `sendResetPassword` and `emailVerification.sendVerificationEmail` both go through `sendMail`.
    - `rateLimit: { enabled: true, storage: 'database' }`.
    - `databaseHooks.user.create.before` rejects any email not in `ADMIN_EMAILS` while `!isLearnPublic()`.
  - `authClient` from `lib/auth-client.ts`.
  - `sendMail({ to, subject, text, html }): Promise<void>` from `lib/mail.ts`, using nodemailer with
    `SMTP_HOST`/`SMTP_PORT` (465, secure) and `MAIL_FROM`.
  - From `lib/access.ts`:
    - `isLearnPublic(): boolean`, which is `env.LEARN_PUBLIC === 'true'`.
    - `type Viewer = { id: string; email: string; name: string; emailVerified: boolean; isAdmin: boolean }`.
    - `getViewer(): Promise<Viewer | null>`, read from the request headers through `auth.api.getSession`.
      `isAdmin` is `emailVerified && isAdminEmail(email)`.
    - `isAdminEmail(email: string): boolean`, which matches case-insensitively against `ADMIN_EMAILS`.

- [ ] **Step 1:** Write the tests:
  - `lib/access.test.ts`:
    - `isAdminEmail matches case-insensitively`: with `ADMIN_EMAILS='Owner@Geauxai.tech, x@y.z'`, expect
      `isAdminEmail('owner@geauxai.tech') === true` and `isAdminEmail('other@a.b') === false`.
    - `isLearnPublic is false unless exactly "true"`: check `'false'`, `''`, `'TRUE'` and `'true'`.
  - `lib/auth.test.ts`, using the test database with `sendMail` mocked:
    - `sign-up while hidden rejects non-admin email`: `auth.api.signUpEmail` with `a@b.c` rejects, and no user
      row is created.
    - `admin sign-up sends verification and blocks sign-in until verified`: sign-up with the admin email
      resolves, `sendMail` is called once with a link containing `/api/auth/verify-email`, and `signInEmail`
      rejects with `EMAIL_NOT_VERIFIED`.
    - `password reset email is sent`: `requestPasswordReset` for a verified user calls `sendMail` with a link
      containing `/account/reset`.
- [ ] **Step 2:** Run `npx vitest run lib/access.test.ts lib/auth.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Email copy is plain and on-brand, sent from `MAIL_FROM`. Elizabeth approves a new
  alias such as `learn@geauxai.tech` before it's created (an ops step, using `mail_aliases_create-alias` →
  contact@).
- [ ] **Step 4:** Run the same tests. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(academy): accounts with email verification and reset`

### Task 4: Hidden-until-launch gate and preview cookie

**Files:**
- Create:
  - `lib/visibility.ts`
  - `app/api/preview/route.ts`
  - `app/(academy)/layout.tsx`
  - `app/(academy-auth)/layout.tsx`
- Test: `lib/visibility.test.ts`, `test/public-isolation.test.ts`

**Interfaces:**
- **Consumes:** `isLearnPublic`, `getViewer`, `env.PREVIEW_KEY`.
- **Produces:**
  - `canSeeAcademy(viewer: Viewer | null): boolean`, which is `isLearnPublic() || viewer?.isAdmin === true`.
  - `canSeeAuthPages(viewer: Viewer | null, previewCookie?: string): boolean`, which is `canSeeAcademy(viewer)` or a valid
    preview cookie.
  - `previewCookieValue(): string`, which is the HMAC-SHA256 of `PREVIEW_KEY` with `BETTER_AUTH_SECRET`, in hex.
  - The `(academy)` layout calls `notFound()` unless `canSeeAcademy`.
  - The `(academy-auth)` layout calls `notFound()` unless `canSeeAuthPages`.
  - Both layouts export `metadata.robots = { index: false, follow: false }`.
  - `GET /api/preview?key=…`:
    - With the right key, it sets the http-only, secure, SameSite=Lax cookie `geaux_preview` (30 days, path `/`)
      and redirects 303 to `/account/sign-in`.
    - Otherwise it returns 404 with an empty body.
  - The auth handler and the Stripe routes (Task 9) call `canSeeAcademy` / `canSeeAuthPages` themselves, since
    API routes don't pass through layouts.

- [ ] **Step 1:** Write the tests:
  - `lib/visibility.test.ts`:
    - `hidden: anonymous cannot see academy or auth pages`
    - `hidden: admin can see both`
    - `hidden: valid preview cookie opens auth pages only`
    - `hidden: wrong preview cookie opens nothing`
    - `public: anonymous can see both`
  - `test/public-isolation.test.ts` builds the module graph of `app/page.tsx`, `app/about/page.tsx`,
    `app/contact/page.tsx`, `components/Header.tsx` and `components/Footer.tsx` by walking their static imports.
    Expect none to reach `lib/auth`, `lib/db/` or `lib/access`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. The auth route handler wraps `toNextJsHandler(auth)`:
  - `GET` and `POST` return 404 unless `canSeeAuthPages(viewer, cookie)`.
  - The callback paths used by email links, `/api/auth/verify-email` and `/api/auth/reset-password`, stay
    reachable. Their tokens are the guard.
- [ ] **Step 4:** Run the tests. Expected: PASS. Then run `npx next build --webpack && npx next start -p 3417`
  and curl the following:
  - `/learn` returns 404
  - `/account` returns 404
  - `/account/sign-in` returns 404
  - `/api/preview?key=wrong` returns 404
  - `/api/preview?key=$PREVIEW_KEY` returns 303 with a `set-cookie` header
  - `/account/sign-in` with that cookie returns 200
  - `/` returns 200 with no `set-cookie` header
- [ ] **Step 5:** Commit: `feat(academy): hidden-until-launch gate with preview cookie`

### Task 5: Sign-in, sign-up, reset and verify pages

**Files:**
- Create:
  - `app/(academy-auth)/account/sign-in/page.tsx`
  - `app/(academy-auth)/account/sign-up/page.tsx`
  - `app/(academy-auth)/account/forgot/page.tsx`
  - `app/(academy-auth)/account/reset/page.tsx`
  - `components/academy/AuthForm.tsx`
- Test: `components/academy/AuthForm.test.tsx`

**Interfaces:**
- **Consumes:** `authClient`.
- **Produces:** `AuthForm({ mode: 'sign-in'|'sign-up'|'forgot'|'reset', token?: string })`.
  - It follows the markup and error patterns of `components/ContactForm.tsx`: `.form`, `.field`, `.input`,
    `aria-invalid`, an `aria-live` status, and the hint kept in `aria-describedby`.
  - Sign-up fields: name ("Name on your badges"), email and password.
  - Success routes:
    - sign-in goes to `?next` or `/account`
    - sign-up shows "Check your email to confirm your account."
    - forgot always shows the same neutral message
    - reset goes to `/account/sign-in?reset=1`

- [ ] **Step 1:** Write `AuthForm.test.tsx` with a mocked `authClient`:
  - `sign-up shows check-your-email on success`
  - `sign-in shows server error text and marks fields invalid`
  - `forgot shows the same message whether or not the email exists`, which guards against account enumeration
  - `reset rejects passwords under 10 characters before calling the server`
- [ ] **Step 2:** Run the test. Expected: FAIL.
- [ ] **Step 3:** Implement the pages and the form.
  - **Redirects:** `next` is honored only when it starts with `/`, not `//`.
- [ ] **Step 4:** Run the test. Expected: PASS. Then check by hand locally with the preview cookie:
  1. Sign up with the admin email.
  2. The verification email arrives. (In dev, set `SMTP_*` to a real mailbox or log the link when
     `NODE_ENV !== 'production'`.)
  3. Verify, then sign in.
- [ ] **Step 5:** Commit: `feat(academy): account pages`

### Task 6: Course content model, registry and validation

**Files:**
- Create:
  - `lib/learn/types.ts`
  - `content/courses/index.ts`
  - `content/courses/ai-basics-sample/course.ts`
  - `content/courses/ai-basics-sample/lessons/*.mdx` (2 modules × 2 lessons, sample material only)
  - `content/courses/ai-basics-sample/questions.server.ts`
  - `lib/learn/catalog.ts`
  - `lib/learn/questions.server.ts`
  - `mdx-components.tsx`
- Modify: `next.config.mjs` (wrap with `@next/mdx`, `pageExtensions` unchanged)
- Test: `content/courses/courses.test.ts`

**Interfaces:**
- **Produces:**
  - Types in `lib/learn/types.ts`:
    - `Course { slug; title; subtitle; summary; level: 'Beginner'|'Intermediate'|'Advanced'; hours: number; priceCents: number; skills: string[]; draft: boolean; examSize: number; modules: Module[] }`
    - `Module { slug; title; videoId?: string; recap: string[]; lessons: LessonRef[] }`
    - `LessonRef { slug; title; minutes: number; file: string; load: () => Promise<{ default: React.ComponentType }> }`
    - `Question { id: string; topic: string; prompt: string; scenario?: string; options: string[]; correct: number }`
  - From `lib/learn/catalog.ts`:
    - `getCourses({ includeDrafts }): Course[]`
    - `getCourse(slug): Course | undefined`
    - `getLesson(courseSlug, lessonSlug): { course; module; lesson; index; prev?; next? } | undefined`
    - `allLessons(course): LessonRef[]`
  - `getQuestionBank(slug): Question[]` from `lib/learn/questions.server.ts`, which starts with
    `import 'server-only'`.
  - `KIT_COMPONENTS` (string[]) of component tag names, exported from `lib/learn/types.ts` for the validator.

- [ ] **Step 1:** Write `courses.test.ts`, looping over every course including drafts:
  - `slugs are unique and URL-safe` (`/^[a-z0-9-]+$/`)
  - `question bank has at least 3 × examSize questions with unique ids`
  - `every question has 3–5 options and a valid correct index`
  - `every lesson file contains at least two kit components`, which reads `lesson.file` and counts `<Name`
    occurrences for names in `KIT_COMPONENTS`
  - `price is a positive whole number of cents`
- [ ] **Step 2:** Run the test. Expected: FAIL.
- [ ] **Step 3:** Implement the model.
  - The sample course is `draft: true`, so only admins ever see it, even after launch.
  - The sample lessons use the kit from Task 7. Until Task 7 lands, write the tags and let the test count them.
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(academy): course content model and validator`

### Task 7: Interactive lesson kit

**Files:**
- Create `components/academy/kit/`:
  - `SpotTheMistake.tsx`
  - `ChoosePath.tsx`
  - `PromptBuilder.tsx`
  - `PutInOrder.tsx`
  - `BeforeAfter.tsx`
  - `QuickCheck.tsx`
  - `TryAtWork.tsx`
  - `ModuleRecap.tsx`
  - `index.ts`
  - `kit.css` (imported once from the academy layout)
- Modify: `mdx-components.tsx` (register the kit), `lib/learn/types.ts` (`KIT_COMPONENTS` lists the first seven)
- Test: one `*.test.tsx` per component, in the same folder

**Interfaces:**
- **Produces:** client components. Props are plain data, so they're easy to write inside MDX:
  - `SpotTheMistake({ title, lines: { text: string; mistake?: string }[] })`: click or Enter on a line reveals
    `mistake` feedback. A counter shows "found x of n".
  - `ChoosePath({ start: string; nodes: Record<string, { text: string; choices?: { label: string; to: string }[]; outcome?: 'good'|'okay'|'poor' }> })`
  - `PromptBuilder({ blocks: { id; label; text }[]; results: { requires: string[]; output: string; note: string }[] })`
    picks the most specific `results` entry whose `requires` are all selected.
  - `PutInOrder({ steps: { id; text; human?: boolean }[] })` uses a fixed shuffle seeded from the step ids, has
    Move up/Move down buttons (no drag-only interaction), and a Check button.
  - `BeforeAfter({ before: { label; body }; after: { label; body } })` is a toggle with `aria-pressed`.
  - `QuickCheck({ question; options: string[]; correct: number; explain: string })` is practice only and never
    sent anywhere.
  - `TryAtWork({ id; task; tool?: string })` stores its checkbox in localStorage key `geaux-try:${id}` inside a
    try/catch.
  - `ModuleRecap({ points: string[] })`

- [ ] **Step 1:** Write the tests. Each one exercises the component's main interaction with the keyboard
  (Tab/Enter/Space) and checks the result:
  - `SpotTheMistake reveals feedback and counts finds`
  - `ChoosePath follows choices to an outcome and can restart`
  - `PromptBuilder shows the weak result with one block and the strong result with all required blocks`
  - `PutInOrder reports correct only for the authored order`
  - `BeforeAfter toggles aria-pressed and content`
  - `QuickCheck shows explanation after answering, right or wrong`
  - `TryAtWork survives localStorage throwing`
- [ ] **Step 2:** Run `npx vitest run components/academy/kit`. Expected: FAIL.
- [ ] **Step 3:** Implement using the site tokens. Motion respects `prefers-reduced-motion`. Each component
  renders in a `.card` with an eyebrow naming the activity, such as "Spot the mistake".
- [ ] **Step 4:** Run the tests. Expected: PASS. Then run `npx vitest run content/courses` (still PASS).
- [ ] **Step 5:** Commit: `feat(academy): interactive lesson kit`

### Task 8: Catalog, course page, lesson player, progress and video

**Files:**
- Create:
  - `app/(academy)/learn/page.tsx`
  - `app/(academy)/learn/[course]/page.tsx`
  - `app/(academy)/learn/[course]/[lesson]/page.tsx`
  - `lib/learn/enrollment.ts`
  - `lib/learn/progress.ts`
  - `lib/learn/video.ts`
  - `components/academy/LessonNav.tsx`
  - `components/academy/ModuleVideo.tsx`
  - `components/academy/ProgressBar.tsx`
- Test:
  - `lib/learn/enrollment.test.ts`
  - `lib/learn/progress.test.ts`
  - `lib/learn/video.test.ts`

**Interfaces:**
- **Consumes:** catalog functions, `getViewer`, `getDb`.
- **Produces:**
  - `hasAccess(viewer: Viewer, courseSlug: string): Promise<boolean>`: true if the viewer is an admin or has an
    active enrollment.
  - `markLessonComplete(courseSlug, lessonSlug)`: a server action. It requires access, upserts the row, and is
    idempotent.
  - `courseProgress(userId: string, course: Course): Promise<{ done: number; total: number; pct: number; nextLesson?: LessonRef; allDone: boolean; modules: { slug: string; done: number; total: number }[] }>`. The course page and the lesson sidebar show per-module progress from `modules`.
  - `signedEmbedUrl(videoId: string, expiresUnix: number): string` produces
    `https://iframe.mediadelivery.net/embed/${BUNNY_LIBRARY_ID}/${videoId}?token=${sha256hex(BUNNY_TOKEN_KEY + videoId + expires)}&expires=${expires}`.
    Pages use an expiry of now + 4 hours.
  - The course page shows the price and a Buy button (Task 9) or Continue, plus the syllabus, skills, hours and
    level.
  - The lesson page returns 404 without access. It renders the module video on a module's first lesson, then the
    MDX, then a "Mark complete & continue" button.

- [ ] **Step 1:** Write the tests:
  - `video.test.ts`: `signedEmbedUrl uses the Bunny token formula`. With `BUNNY_LIBRARY_ID='999'`,
    `BUNNY_TOKEN_KEY='test-key'`, `signedEmbedUrl('abc-123', 1700000000)` must equal
    `https://iframe.mediadelivery.net/embed/999/abc-123?token=754a652e752913c07cba244d5a2265195773a17ba0c994ad81dbbf1b54e9817c&expires=1700000000`.
  - `enrollment.test.ts`:
    - `no enrollment, no access`
    - `active enrollment grants access`
    - `revoked enrollment denies access`
    - `admin has access without enrollment`
  - `progress.test.ts`:
    - `marking a lesson twice counts once`
    - `pct is 50 after 2 of 4`
    - `allDone true only when every lesson is complete`
    - `nextLesson is the first incomplete lesson in course order`
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the code and the pages. The catalog lists `getCourses({ includeDrafts: viewer?.isAdmin })`.
- [ ] **Step 4:** Run the tests. Expected: PASS. Then check by hand as admin with the sample course: catalog,
  then course, then lessons; progress persists after a reload; mobile width 390px shows no horizontal scroll.
- [ ] **Step 5:** Commit: `feat(academy): catalog, lessons, progress and signed video`

### Task 9: Stripe checkout and webhooks

**Files:**
- Create:
  - `lib/stripe.ts`
  - `app/(academy)/learn/[course]/buy/route.ts`
  - `app/api/stripe/webhook/route.ts`
  - `lib/learn/orders.ts`
- Test: `lib/learn/orders.test.ts`, `app/api/stripe/webhook/route.test.ts`

**Interfaces:**
- **Consumes:** `getViewer`, `hasAccess`, `getCourse`, `getDb`.
- **Produces:**
  - `stripe` client from `lib/stripe.ts`.
  - `POST /learn/[course]/buy` (form post from the course page):
    - Requires a signed-in, verified viewer. Otherwise it redirects to `/account/sign-in?next=/learn/[course]`.
    - If the viewer already has access, it redirects to the course.
    - Otherwise it creates a Checkout Session with:
      - `mode: 'payment'`
      - `price_data` from `course.priceCents`, currency `usd`, product name `course.title`
      - `automatic_tax: { enabled: true }`, with the product tax code for online courses from Stripe Tax's code
        list
      - `customer_email`
      - `client_reference_id: userId`
      - `metadata: { courseSlug }`
      - success `/account?purchased=${slug}`, cancel `/learn/${slug}`

      It then redirects 303 to the session URL.
  - From `lib/learn/orders.ts`:
    - `fulfillCheckout(session)` upserts the order by `stripeSessionId` and the enrollment as `active`. It does
      nothing if the order is already `refunded` or `disputed`.
    - `revokeForPaymentIntent(paymentIntentId, status: 'refunded'|'disputed')` sets the order status and the
      enrollment to `revoked`. It creates a placeholder order keyed by the payment intent if the completion event
      hasn't arrived yet.
    - `grantComp(userId: string, courseSlug: string): Promise<void>` is used by Task 12.
  - `POST /api/stripe/webhook`:
    1. Verifies with `stripe.webhooks.constructEvent(await req.text(), sig, STRIPE_WEBHOOK_SECRET)`. A bad
       signature returns 400.
    2. Skips event ids already in `stripeEvents`.
    3. Handles `checkout.session.completed` (when `payment_status === 'paid'`), `charge.refunded` and
       `charge.dispute.created`.
    4. Returns 200.

- [ ] **Step 1:** Write the tests. Events are signed with `stripe.webhooks.generateTestHeaderString`, against the
  test database:
  - `rejects a bad signature with 400 and writes nothing`
  - `completed session creates one paid order and one active enrollment`
  - `same event delivered twice creates nothing new` (Review Focus 1)
  - `refund before completion leaves enrollment revoked` (Review Focus 1)
  - `dispute revokes access`
  - `buy redirects an already-enrolled user to the course without calling Stripe` (Review Focus 2;
    `stripe.checkout.sessions.create` mocked and asserted not called)
  - `buy returns 404 while hidden for a non-admin` (Review Focus 4)
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the code. The receipt URL comes from the charge (`receipt_url`) on fulfillment, by
  retrieving the payment intent with `expand: ['latest_charge']`.
- [ ] **Step 4:** Run the tests. Expected: PASS. Then test end to end locally with the Stripe CLI:
  1. `stripe listen --forward-to localhost:3417/api/stripe/webhook`.
  2. Buy the sample course with test card 4242 4242 4242 4242.
  3. Expected: you land on `/account` and the course unlocks.
- [ ] **Step 5:** Commit: `feat(academy): Stripe checkout and webhooks`

### Task 10: Badges and public verification

**Files:**
- Create:
  - `lib/learn/badges.ts`
  - `app/(academy)/badges/[id]/page.tsx`
  - `app/(academy)/badges/[id]/opengraph-image.tsx`
  - `components/academy/BadgeArt.tsx`
- Test: `lib/learn/badges.test.ts`

**Interfaces:**
- **Consumes:** `getDb`, `getCourse`.
- **Produces:**
  - `newBadgeId(): string`, 22 characters, base62, from `crypto.getRandomValues`.
  - `issueBadge(userId: string, courseSlug: string, attemptId: string, displayName: string): Promise<string>`: idempotent per (user, course).
  - `getBadge(id): Promise<{ badge; course } | null>`
  - `revokeBadge(id, reason)`
  - `linkedInAddUrl(badge, course): string`, which builds
    `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=<course.title>&organizationName=Geaux%20AI&issueYear=<YYYY>&issueMonth=<M>&certUrl=https://geauxai.tech/badges/<id>&certId=<id>`
    with every value URL-encoded.
  - `BadgeArt({ course, size })`: an inline SVG in the brand style (green `#1F4D3A`, gold `#E2B23C`, cream
    `#FBF6EC`, the G-mark from `public/logo-mark.svg`) with the course title.
  - The verification page is public once launched. It shows:
    - display name
    - course
    - issue date
    - skills
    - the BadgeArt
    - "Issued by Geaux AI"
    - status: Valid, or Revoked with the date

    Unknown ids return 404. The page carries the "Add to LinkedIn" and copy-link buttons.
  - The OG image is 1200×630, rendered with `next/og`.

- [ ] **Step 1:** Write the tests:
  - `newBadgeId is 22 base62 chars and 1000 ids are unique`
  - `issueBadge twice for the same user and course returns the same id`
  - `revoked badge reports revoked status and date`
  - `linkedInAddUrl encodes the title and contains certId and certUrl`
  - `display name is stored at issue time and later name changes don't alter it`
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the code and pages.
- [ ] **Step 4:** Run the tests. Expected: PASS. Then by hand: insert a badge row for the admin in dev, open `/badges/<id>` and its OG image, and confirm the LinkedIn link pre-fills.
- [ ] **Step 5:** Commit: `feat(academy): verifiable badges with LinkedIn link`

### Task 11: Final exam

**Files:**
- Create:
  - `lib/learn/exam.ts`
  - `lib/learn/exam-actions.ts` (`'use server'`)
  - `app/(academy)/learn/[course]/exam/page.tsx`
  - `components/academy/ExamForm.tsx`
- Test: `lib/learn/exam.test.ts`, `lib/learn/exam-actions.test.ts`

**Interfaces:**
- **Consumes:** `getQuestionBank`, `hasAccess`, `courseProgress`, `getDb`, `issueBadge` (Task 10).
- **Produces:**
  - `DrawnQuestion { qid: string; order: number[] }`, where `order` holds the displayed position → the original
    option index.
  - `drawExam(bank: Question[], size: number, rand: () => number): DrawnQuestion[]`: distinct questions, options
    shuffled.
  - `toClientExam(bank, drawn): { qid; prompt; scenario?; options: string[] }[]`: options in displayed order, and
    no `correct` field.
  - `gradeAttempt(bank, drawn, answers: Record<string, number>): { correct: number; total: number; scorePct: number; passed: boolean; reviewTopics: string[] }`:
    - `answers` uses displayed indexes.
    - `scorePct = Math.floor(correct * 100 / total)`.
    - `passed = correct * 5 >= total * 4`.
    - `reviewTopics` holds the unique topics of missed questions, in bank order.
    - Unknown qids are ignored.
  - Server actions:
    - `startAttempt(courseSlug)` requires `hasAccess(viewer, courseSlug)` and `allDone` (builder's call: the exam unlocks once every lesson is complete), then inserts an attempt and returns
      `{ attemptId, questions: toClientExam(...) }`.
    - `submitAttempt(attemptId, answers)`:
      - Requires the attempt to belong to the viewer and to be unsubmitted.
      - Grades and stores the result.
      - On a pass, calls `issueBadge` (Task 10).
      - Returns `{ scorePct, passed, reviewTopics, badgeId? }` and never the correct answers.
  - There is no limit on attempts and no wait between them.

- [ ] **Step 1:** Write the tests:
  - `exam.test.ts`:
    - `draws size distinct questions`
    - `two draws with different seeds differ`
    - `options are a permutation`
    - `16 of 20 passes and 15 of 20 fails` (Review Focus 3)
    - `scorePct floors (79.9 → 79)`
    - `answers for undrawn qids are ignored` (Review Focus 3)
    - `toClientExam output has no "correct" key anywhere`, checked by searching `JSON.stringify` for `"correct"`
    - `reviewTopics lists missed topics once`
  - `exam-actions.test.ts`:
    - `cannot start before all lessons are done`
    - `submitting twice returns the first result and changes nothing` (Review Focus 3)
    - `submitting another user's attempt is rejected` (Review Focus 3)
    - `pass issues exactly one badge`
    - `retake can start immediately after a fail`
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the code. The exam page explains the rules (80% to pass, retake any time, new
  questions each time). A failed result lists the topics to review, with links to the matching lessons. A
  passing result shows the badge with links to share it.
- [ ] **Step 4:** Run the tests. Expected: PASS. Then by hand as admin: pass the sample exam, open the badge page and its OG image, and confirm the LinkedIn link pre-fills.
- [ ] **Step 5:** Commit: `feat(academy): auto-graded final exam with instant retakes`

### Task 12: Student dashboard and admin

**Files:**
- Create:
  - `app/(academy)/account/page.tsx`
  - `app/(academy)/account/admin/page.tsx`
  - `lib/learn/admin.ts`
  - `lib/learn/admin-actions.ts`
- Test: `lib/learn/admin.test.ts`

**Interfaces:**
- **Consumes:** everything above.
- **Produces:**
  - `/account` requires a signed-in viewer (otherwise it redirects to sign-in) and shows:
    - My courses, each with a ProgressBar and Continue
    - My badges, linking to their pages
    - Receipts, as `receiptUrl` links
    - "Name on your badges", editable through `authClient.updateUser`
    - Sign out
  - `/account/admin` returns 404 unless `isAdmin` and shows:
    - students: email, name, joined, courses
    - orders: date, course, amount, status
    - Comp a course (email + course select, then `grantComp`)
    - Revoke a badge (id + reason, then `revokeBadge`)
    - pass rate per course
  - `passRate(attempts: { userId; passed: boolean | null }[]): { attempted: number; passed: number; rate: number }`
    counts distinct users who submitted at least one attempt, and distinct users with any passing attempt.
    `rate = attempted ? passed / attempted : 0`.

- [ ] **Step 1:** Write the tests:
  - `passRate counts users not attempts (3 attempts by one user who passed on the third → 1/1)`
  - `unsubmitted attempts are not counted`
  - `grantComp creates a comp order and active enrollment and is idempotent`
  - `admin actions reject a non-admin viewer`
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the code and pages.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(academy): student dashboard and admin view`

### Task 13: Launch wiring (sitemap, nav, legal) behind the switch

**Files:**
- Create: `app/terms/page.tsx`, `lib/learn/launch.ts`
- Modify:
  - `app/sitemap.ts`
  - `components/Header.tsx`
  - `components/Footer.tsx`
  - `app/privacy/page.tsx`
  - `lib/site.ts`
- Test: `lib/learn/launch.test.ts`

**Interfaces:**
- **Produces:**
  - `LEARN_NAV_PUBLIC` (from `lib/site.ts`): a build-time boolean read from `process.env.LEARN_PUBLIC`, so Header
    and Footer stay free of auth imports. A rebuild is needed to show the nav item, which is acceptable since
    launch means a redeploy anyway.
  - `academySitemapEntries(): MetadataRoute.Sitemap`: empty unless `isLearnPublic()`. Otherwise it lists
    `/learn` and each non-draft `/learn/[slug]`.
  - The "Courses" nav item links to `/learn` only when `LEARN_NAV_PUBLIC`.
  - `/terms`: terms of sale and a refund policy. It is noindex and unlinked until launch.

    > **Refund policy.** Text comes from Elizabeth before launch. The 14-day/under-30% default is a placeholder
    > she must confirm.

  - `/privacy` gains an "Accounts and course purchases" section, shown only when `isLearnPublic()`. It covers:
    - account data
    - progress
    - exam attempts
    - badges, which are public by design
    - Stripe for payments
    - Bunny for video
    - Hostinger for hosting and email
    - deletion on request

- [ ] **Step 1:** Write `launch.test.ts`:
  - `sitemap has no academy URLs while hidden` (Review Focus 4)
  - `sitemap lists learn and non-draft courses when public`
  - `draft courses never appear in the sitemap`
- [ ] **Step 2:** Run the test. Expected: FAIL.
- [ ] **Step 3:** Implement the changes.
- [ ] **Step 4:** Run the full suite `npx vitest run`. Expected: all PASS. Then run `npx tsc --noEmit` and
  `npx next build --webpack`. Both must succeed.
- [ ] **Step 5:** Commit: `feat(academy): launch wiring behind LEARN_PUBLIC`

### Task 14: Deploy hidden to production and verify

**Files:** none (ops).

- [ ] **Step 1:** Elizabeth does these herself:
  - Create the Stripe account and turn on Stripe Tax.
  - Create the Bunny Stream library.
  - Approve the `learn@` alias.

  Keys are pasted into Hostinger by her, or passed through `.env.local` and never echoed.
- [ ] **Step 2:** Set the production env vars with `hosting_nodejs_replace-environment-variables`:
  - **Values:**
    - `DATABASE_URL` at `127.0.0.1:3306`
    - `BETTER_AUTH_URL=https://geauxai.tech`
    - `LEARN_PUBLIC=false`
    - Stripe **test** keys
  - **Full replace:** read the existing variables first and include them all.
- [ ] **Step 3:** Register the Stripe test-mode webhook endpoint `https://geauxai.tech/api/stripe/webhook` for
  `checkout.session.completed`, `charge.refunded` and `charge.dispute.created`, then store its signing secret.
- [ ] **Step 4:** Deploy, then run `wait.mjs build`. Expected: build state `completed`.
- [ ] **Step 5:** Verify on the live site with curl, as an anonymous visitor:
  - `/learn`, `/account`, `/account/sign-in`, `/badges/abc`, `/terms`, `/api/stripe/webhook` (GET) and
    `/learn/ai-basics-sample/buy` (POST) all return 404.
  - `/sitemap.xml` contains no `/learn`.
  - `/`, `/about` and `/contact` return 200 as before.

  Then, with Elizabeth signed in through the preview link: buy the sample course with test card 4242, finish the
  lessons, pass the exam, and open the badge page.
- [ ] **Step 6:** Commit any fixes, then `git push origin main`. Update the memory file covering the
  launch-switch, preview-link and database names (no secrets).

## Deviation from the spec

The spec lists `courses`, `modules`, `lessons` and `questions` database tables. They are not created here.
The spec also says course content lives in the repo as typed files, so the database holds only what students
generate. Duplicating content in tables would drift.

## Not in this plan

- **Writing the 3 launch courses.** Each course is its own plan: topic, outline, lessons, question bank and video
  script, drafted with Elizabeth and reviewed by her on the hidden site.
- **Launch day.** Live Stripe keys, `LEARN_PUBLIC=true`, rebuild, and announcing the courses on the site. This is
  a short checklist run when the courses are approved.
- **Later phases from the spec:** team seats, all-access membership, the reviewed "Geaux AI Certified" tier, and
  Open Badges 3.0 export.
