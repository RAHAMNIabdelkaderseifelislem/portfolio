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

**Six public colorways × light/dark, one token layer.** `lib/themes.js` is the registry
(colorway ids, names, per-scheme preview swatches, resolution helpers); `app/globals.css` carries
the full token set per variant under `:root[data-theme="<colorway>"][data-scheme="<scheme>"]` —
page/surface/elevated/deep backgrounds, text/muted/faint, primary and
secondary accents (links and primary buttons derive from them), annotation, borders, danger/
success/status colours, input background/border, focus ring, shadows and chart colours
(`--chart-1..5`). Components never branch on a theme id; they consume tokens only.

Every colorway ships both variants; the table shows each colorway's default variant. A stored
choice is the composite `"<colorway>:<mode>"` (`light`/`dark`/`system`); legacy bare ids still
resolve to their colorway's default variant.

| Colorway | Default variant | Background | Surface | Text | Accent | Accent 2 |
|---|---|---|---|---|---|---|
| Midnight Editorial (default) | dark | `#172438` | `#223249` | `#F3EFE6` | `#C49A62` | `#8FA9B8` |
| Ivory Academic | light | `#F5F1E8` | `#FFFFFF` | `#202A35` | `#8A5F33` | `#4E6675` |
| Graphite Technology | dark | `#171B22` | `#242B35` | `#F0F3F6` | `#75A9D1` | `#8CBDAF` |
| Forest Intelligence | dark | `#172B27` | `#243B35` | `#F0EFE5` | `#C2A477` | `#8EAF9C` |
| Monochrome Studio | dark | `#111315` | `#202428` | `#F4F4F0` | `#D0D3D2` | `#9AA6AD` |
| Classic Zellij (original site style) | light | `#F1F3EF` | `#FFFFFF` | `#131B22` | `#0B6B68` | `#233F8C` |

Starting values were refined only where contrast required it (Ivory's brief accent `#9B7041` is
≈4.2:1 on parchment → `#8A5F33` ≈5.0:1; its secondary `#647D8B` → `#4E6675`, muted `#65717C` →
`#55626E`). Every theme's text, muted, accent, accent-2, annotation and danger colours meet
WCAG AA (≥4.5:1) on background and surface. Typography: Newsreader (display/long-form), Inter
(UI), IBM Plex Mono (metadata), sentence-case annotations (no forced uppercase).

**Theme selection.** The header selector (`ThemeSelector` in `components/Client.jsx`) offers the
six colorways with swatch previews plus a Light / Dark / System mode control (System follows OS
changes live within the chosen colorway). It applies instantly, persists to `localStorage`
(`portfolio-theme`; legacy `theme` dark/light is migrated once), and is a proper menu
(`menuitemradio`, arrow/Home/End/Escape keyboard support, outside-click close). The inline
pre-paint script in `app/layout.jsx` resolves the stored choice before first render, so there is
no flash and no hydration mismatch (`data-theme-choice` records what was applied). First-time
visitors get the site default from `profile.defaultTheme` (admin Appearance settings; Midnight
Editorial until changed) — a visitor's stored choice is never overwritten by the server default.

**Personal mark** (`components/Brand.jsx`): a geometric **AR monogram** — A's copper crossbar and
R's copper leg inside an open square frame. Variants: framed (primary lockup with the RAHMANI
wordmark), plain, mono, tile-dark/tile-light; static assets in `public/brand/` and
`public/favicon.svg`. Fig. 01, the labelled conceptual agent loop, remains the research diagram.
Motion is limited to hover states and one fade-in; `prefers-reduced-motion` disables animation.
Focus states use a 2px `--focus` outline.

The homepage hero is an editorial split: text left, the real uploaded portrait in a framed 4:5
crop right (~one third of hero width); on mobile the order is intro → portrait → calls to
action. The portrait is never repeated at size elsewhere.

### Admin workspace (separate design system)

`app/admin/page.jsx` is a responsive CMS shell: collapsible grouped sidebar (Dashboard / Content /
Configuration / System) that becomes an off-canvas drawer with scrim on small screens, a sticky
topbar with live save state and sign-out, and a wide content column. The **Overview** shows a
computed statistics grid (counts by record with honest sub-counts — published-only papers, drafts,
open-source projects, lecturing institutions), recently modified records (from real `updatedAt`
values), a drafts/attention list, profile-completeness checklist, quick actions and the latest
real backup/revision timestamps. Collection editors (`components/admin/fields.jsx`,
`panels.jsx`) share search + status filtering, add/duplicate/reorder, delete confirmations,
empty states and help text; failed saves return structured `issues` (path + message) from
`PUT /api/content` and render next to the exact field. A sticky save bar shows Save / Discard /
Export / Reset with a persistent unsaved indicator; tabs never discard edits (state is retained,
plus the browser-draft safety net and `beforeunload` warning).

The admin carries its **own token set** scoped to `.ad-shell` (calm slate-dark default, optional
light mode persisted in `localStorage` as `admin-appearance`), so public theme changes never
restyle administration. The **Appearance** panel previews all twelve public variants via
`[data-public-theme]`/`[data-public-scheme]` token scopes and sets `profile.defaultTheme` to a
validated choice (schema + migration; invalid values fall back to Midnight Editorial · Dark). A **Security /
Session** panel shows the real session expiry from `/api/auth/session`.

## SEO & performance

- Per-route metadata (titles, descriptions, canonicals, Open Graph/Twitter), Person /
  ScholarlyArticle / Article / BreadcrumbList / SoftwareApplication JSON-LD.
