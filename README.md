# Geaux AI website

The public site for [geauxai.tech](https://geauxai.tech): practical AI training, safe-use reviews and
workflow pilots for small businesses in Rayville and Northeast Louisiana.

- **Frontend:** Next.js 16 (server-rendered), in this repository.
- **Content:** headless WordPress at [geauxai.tech/cms](https://geauxai.tech/cms/wp-admin). Posts,
  pages and images are edited there, and the site reads them on every request, so content changes
  need no redeploy.
- **Contact form:** Contact Form 7 on the WordPress install, submitted from `components/ContactForm.tsx`.

## Run locally

```bash
npm install
npm run dev
```

## Build settings (Hostinger)

| Setting | Value |
|---|---|
| Framework / app type | Next.js (`next`) |
| Node version | 22 |
| Package manager | npm |
| Build script | `build` (`next build --webpack`) |
| Output directory | `.next` |
| Root directory | `.` |

Fixed copy for services, consultation topics and examples lives in `lib/site.ts` (there are no set prices; `/pricing` redirects to `/contact`); everything that talks to
WordPress is in `lib/data.ts`.
