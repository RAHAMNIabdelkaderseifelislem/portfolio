# Architecture

## Overview

A Next.js 15 (App Router, plain JavaScript) + React 19 site on Netlify, with Netlify Blobs as the
only datastore. One administrator edits all content through `/admin`; public pages render only
published/visible records. There is no database server, no client-side credential storage, and no
second hosting provider.

```
Browser ── public pages (SSR, force-dynamic reads) ──► lib/content.getPublicContent()
   │                                                            │
   │                                                    migrate(v2) ∘ deepMerge(saved, bundled)
   │                                                            │
   ├─ /admin (client) ── cookie session ──► /api/auth/*         ▼
   │        │                              /api/content     Netlify Blobs "portfolio"
   │        ├─ PUT validated (Zod) ───────► saveContent ──► snapshot "revision:<ts>" (keep 20)
   │        ├─ /api/backups ──────────────► named snapshots "backup:<ts>"
   │        └─ /api/asset/<kind> ─────────► Netlify Blobs "portfolio-assets"
   └─ RSS / sitemap / robots ◄── published records only
```

Locally (no Netlify context) `lib/store.js` swaps Blobs for an in-memory store with identical
semantics, which is what makes admin, uploads, tests and Playwright work under `npm run dev`.

## Modules

| File | Responsibility |
|---|---|
| `lib/store.js` | Storage abstraction: Blobs when available, memory otherwise (JSON, buffers, listing) |
| `lib/content.js` | Document load/save, deep merge, public filtering, revisions/backups, asset metadata |
| `lib/schema.js` | Zod schemas v2 + cross-record rules (unique slugs, project publishing, draft completeness) |
| `lib/migrate.js` | v1→v2 migration (idempotent, legacy-preserving), deep merge |
| `lib/auth.js` | Password check, signed sessions, revocation, cookies, rate limiting, CSRF guard |
| `lib/markdown.js` | Escape-first Markdown → HTML (headings, lists, tables, code, quotes, links/images) |
| `lib/seo.js`, `lib/format.js` | Canonical URLs, JSON-LD builders, citations, status labels |
| `lib/slug.js` | Slug generation/validation, reading time |
| `app/(site)/*` | Public pages (home, research, engineering, experience, credentials, publications, blog, lecturing, contact) |
| `app/admin/page.jsx` + `components/admin/*` | Modular admin workspace (field defs in `defs.js`, widgets in `fields.jsx`, panels in `panels.jsx`) |
| `app/api/auth/*`, `app/api/content`, `app/api/backups`, `app/api/asset/[kind]`, `app/rss.xml` | APIs |
| `scripts/migrate-data.mjs`, `scripts/validate-content.mjs` | One-shot data migration; CI schema gate |

## Data model notes

- `papers` is the historical key for publications (kept for compatibility; the UI calls them
  Publications). `courses` is the lecturing collection; `evolution` is the timeline;
  `capabilities`/`skills` are aliases kept in sync by migration.
- Every save is validated twice: client-side messages in the admin, authoritatively on the server
  (`validateContent`). A failed validation never reaches storage.
- Drafts/hidden records exist only in the full document. `getPublicContent()` is the single choke
  point for public reads — pages, sitemap, RSS and the public API all use it, so a draft cannot
  leak through a forgotten filter.
- Revisions: before overwriting, the previous document is stored under `revision:<padded-ts>`;
  pruning keeps the newest 20. Named backups (`backup:<ts>`) have no automatic pruning.

## Security model

- **Authentication:** `ADMIN_PASSWORD` compared in constant time on the server only. Success →
  HMAC-signed token (`ADMIN_SESSION_SECRET` or derived from the password) in an HttpOnly,
  SameSite=Lax cookie, `Secure` under `NODE_ENV=production`, expiring after
  `ADMIN_SESSION_TTL_HOURS` (default 12).
- **Revocation:** logout records the token `jti` in Blobs (`auth:revoked`), pruned by expiry.
  A copied cookie dies with logout.
- **Rate limiting:** per-IP failure counters (in-process; Netlify functions are short-lived, so
  this is a speed bump, not a vault — the password plus constant-time check is the wall).
