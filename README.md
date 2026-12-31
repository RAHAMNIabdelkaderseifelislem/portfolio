<div align="center">

# AbdElKader Seif El Islem Rahmani

### AI Researcher · Engineer · Advisor

Personal research & engineering portfolio — generative methods for autonomous, self-improving agents,
production LLM systems, ISO/IEC 42001 services, and university lecturing.

[![Production](https://img.shields.io/website?url=https%3A%2F%2Faekrahmani.netlify.app&label=production)](https://aekrahmani.netlify.app)
[![CI](https://github.com/RAHAMNIabdelkaderseifelislem/portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/RAHAMNIabdelkaderseifelislem/portfolio/actions/workflows/ci.yml)
![Version](https://img.shields.io/badge/version-3.0.1-blue)

**Production:** [https://aekrahmani.netlify.app](https://aekrahmani.netlify.app) — deployed automatically by Netlify from `main` · Pull requests get instant Deploy Previews

</div>

## About the work

I work on one question from two sides: **how intelligent systems measurably improve — and what it
takes to run them in production.** As a PhD researcher at the University of Naama – Salhi Ahmed, I study
generative and cognitive architectures for autonomous, self-improving agents: retention and memory,
stochastic self-improvement, and monitoring-based adaptation (MIND-META). As an engineer, I build and
ship production LLM/RAG and agentic systems on FastAPI, PostgreSQL, Docker and CI/CD (70+ production
releases), where evaluation quality and justifiable metrics matter more than demos.

Beyond research and builds, I advise teams on AI architecture, coach engineers and researchers 1:1,
and lecture at the universities of Naama and Saida. I am a **PECB-certified ISO/IEC 42001 Lead
Implementer**, offering ISO/IEC 42001 implementation, AI risk assessment, and gap-analysis services
alongside custom AI development.

This website is itself an engineering artefact: a Next.js editorial portfolio whose entire public
surface — publications, projects, services, navigation, page copy, open call dates — is managed
through a secured admin panel (Zod-validated content document on Netlify Blobs, revisions and
backups, session-based auth), with a Google Drive–synced Course Studio for teaching materials and a
booking flow that syncs approved calls to Google Calendar.

**Production:** <https://aekrahmani.netlify.app> · **Repository:** this repo (`main` deploys to production; pull requests deploy previews). There is intentionally **no Vercel configuration anywhere in this repo**.

## Pages

| Route | Contents |
|---|---|
| `/` | Identity-first homepage: headline *"Researching how intelligent systems improve. Building the systems that make it possible."*, the professional portrait in an editorial hero frame, two pathways (Research / Engineering), featured research, publications, projects, experience, credentials, writing, lecturing, contact |
| `/research` | Research questions, themes and projects, research map, publications by status, evolution timeline, collaborators |
| `/engineering` | Production experience, capabilities, and projects by category (production, open-source, research implementations, independent, private) |
| `/engineering/[slug]` | Project case study: problem, motivation, role, contributions, architecture, technologies, results, links, screenshots |
| `/publications`, `/publications/[slug]` | Publication records with honest statuses (published → in-progress), DOI/publisher/PDF links, abstract if recorded, plain + BibTeX citations |
| `/experience` | Employment and independent work, kept distinct, metrics in context |
| `/credentials` | Certificates (ISO/IEC 42001 Lead Implementer featured), education, skills, CV download |
| `/blog`, `/blog/[slug]` | Articles in five categories with tags, Markdown rendering, references, related work, RSS |
| `/lecturing` | Course/TD/TP lecturing record by academic year and semester, plus mentoring (`/teaching` redirects here) |
| `/course-studio`, `/course-studio/[slug]` | Personal teaching portfolio: course presentations (PDF/Google Slides/PowerPoint) synced from Google Drive, embedded preview where shared, server-enforced downloads |
| `/services` | Advisory, 1:1 coaching, custom development, ISO/IEC 42001 implementation / risk assessment / gap analysis, and lecturing — each track links into the contact form pre-selected |
| `/contact` | Academic/professional email, enquiry form with reply-method choice (email within a week, or **book a call** at an open date published in the admin panel), WhatsApp service buttons, profile links |

Design system: six visitor-selectable colorways, each in light and dark (twelve complete
variants), built on one token layer (`app/globals.css`, registry in `lib/themes.js`) —
**Midnight Editorial** (default; `#172438` / `#223249`, parchment text `#F3EFE6`, copper
`#C49A62`), **Ivory Academic** (`#F5F1E8`, ink `#202A35`, bronze `#8A5F33`), **Graphite
Technology** (`#171B22` + steel-blue `#75A9D1`), **Forest Intelligence** (`#172B27` + brass
`#C2A477`), **Monochrome Studio** (`#111315`, grey accent) and **Classic Zellij** (the original
site style: plaster `#F1F3EF`, zellij teal `#0B6B68`, lapis `#233F8C`, saffron highlight). The
selector pairs a colorway with a Light / Dark / System mode; *System* follows the OS preference
within the chosen colorway. A pre-paint script applies the
visitor's stored choice (localStorage only) before first render — no flash, no reload; the
administrator-configured site default (Appearance settings) themes first-time visits. Typography:
Newsreader (display serif), Inter (UI), IBM Plex Mono (metadata); numbered editorial sections
(`Research / 01`), fine rules, and the AR-monogram personal mark (`components/Brand.jsx`, assets
in `public/brand/`). The admin is a separate workspace design system (grouped sidebar, dashboard
overview, Appearance previews) with its own stable dark/light appearance, independent of the
public theme. See `docs/ARCHITECTURE.md` for the full picture.

## Quick start

```bash
npm install
ADMIN_PASSWORD=your-local-passphrase npm run dev   # http://localhost:3000
```

Local development uses an in-memory store with the same semantics as Netlify Blobs, so the admin,
uploads, backups and persistence all work locally (data resets when the server restarts — in
production Netlify Blobs is the durable store).

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `ADMIN_PASSWORD` | **Yes** (for `/admin`) | Single-admin password, checked only on the server |
| `ADMIN_SESSION_SECRET` | Recommended | Signing key for admin session tokens. If unset, derived from `ADMIN_PASSWORD` |
| `ADMIN_SESSION_TTL_HOURS` | No (default `12`) | Admin session lifetime |
| `NEXT_PUBLIC_SITE_URL` | No | Canonical URL for metadata/sitemap/RSS. Defaults to `https://aekrahmani.netlify.app` |
| `GOOGLE_DRIVE_API_KEY` | No | Course Studio sync via Drive API for files shared "anyone with the link" |
| `GOOGLE_DRIVE_CLIENT_ID` + `GOOGLE_DRIVE_CLIENT_SECRET` + `GOOGLE_DRIVE_REFRESH_TOKEN` | No | Course Studio sync/download proxy for the owner's Drive files (files stay private; the site checks visibility per request) |
| `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` + `GOOGLE_REFRESH_TOKEN` | No | Optional: automatic Google Calendar sync for approved call bookings (scope `calendar.events`). Without these, the admin uses a one-click "Add to Google Calendar" link instead |
| `GOOGLE_CALENDAR_ID` | No (default `primary`) | Calendar that approved bookings are added to when the API vars above are set |

Copy `.env.example` to `.env.local` for local runs. In Netlify: **Site configuration → Environment
variables**. Never commit secrets (`.env*` is gitignored; CI also secret-scans).

**Google Drive (Course Studio), optional:** `GOOGLE_DRIVE_API_KEY` syncs files shared "anyone with the link".
For private files use OAuth instead: create a Desktop-app OAuth client in Google Cloud Console (Drive API
enabled, your account as consent-screen test user), then mint a refresh token with
`node scripts/get-drive-refresh-token.mjs url <CLIENT_ID>` followed by the `exchange` command it prints,
and set `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, `GOOGLE_DRIVE_REFRESH_TOKEN` in Netlify.

## Netlify configuration

- Build command: `npm run build` (already in `netlify.toml`), Node 20.
- No publish directory: Netlify detects Next.js.
- Netlify Blobs stores are created automatically on first write:
  `portfolio` (content JSON, revisions, backups, session revocations) and
  `portfolio-assets` (photo, CV, certificate/media uploads).
- Deploy Previews work as usual; production stays `aekrahmani.netlify.app`.

## Admin authentication & security

`/admin` uses **server-side sessions** (the previous `sessionStorage` password design is gone):

- `POST /api/auth/login` checks the password with a timing-safe comparison and issues a signed,
  expiring token in an **HttpOnly, SameSite=Lax cookie** (`Secure` in production).
- Session revocation is server-side: logging out immediately invalidates the token, even if a copy
  of the cookie survives.
- Login attempts are rate-limited per IP (6 failures / 15 min → `429`).
- Every mutating admin API call requires the session **and** a CSRF guard (custom
  `x-admin-request` header + same-origin `Origin` check).
- `GET /api/content` returns only public content (draft articles and hidden records filtered out)
  unless a valid admin session is present.
- Uploads are validated by **file content** (magic bytes), size-limited (photo 3 MB; CV/certificate/
  media 4.5 MB), and served with `nosniff`.
- Markdown is rendered by an escape-first renderer (`lib/markdown.js`): raw HTML in articles is
  shown as text, and only `http(s)`, `mailto:` and root-relative links are emitted.

Admin sections: Overview, Profile, Statistics, Publications, Research Projects, Engineering Projects,
Experience, Certifications, Blog (with rendered preview), Lecturing, Skills, Timeline, Contact,
CV & Documents, Media Library, SEO, Appearance, Site Content (Navigation & Footer, Services/Steps/Testimonials, Open Dates for Calls, Page Copy & Labels), Bookings & Approvals, Backups & Revisions, Advanced JSON (import/export). Lists support
search, reordering, visibility/featured toggles, confirmed deletions, unsaved-change warnings, and a
browser-kept draft if the tab closes mid-edit. Saving runs full schema validation server-side.

## Content model (schema v4)

One JSON document (`data/content.json`, mirrored to Netlify Blobs) validated with **Zod**
(`lib/schema.js`). Collections:

- `papers` — publications: title, abstract, authors, venue, publisher, year/month, DOI, ISBN,
  pages, publisher URL, PDF URL, `status` (`published | accepted | in-press | preprint | submitted |
  in-progress`), tags, related research project, `featured`, `visibility`, slug, id, timestamps.
- `projects` — name, slug, description, problem, motivation, role, contributions, architecture,
  technologies, results, screenshots/diagrams, GitHub/deployment/docs URLs, status, category
  (`open-source | production | independent | research-implementation | private`), tags, featured,
  visibility. **Publishing rule:** a public open-source project must have both GitHub and deployment
  URLs unless a `nonDeployedException` reason is recorded. Confidential work is described by
  architecture/outcomes only.
- `articles` — blog: title, slug, excerpt, Markdown content, cover image, category
  (`engineering-stories | research-notes | technical-case-studies | lessons-advice | tutorials`),
  tags, author, published/updated dates, `draft|published`, featured, SEO fields, references,
  related projects/publications, reading time.
- `certificates` — title, issuer, issue/expiration dates, credential ID, verification URL,
  image/PDF, description, category, featured, visibility.
- `researchProjects`, `courses` (lecturing), `experience`, `stats`, `evolution` (timeline),
  `capabilities`/`skills`, `researchMap`, plus `profile`, `contact`, `cv`, `seo`.
Schema v3 moved every static-page string into the document (`site.copy`/`site.labels`, navigation,
service tracks, testimonials, inquiry types…); v4 adds `availabilitySlots` — the open call dates
visitors pick from on `/contact`. Booking/enquiry requests live outside the document (same Blobs
store, `bookings` key) and are approved from the admin panel.

All records carry stable `id`s; URL-addressable records carry validated unique `slug`s. Unknown
legacy properties are preserved end-to-end (loose schemas + pass-through migration).

### Migration (v1 → v4)

```bash
npm run migrate-data   # idempotent; rewrites data/content.json to the current schema (v4)
```

Migration (`lib/migrate.js`, used on every read): fills ids/slugs/timestamps/visibility defaults,
genuinely preserves the historical publication status, derives structured `certificates` from the
legacy CV string list **once** (the legacy list itself is kept), rewrites the obsolete
"University Centre of Naama" to **"University of Naama – Salhi Ahmed"**, and deep-merges saved
Blobs content over bundled defaults (objects merge recursively; arrays replace — the old shallow
merge that could silently drop nested edits is fixed). Empty collections stay empty, so admin
deletions are respected. `scripts/validate-content.mjs` checks the bundled file in CI.

### Backup, restore, revisions

Every admin Save first snapshots the previous document as a **revision** (last 20 kept) in Blobs.
The Backups & Revisions tab can create named backups and restore/delete any snapshot; restores go
through the same validated save path. Export/Import JSON is available in Advanced JSON.
"Reset to built-in" deletes the Blobs document and falls back to `data/content.json` (export first
if unsure — reset does not snapshot).

## Blog & project publishing workflows

- **Article:** Admin → Blog → edit → Preview → set status `published` with a date → Save.
  Published articles appear on `/blog`, in `/sitemap.xml` and `/rss.xml` with Article JSON-LD.
  Drafts 404 publicly, are excluded from sitemap/RSS/public API, and carry `noindex` guidance.
- **Project:** Admin → Engineering Projects → fill the case study → Save. The open-source rule
  above is enforced at Save with a readable error. Detail pages render only links present in the
  record — nothing is invented.
- **Publication:** Admin → Publications → set the honest status; DOI/publisher/PDF links render
  only when recorded. Citation (plain + BibTeX) is generated from the recorded fields.

## Photo, CV and media

Admin → CV & Documents: photo (auto-resized to 1000 px in-browser) and CV PDF. Fallbacks:
`public/photo.jpg` and the PDF named in `cv.file`. Admin → Media Library uploads certificate
documents (`/api/asset/certificate-<slug>`) and general media (`/api/asset/media-<name>`); link
them from the relevant record fields.

## Testing

```bash
npm test                 # unit tests: slugs, migration, schemas, publishing rules, Markdown safety, auth, store
npm run lint             # ESLint (next/core-web-vitals)
node scripts/validate-content.mjs
npm run build
# smoke (server running):  SMOKE_BASE_URL=http://127.0.0.1:3000 npm run smoke
# E2E (needs Chromium):    npx playwright install chromium && npm run test:e2e
```

`tests/smoke.mjs` is read-only HTTP coverage (pages, article 404s, sitemap/RSS exclusions, 401s).
Playwright specs (`e2e/portfolio.spec.js`, desktop + Pixel 5 projects) cover the full flows:
homepage, research, engineering + project detail, publication citations, blog + draft protection,
credentials, lecturing, invalid login, login/persistence/logout revocation, draft→publish, project
creation, publication editing, certificate upload validation, and backups.

## GitHub Actions

- `.github/workflows/ci.yml` — on push/PR: lint, unit tests, content-schema validation, production
  build, HTTP smoke; plus a Playwright job (desktop + mobile).
- `.github/workflows/security.yml` — `npm audit` (fails on critical) and gitleaks secret scanning,
  weekly schedule included. Least-privilege `permissions: contents: read`.
- `.github/dependabot.yml` — weekly npm + GitHub Actions updates.

No deployment workflows exist here by design: Netlify deploys this repo, and production is never
deployed from CI or from feature branches.

## Deployment

Push to the default branch (or merge a PR) → Netlify builds with `npm run build`. Set the four
environment variables above in Netlify, redeploy once, then sign in at `/admin`. The existing
production URL `https://aekrahmani.netlify.app` is unchanged by this redesign.

## Documentation

- `docs/ARCHITECTURE.md` — system design, data flow, security model, design system.
- `docs/STYLE_PROMPT.md` — original styling/content rules (historical reference).