- `app/sitemap.js` builds from the public document (drafts excluded); `app/robots.js` allows the
  public site and disallows `/admin`, `/api/`; RSS at `/rss.xml`.
- Pages are server-rendered on demand (`force-dynamic`) so admin edits appear immediately;
  successful saves call `revalidatePath("/", "layout")` as a belt-and-braces measure.
- Minimal PWA layer: `public/manifest.webmanifest` + generated zellij-star icons
  (`public/icons/`, incl. maskable + apple-touch) and a conservative `public/sw.js`
  (network-first navigations, cache-first hashed statics only, never `/admin`/`/api`),
  registered in production only via `components/ServiceWorker.jsx`.
- Fonts are self-hosted (Fontsource latin subsets in `public/fonts/`, `@font-face` with
  `display=swap`, hero faces preloaded) — no third-party stylesheet blocks first paint; uploaded
  assets are cache-versioned; no heavy client libraries ship to public pages (shared JS
  ≈ 103 kB first load at time of writing). Security headers: a declarative CSP in
  `next.config.mjs` `headers()` (mirrored in `netlify.toml` for Netlify deploys) —
  `script-src 'self' 'unsafe-inline'` because App Router emits inline bootstrap/flight scripts;
  the dev variant additionally allows `'unsafe-eval'`/ws for `next dev`'s webpack/HMR. A
  nonce-based variant was tried and reverted: on Netlify the edge middleware's nonce does not
  propagate to the rendering function, so inline scripts were blocked and the admin never
  hydrated. `frame-src` permits Netlify's own preview toolbar on deploy previews.

## Course Studio

A personal teaching portfolio at `/course-studio` (separate from the
Lecturing record): studio courses, each with embedded presentation
metadata — **never file binaries**. Records live in `content.studioCourses`
(presentation fields: kind `pdf|slides|pptx|other`, mime type, Drive file
id, size, modified time, sharing state, per-item `visibility`,
`allowPreview`, `allowDownload`).

- **Import/sync** (`lib/drive.js`, `POST /api/drive/sync`, admin-only):
  official Google Drive API v3. Two credential modes — an API key
  (`GOOGLE_DRIVE_API_KEY`, public/shared files) or an OAuth refresh token
  (`GOOGLE_DRIVE_CLIENT_ID/_SECRET/_REFRESH_TOKEN`, the owner's files).
  Sync fetches metadata only (recursing into subfolders, bounded) and
  merges it server-side; admin-curated fields (visibility,
  preview/download flags, custom titles, descriptions) survive re-syncs,
  and **new items default to hidden with preview and download off**
  (fail-closed). Sync failures map Google's error reasons to actionable
  messages (not shared “anyone with the link”, invalid/restricted API
  key, Drive API not enabled, quota). File names drive order and titles:
  `03-Von-Neumann-vs-Harvard-Architecture.pptx` becomes order 3, title
  “Von Neumann vs Harvard Architecture”; numbered files list first in
  numeric order, unnumbered after A–Z. An admin-edited title is marked
  custom and preserved on re-sync (order still follows the file name).
- **Lecturing bridge** (`lib/studioSync.js`): saving a lecturing course
  with a Drive link in `materialsUrl` auto-creates/updates a hidden
  Course Studio draft (`lecturingSlug`-linked, folder pre-filled,
  metadata synced when credentials exist). The public Lecturing page
  then links straight to that studio course page whenever a linked course
  exists — published or still a hidden draft (unpublished drafts render a
  "not published yet" placeholder with no file data; unknown slugs 404).
  The raw Drive URL is never rendered publicly, and Course Studio is not
  linked from the main navigation (visitors arrive via Lecturing).
- **Privacy contract** (`lib/studio.js`): the public serializer
  (`getPublicContent`) drops hidden courses/presentations and never emits
  a Drive file id. Preview URLs (Drive embed) exist only for files shared
  "anyone with the link" in Drive with preview explicitly allowed.
- **Downloads** (`GET /api/studio/download`): every request re-checks the
  full document (course public + presentation public + download allowed);
  all denials are an indistinguishable 404. With OAuth configured the
  binary streams through the endpoint (the Drive file stays private);
  with only an API key, publicly-shared files redirect to Google's
  download URL.
- **Preview players**: PPTX loads in Microsoft's Office viewer and Google
  Slides in the Slides embed player (true slide decks with ←/→ navigation);
  PDFs use the Drive preview. PPTX bytes are fed to the Office viewer
  through `/api/studio/download?purpose=preview` (same-origin streaming,
  Google interstitial handled server-side) because Microsoft's fetcher
  cannot ingest `uc?export=download` URLs directly. `frame-src` allows `drive.google.com`,
  `docs.google.com` and `view.officeapps.live.com` (in both
  `next.config.mjs` and `netlify.toml`). The viewer stage is near-fullscreen
  with a Full screen toggle; an “Open in Drive” fallback link is shown
  whenever the file is shared.
- Course Studio is a presentation viewer, deliberately not an LMS: no
  student accounts, assignments, grading, analytics, or generated content.

## Testing strategy

Unit (`node --test`): slugs, migration idempotency/preservation, schema rules including the
open-source publishing rule, Markdown XSS safety, session signing/expiry/revocation, rate limiting,
CSRF guard, and the store round-trip. Smoke (`tests/smoke.mjs`): read-only HTTP assertions over a
running server. E2E (Playwright, desktop + mobile): the mission's flow list, run in CI where a
browser can be downloaded. CI also lints, validates the bundled content file, builds, and runs the
smoke suite against the production build.