- **CSRF:** mutations require the custom `x-admin-request: 1` header (cross-site forms cannot set
  it) and reject mismatched `Origin` hosts.
- **Authorization:** every mutating route calls `requireAdmin()`; asset `PUT/DELETE` included.
  `GET /api/content` is public-filtered unless a session exists.
- **Uploads:** size limits + magic-byte sniffing; claimed MIME types are ignored. Served with
  `X-Content-Type-Options: nosniff` and versioned immutable caching only when `?v=` is present.
- **Rendering:** article Markdown is escaped before transformation; only allow-listed URL schemes
  become links. JSON-LD is emitted with `<` escaped.
- **Exposure:** `poweredByHeader: false`; robots disallows `/admin` and `/api/`; admin layout is
  `noindex`; drafts 404 and are absent from sitemap/RSS.

## Design system

**Midnight Indigo & Parchment + Antique Copper** (tokens in `app/globals.css`). Dark (default):
bg `#182235`, surface `#202D40`, elevated `#28374A`, text `#F1EDE3`, muted `#B6C0CB`, copper accent
`#BE9863`, borders `#39475A`. Light (independent design, not an inversion): parchment bg `#F1EDE3`,
white surfaces, indigo text `#182235`, accent `#8A6234`. The suggested copper values were refined
(#B18A58 → #BE9863 dark, #A77B45 → #8A6234 light) so accent text meets WCAG AA on backgrounds and
surfaces in both themes. A muted steel-indigo (`--accent2`) distinguishes engineering from research.
Typography: Newsreader (display/long-form), Inter (UI), IBM Plex Mono (metadata); forced uppercase
was removed from labels in the second iteration — technical annotations read as written.
Dark is the default (`[data-theme]` persisted to `localStorage`, applied pre-paint).

**Personal mark** (`components/Brand.jsx`): a geometric **AR monogram** — A's copper crossbar and
R's copper leg inside an open square frame (iteration, not a closed system). Variants: framed
(primary lockup with the RAHMANI wordmark), plain, mono (single-colour documents), and tile-dark /
tile-light app tiles. Static assets live in `public/brand/` (`logo-primary.svg`,
`logo-primary-dark.svg`, `logo-mono.svg`, `logo-tile.svg`, `logo-tile-light.svg`) with
`public/favicon.svg` as the browser-tab icon. Fig. 01, the labelled conceptual agent loop
(perception → reasoning → memory → adaptation → evaluation), remains the research diagram,
captioned as conceptual. Motion is limited to hover states and one fade-in;
`prefers-reduced-motion` disables animation. Focus states use a 2px copper outline.

The homepage hero is an editorial split: text (name, headline, intro, pathways, profiles) left,
the real uploaded portrait in a framed 4:5 crop right (~one third of hero width). On mobile the
order is intro → portrait → calls to action. The portrait is never repeated at size elsewhere.

## SEO & performance

- Per-route metadata (titles, descriptions, canonicals, Open Graph/Twitter), Person /
  ScholarlyArticle / Article / BreadcrumbList / SoftwareApplication JSON-LD.
- `app/sitemap.js` builds from the public document (drafts excluded); `app/robots.js` allows the
  public site and disallows `/admin`, `/api/`; RSS at `/rss.xml`.
- Pages are server-rendered on demand (`force-dynamic`) so admin edits appear immediately;
  successful saves call `revalidatePath("/", "layout")` as a belt-and-braces measure.
- Fonts load from Google Fonts with `display=swap` (kept as a runtime link so builds never depend
  on font availability); uploaded assets are cache-versioned; no heavy client libraries ship to
  public pages (shared JS ≈ 103 kB first load at time of writing).

## Testing strategy

Unit (`node --test`): slugs, migration idempotency/preservation, schema rules including the
open-source publishing rule, Markdown XSS safety, session signing/expiry/revocation, rate limiting,
CSRF guard, and the store round-trip. Smoke (`tests/smoke.mjs`): read-only HTTP assertions over a
running server. E2E (Playwright, desktop + mobile): the mission's flow list, run in CI where a
browser can be downloaded. CI also lints, validates the bundled content file, builds, and runs the
smoke suite against the production build.
