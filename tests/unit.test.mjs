// Unit tests (node:test — no extra runner). Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { slugify, uniqueSlug, isValidSlug, readingTimeMinutes } from "../lib/slug.js";
import { migrateContent, deepMerge } from "../lib/migrate.js";
import { validateContent, projectPublishingErrors, PUBLICATION_STATUSES } from "../lib/schema.js";
import { renderMarkdown, safeMarkdownUrl } from "../lib/markdown.js";
import { fillTemplate, pickLabel, visibleItems } from "../lib/format.js";
import { validateBookingInput, slotApplies, slotEndTime, slotIsHeld } from "../lib/bookings.js";

const bundled = JSON.parse(readFileSync(new URL("../data/content.json", import.meta.url), "utf8"));

/* ---------- slugs ---------- */

test("slugify normalises titles and strips accents/punctuation", () => {
  assert.equal(slugify("MIND-META: A Monitoring-Based Adaptive Strategy!"), "mind-meta-a-monitoring-based-adaptive-strategy");
  assert.equal(slugify("  Café — déjà vu  "), "cafe-deja-vu");
  assert.equal(slugify(""), "item");
});

test("uniqueSlug de-duplicates and isValidSlug guards URL safety", () => {
  const taken = new Set(["hello-world"]);
  assert.equal(uniqueSlug("hello-world", taken), "hello-world-2");
  assert.equal(uniqueSlug("hello-world", new Set(["hello-world", "hello-world-2"])), "hello-world-3");
  assert.ok(isValidSlug("a-b-1"));
  assert.ok(!isValidSlug("Not A Slug!"));
  assert.ok(!isValidSlug("../etc/passwd"));
});

test("readingTimeMinutes is at least 1 and scales with length", () => {
  assert.equal(readingTimeMinutes(""), 1);
  assert.equal(readingTimeMinutes("word ".repeat(400)), 2);
});

/* ---------- migration ---------- */

function v1Fixture() {
  return {
    profile: { name: "Test Person", researchFocus: "PhD at University Centre of Naama." },
    stats: [{ value: "1", label: "Papers" }],
    papers: [{
      title: "A Paper About Agents", authors: "Test Person, Co Author", venue: "Conf X",
      type: "Conference paper", year: "2026", month: "04", pages: "1-9", doi: "", isbn: "", url: "", tags: ["agents"],
    }],
    courses: [{ year: "2025–2026", semester: "1st semester", title: "Logic", level: "L1", institution: "University Centre of Naama", department: "CS", scope: "TD only", parts: ["TD"], status: "completed", note: "" }],
    experience: [{ org: "Org", role: "Engineer", period: "2024", lines: [["System", "Built things."]], footnote: "" }],
    cv: { headline: "H", experience: [], education: ["Ph.D., University Centre of Naama"], certifications: ["ISO/IEC 42001 Lead Implementer Certificate, PECB"] },
    contact: { links: [], services: [] },
  };
}

test("migration v1 -> v4 adds ids, slugs, timestamps and fixes the institution name", () => {
  const m = migrateContent(v1Fixture(), "2026-01-01T00:00:00.000Z");
  assert.equal(m.schemaVersion, 4);
  assert.equal(m.papers[0].slug, "a-paper-about-agents");
  assert.equal(m.papers[0].id, "a-paper-about-agents");
  assert.equal(m.papers[0].status, "published"); // legacy assertion preserved
  assert.equal(m.papers[0].visibility, "public");
  assert.equal(m.papers[0].createdAt, "2026-01-01T00:00:00.000Z");
  assert.match(m.profile.researchFocus, /University of Naama – Salhi Ahmed/);
  assert.match(m.cv.education[0], /University of Naama – Salhi Ahmed/);
  assert.match(m.courses[0].institution, /Salhi Ahmed/);
});

test("migration derives structured certificates from the legacy CV list without deleting it", () => {
  const m = migrateContent(v1Fixture());
  assert.deepEqual(m.cv.certifications, ["ISO/IEC 42001 Lead Implementer Certificate, PECB"]);
  assert.equal(m.certificates.length, 1);
  assert.equal(m.certificates[0].issuer, "PECB");
  assert.equal(m.certificates[0].category, "governance");
  assert.equal(m.certificates[0].featured, true);
});

test("migration is idempotent and preserves unknown legacy properties", () => {
  const once = migrateContent({ ...v1Fixture(), legacyCustom: { keep: true } });
  const twice = migrateContent(once, "2099-01-01T00:00:00.000Z");
  assert.equal(twice.papers[0].slug, once.papers[0].slug);
  assert.equal(twice.papers[0].createdAt, once.papers[0].createdAt);
  assert.deepEqual(twice.legacyCustom, { keep: true });
});

test("migration v3 preserves admin site content and maps legacy SEO overrides", () => {
  const m = migrateContent({
    ...v1Fixture(),
    seo: { title: "Legacy Home Title", description: "Legacy home description." },
    site: { teachingMenuLabel: "Teach", copy: { home: { custom: "Keep me" } }, labels: { publicationStatuses: { published: "Out" } } },
    testimonials: [{ quote: "Great work.", name: "A. Reader" }],
    serviceTracks: [{ key: "advisory", title: "Advisory", items: ["Review"] }],
    navigationItems: [{ href: "/services", label: "Services", group: "main" }],
   papers: [{ title: "P", authors: "T", takeaway: "Why it matters." }],
  });
  assert.equal(m.seo.homeTitle, "Legacy Home Title");
  assert.equal(m.seo.homeDescription, "Legacy home description.");
  assert.equal(m.site.teachingMenuLabel, "Teach");
  assert.equal(m.site.copy.home.custom, "Keep me");
  assert.equal(m.site.labels.publicationStatuses.published, "Out");
  assert.equal(m.testimonials[0].id, "a-reader-1");
  assert.equal(m.serviceTracks[0].id, "advisory-1");
  assert.equal(m.navigationItems[0].id, "services-1");
  assert.equal(m.papers[0].takeaway, "Why it matters.");
  assert.deepEqual(validateContent(m).filter((e) => /seo|site|testimonial|service|navigation/i.test(e)), []);
});

test("fillTemplate, pickLabel and visibleItems drive admin-managed rendering", () => {
  assert.equal(fillTemplate("{count} papers · {missing}", { count: 12 }), "12 papers · {missing}");
  assert.equal(pickLabel({ published: "Out now" }, "published", { published: "Published" }), "Out now");
  assert.equal(pickLabel({}, "published", { published: "Published" }), "Published");
  assert.equal(visibleItems([{ id: 1 }, { id: 2, visibility: "hidden" }, null]).length, 1);
});

test("migration v4 normalises availability slots and honours saved emptiness", () => {
  const m = migrateContent({
    ...v1Fixture(),
    availabilitySlots: [
      { date: "2027-01-05", time: "10:00", services: ["coaching"] },
      { date: "2027-01-07", time: "14:00", endTime: "15:30", durationMinutes: 45, timezone: "Europe/Paris" },
    ],
  });
  assert.equal(m.availabilitySlots.length, 2);
  assert.ok(m.availabilitySlots[0].id);
  assert.equal(m.availabilitySlots[0].durationMinutes, 60); // default-filled
  assert.deepEqual(m.availabilitySlots[0].services, ["coaching"]);
  assert.equal(m.availabilitySlots[1].endTime, "15:30");
  const without = migrateContent(v1Fixture());
  assert.equal(without.availabilitySlots, undefined); // absent stays absent for the seed merge
  const emptied = migrateContent({ ...v1Fixture(), availabilitySlots: [] });
  assert.deepEqual(emptied.availabilitySlots, []);
  assert.deepEqual(validateContent(m).filter((e) => /slot|availability/i.test(e)), []);
});

test("booking validation: email mode, call slots, service applicability and holds", () => {
  const inquiryTypes = [
    { key: "coaching", label: "Coaching / Mentoring" },
    { key: "advisory", label: "AI Advisory" },
  ];
  const slots = [
    { id: "s1", date: "2027-01-05", time: "10:00", durationMinutes: 60, timezone: "Africa/Algiers", services: [] },
    { id: "s2", date: "2027-01-12", time: "10:00", durationMinutes: 45, timezone: "Africa/Algiers", services: ["coaching"] },
    { id: "s3", date: "2026-12-01", time: "10:00", durationMinutes: 60, timezone: "Africa/Algiers", services: [] },
  ];
  const now = new Date("2026-12-31T00:00:00.000Z");
  const base = { name: "Test Visitor", email: "visitor@example.com", serviceKey: "coaching", message: "I would like to talk through production agents." };

  const emailOk = validateBookingInput({ ...base, mode: "email" }, { inquiryTypes, slots, now });
  assert.equal(emailOk.ok, true);
  assert.equal(emailOk.value.serviceLabel, "Coaching / Mentoring");

  assert.equal(validateBookingInput({ ...base, mode: "email", email: "nope" }, { inquiryTypes, slots, now }).ok, false);
  assert.equal(validateBookingInput({ ...base, mode: "email", serviceKey: "unknown" }, { inquiryTypes, slots, now }).ok, false);
  assert.equal(validateBookingInput({ ...base, mode: "call" }, { inquiryTypes, slots, now }).ok, false);
  assert.equal(validateBookingInput({ ...base, mode: "call", slotId: "s3" }, { inquiryTypes, slots, now }).ok, false); // past

  const callOk = validateBookingInput({ ...base, mode: "call", slotId: "s1" }, { inquiryTypes, slots, now });
  assert.equal(callOk.ok, true);
  assert.equal(callOk.value.slotDate, "2027-01-05");
  assert.equal(callOk.value.slotEndTime, "11:00");

  // Coaching-only slot rejects advisory, accepts coaching.
  assert.equal(slotApplies(slots[1], "advisory"), false);
  assert.equal(slotApplies(slots[1], "coaching"), true);
  assert.equal(validateBookingInput({ ...base, mode: "call", slotId: "s2", serviceKey: "advisory" }, { inquiryTypes, slots, now }).ok, false);

  assert.equal(slotEndTime(slots[1]), "10:45");
  assert.equal(slotEndTime({ time: "16:00", endTime: "17:30", durationMinutes: 60 }), "17:30");

  assert.equal(slotIsHeld([{ slotId: "s1", mode: "call", status: "new" }], "s1"), true);
  assert.equal(slotIsHeld([{ slotId: "s1", mode: "call", status: "rejected" }], "s1"), false);
  assert.equal(slotIsHeld([{ slotId: "s1", mode: "email", status: "new" }], "s1"), false);
});

test("empty certificates array stays empty (deletions are respected, not resurrected)", () => {
  const m = migrateContent({ ...v1Fixture(), certificates: [] });
  assert.deepEqual(m.certificates, []);
});

test("deepMerge merges objects recursively but replaces arrays wholesale", () => {
  const merged = deepMerge({ a: { x: 1, y: 2 }, list: [1, 2] }, { a: { y: 3 }, list: [9] });
  assert.deepEqual(merged, { a: { x: 1, y: 3 }, list: [9] });
});

/* ---------- schema / validation ---------- */

test("bundled data/content.json validates cleanly", () => {
  assert.deepEqual(validateContent(bundled), []);
});

test("publication statuses cover the full lifecycle and bad DOIs are rejected", () => {
  for (const s of ["published", "accepted", "in-press", "preprint", "submitted", "in-progress"]) {
    assert.ok(PUBLICATION_STATUSES.includes(s));
  }
  const bad = migrateContent(v1Fixture());
  bad.papers[0].doi = "not-a-doi";
  assert.ok(validateContent(bad).some((e) => /DOI/.test(e)));
});

test("duplicate slugs are rejected", () => {
  const c = migrateContent(v1Fixture());
  c.papers.push({ ...c.papers[0] });
  assert.ok(validateContent(c).some((e) => /duplicate slug/.test(e)));
});

test("project publishing rule: public open-source needs GitHub + deployment links, exception allowed", () => {
  const base = { slug: "x", name: "X", category: "open-source", visibility: "public", githubUrl: "", deploymentUrl: "", nonDeployedException: "" };
  assert.equal(projectPublishingErrors(base).length, 2);
  assert.deepEqual(projectPublishingErrors({ ...base, githubUrl: "https://github.com/a/b", deploymentUrl: "https://example.com" }), []);
  assert.deepEqual(projectPublishingErrors({ ...base, nonDeployedException: "Library, not deployed." }), []);
  // Production/private projects are not held to the open-source rule.
  assert.deepEqual(projectPublishingErrors({ ...base, category: "production" }), []);
  assert.deepEqual(projectPublishingErrors({ ...base, visibility: "hidden" }), []);
});

test("published articles need title, content and date; drafts may be incomplete", () => {
  const c = migrateContent(v1Fixture());
  c.articles = [{ slug: "draft-1", title: "Some title", content: "Some body", status: "published", publishedAt: "" }];
  const errs = validateContent(c);
  assert.ok(errs.some((e) => /published article needs a publication date/.test(e)));
  c.articles[0].status = "draft";
  assert.ok(!validateContent(c).some((e) => /published article/.test(e)));
});

/* ---------- markdown ---------- */

test("markdown renders headings, lists, quotes, tables and code blocks", () => {
  const html = renderMarkdown("# Title\n\n## Section\n\n- one\n- two\n\n> quoted\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n```js\nconst x = 1 < 2;\n```");
  assert.match(html, /<h2>Title<\/h2>/);
  assert.match(html, /<h3>Section<\/h3>/);
  assert.match(html, /<li>one<\/li>/);
  assert.match(html, /<blockquote>quoted<\/blockquote>/);
  assert.match(html, /<th>A<\/th><td>2<\/td>|<td>2<\/td>/);
  assert.match(html, /1 &lt; 2/);
});

test("markdown escapes raw HTML (no script injection)", () => {
  const html = renderMarkdown("Hello <script>alert(1)</script> and <img src=x onerror=alert(1)>");
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("onerror=alert(1)>") || html.includes("&lt;img"));
  assert.match(html, /&lt;script&gt;/);
});

test("markdown only links safe URLs", () => {
  assert.equal(safeMarkdownUrl("https://example.com"), "https://example.com");
  assert.equal(safeMarkdownUrl("/research"), "/research");
  assert.equal(safeMarkdownUrl("mailto:a@b.c"), "mailto:a@b.c");
  assert.equal(safeMarkdownUrl("javascript:alert(1)"), null);
  assert.equal(safeMarkdownUrl("data:text/html;base64,x"), null);
  const html = renderMarkdown("[ok](https://example.com) [bad](javascript:alert)");
  assert.match(html, /href="https:\/\/example.com"/);
  assert.ok(!html.includes("javascript:"));
});

test("markdown renders inline code, bold, italic and images", () => {
  const html = renderMarkdown("Use `npm test` — **important** and *soft*. ![alt](/img.png)");
  assert.match(html, /<code>npm test<\/code>/);
  assert.match(html, /<strong>important<\/strong>/);
  assert.match(html, /<em>soft<\/em>/);
  assert.match(html, /<img src="\/img.png" alt="alt"/);
});

test("hero editorial refresh upgrades only previous default headline/intro values", () => {
  const legacy = migrateContent({
    ...v1Fixture(),
    profile: {
      headline: "Building intelligent systems. Understanding how they improve.",
      intro: "AI researcher and engineer exploring the foundations of adaptive intelligent agents while building practical AI systems that work beyond the research environment. PhD researcher at the University of Naama – Salhi Ahmed.",
    },
  });
  assert.match(legacy.profile.headline, /Researching how intelligent systems improve/);
  assert.match(legacy.profile.intro, /exploring autonomous and self-improving agents/);

  const custom = migrateContent({
    ...v1Fixture(),
    profile: { headline: "My own headline", intro: "My own intro." },
  });
  assert.equal(custom.profile.headline, "My own headline");
  assert.equal(custom.profile.intro, "My own intro.");
});

/* ---------- public themes ---------- */

test("theme registry: six colorways × light/dark, midnight-editorial is the default", async () => {
  const { PUBLIC_THEMES, PUBLIC_THEME_IDS, PUBLIC_THEME_VARIANTS, DEFAULT_PUBLIC_THEME } = await import("../lib/themes.js");
  assert.equal(PUBLIC_THEMES.length, 6);
  assert.equal(DEFAULT_PUBLIC_THEME, "midnight-editorial");
  assert.deepEqual(PUBLIC_THEME_IDS, [
    "midnight-editorial", "ivory-academic", "graphite-technology", "forest-intelligence", "monochrome-studio", "classic-zellij",
  ]);
  assert.equal(PUBLIC_THEME_VARIANTS.length, 12);
  for (const th of PUBLIC_THEMES) {
    assert.ok(th.name && th.description, `${th.id} needs name+description`);
    for (const scheme of ["dark", "light"]) {
      const v = th.variants[scheme];
      assert.ok(v, `${th.id} needs a ${scheme} variant`);
      for (const k of ["bg", "surface", "text", "accent", "accent2"]) assert.match(v[k], /^#[0-9A-Fa-f]{6}$/);
    }
  }
  for (const v of PUBLIC_THEME_VARIANTS) assert.ok(v.choice === `${v.themeId}:${v.scheme}`);
});

test("resolveThemeChoice: composites, bare ids, system mode, legacy and unknown values", async () => {
  const { resolveThemeChoice, normalizeThemeChoice, isThemeChoice } = await import("../lib/themes.js");
  assert.deepEqual(resolveThemeChoice("forest-intelligence"), { themeId: "forest-intelligence", scheme: "dark" });
  assert.deepEqual(resolveThemeChoice("forest-intelligence:light"), { themeId: "forest-intelligence", scheme: "light" });
  assert.deepEqual(resolveThemeChoice("ivory-academic"), { themeId: "ivory-academic", scheme: "light" });
  assert.deepEqual(resolveThemeChoice("classic-zellij:dark"), { themeId: "classic-zellij", scheme: "dark" });
  // System mode follows the OS within the chosen colorway; bare legacy
  // "system" falls back to the default colorway.
  assert.deepEqual(resolveThemeChoice("system", { prefersLight: true }), { themeId: "midnight-editorial", scheme: "light" });
  assert.deepEqual(resolveThemeChoice("forest-intelligence:system", { prefersLight: false }), { themeId: "forest-intelligence", scheme: "dark" });
  assert.deepEqual(resolveThemeChoice("light"), { themeId: "ivory-academic", scheme: "light" });
  assert.deepEqual(resolveThemeChoice("dark"), { themeId: "midnight-editorial", scheme: "dark" });
  assert.deepEqual(resolveThemeChoice("neon-glow"), { themeId: "midnight-editorial", scheme: "dark" });
  assert.deepEqual(resolveThemeChoice(null, { fallback: "graphite-technology" }), { themeId: "graphite-technology", scheme: "dark" });
  assert.deepEqual(resolveThemeChoice("bogus", { fallback: "also-bogus" }), { themeId: "midnight-editorial", scheme: "dark" });
  assert.equal(normalizeThemeChoice("forest-intelligence"), "forest-intelligence:dark");
  assert.equal(normalizeThemeChoice("system"), "midnight-editorial:system");
  assert.equal(normalizeThemeChoice("classic-zellij:light"), "classic-zellij:light");
  assert.ok(isThemeChoice("classic-zellij:light") && isThemeChoice("ivory-academic") && isThemeChoice("system"));
  assert.ok(!isThemeChoice("classic-zellij:neon") && !isThemeChoice("neon-glow") && !isThemeChoice(null));
});

test("migration defaults profile.defaultTheme and keeps valid admin choices", () => {
  const fresh = migrateContent({ ...v1Fixture(), profile: {} });
  assert.equal(fresh.profile.defaultTheme, "midnight-editorial:dark");
  const chosen = migrateContent({ ...v1Fixture(), profile: { defaultTheme: "forest-intelligence" } });
  assert.equal(chosen.profile.defaultTheme, "forest-intelligence");
  const composite = migrateContent({ ...v1Fixture(), profile: { defaultTheme: "classic-zellij:light" } });
  assert.equal(composite.profile.defaultTheme, "classic-zellij:light");
  const invalid = migrateContent({ ...v1Fixture(), profile: { defaultTheme: "solarized-neon" } });
  assert.equal(invalid.profile.defaultTheme, "midnight-editorial:dark");
});

test("detailed validation reports the exact field path for theme and slug errors", async () => {
  const { validateContentDetailed } = await import("../lib/schema.js");
  assert.deepEqual(validateContentDetailed(bundled), []);
  const bad = structuredClone(bundled);
  bad.profile.defaultTheme = "not-a-theme";
  bad.papers[0].slug = "Bad Slug!";
  const issues = validateContentDetailed(bad);
  assert.ok(issues.some((i) => i.path[0] === "profile" && i.path[1] === "defaultTheme"));
  assert.ok(issues.some((i) => i.path[0] === "papers" && i.path[1] === 0 && i.path[2] === "slug"));
  // Composite choices ("<colorway>:<mode>") are valid defaults too.
  const okTheme = structuredClone(bundled);
  okTheme.profile.defaultTheme = "classic-zellij:light";
  assert.ok(!validateContentDetailed(okTheme).some((i) => i.path[0] === "profile" && i.path[1] === "defaultTheme"));
});

test("drive input parsing extracts file and folder ids", async () => {
  const { parseDriveInput } = await import("../lib/drive.js");
  assert.equal(parseDriveInput("https://drive.google.com/file/d/1AbCdefGhijKlmnop/view?usp=sharing").id, "1AbCdefGhijKlmnop");
  assert.equal(parseDriveInput("https://drive.google.com/drive/folders/1AbCdefGhijKlmnop").folderHint, true);
  assert.equal(parseDriveInput("https://drive.google.com/uc?id=1AbCdefGhijKlmnop").id, "1AbCdefGhijKlmnop");
  assert.equal(parseDriveInput("1AbCdefGhijKlmnop").id, "1AbCdefGhijKlmnop");
  assert.equal(parseDriveInput("not a drive link"), null);
  assert.equal(parseDriveInput(""), null);
});

test("drive kinds and sharing detection", async () => {
  const { kindFromMime, kindFromName, isPubliclyShared } = await import("../lib/drive.js");
  assert.equal(kindFromMime("application/pdf"), "pdf");
  assert.equal(kindFromMime("application/vnd.google-apps.presentation"), "slides");
  assert.equal(kindFromMime("application/vnd.openxmlformats-officedocument.presentationml.presentation"), "pptx");
  assert.equal(kindFromName("lecture-01.PDF"), "pdf");
  assert.equal(kindFromName("deck.pptx"), "pptx");
  assert.equal(isPubliclyShared({ permissions: [{ type: "anyone", role: "reader" }] }), true);
  assert.equal(isPubliclyShared({ permissions: [{ type: "user", role: "reader" }] }), false);
  assert.equal(isPubliclyShared({}), false);
});

test("drive sync defaults are fail-closed and merge preserves admin choices", async () => {
  const { presentationFromDriveFile, mergeSyncedPresentations } = await import("../lib/drive.js");
  const file = { id: "fileId1234567890", name: "Lecture 1", mimeType: "application/vnd.google-apps.presentation", size: "2048", modifiedTime: "2026-01-02T00:00:00.000Z", permissions: [{ type: "anyone", role: "reader" }] };
  const fresh = presentationFromDriveFile(file);
  assert.equal(fresh.visibility, "hidden");
  assert.equal(fresh.allowPreview, false);
  assert.equal(fresh.allowDownload, false);
  assert.equal(fresh.kind, "slides");
  assert.equal(fresh.sharedPublicly, true);
  assert.equal(fresh.sizeBytes, 2048);

  const existing = { ...fresh, title: "My custom title", visibility: "public", allowDownload: true, description: "Admin notes" };
  const renamed = { ...file, name: "Lecture 1 (revised)", size: "4096", permissions: [] };
  const merged = mergeSyncedPresentations([existing], [renamed]);
  assert.equal(merged.added, 0);
  assert.equal(merged.updated, 1);
  assert.equal(merged.presentations.length, 1);
  const p = merged.presentations[0];
  assert.equal(p.title, "My custom title");
  assert.equal(p.driveName, "Lecture 1 (revised)");
  assert.equal(p.visibility, "public");
  assert.equal(p.allowDownload, true);
  assert.equal(p.description, "Admin notes");
  assert.equal(p.sharedPublicly, false);
  assert.equal(p.sizeBytes, 4096);
});

test("course studio public serialization never leaks hidden items or drive ids", async () => {
  const { publicStudioCourse } = await import("../lib/studio.js");
  const course = {
    slug: "ai-fundamentals", title: "AI Fundamentals", visibility: "public", topics: ["ML"],
    presentations: [
      { id: "a1", title: "Public deck", kind: "slides", driveFileId: "publicFileId111", sharedPublicly: true, allowPreview: true, allowDownload: true, visibility: "public" },
      { id: "b2", title: "Draft deck", kind: "pdf", driveFileId: "hiddenFileId222", sharedPublicly: true, allowPreview: true, allowDownload: true, visibility: "hidden" },
      { id: "c3", title: "Private deck", kind: "pdf", driveFileId: "privateFileId333", sharedPublicly: false, allowPreview: true, allowDownload: false, visibility: "public" },
    ],
  };
  const pub = publicStudioCourse(course);
  assert.equal(pub.presentationCount, 2);
  const json = JSON.stringify(pub);
  assert.ok(!json.includes("hiddenFileId222"), "hidden presentation id leaked");
  assert.ok(!json.includes("privateFileId333"), "unshared presentation id leaked");
  assert.ok(!json.includes('"driveFileId"'), "driveFileId key leaked");
  const byId = Object.fromEntries(pub.presentations.map((p) => [p.id, p]));
  // Google Slides decks load in the deck player, not the scrolling preview.
  assert.ok(byId.a1.previewUrl.includes("docs.google.com/presentation/d/publicFileId111/embed"));
  assert.ok(byId.a1.openUrl.includes("drive.google.com/file/d/publicFileId111/view"));
  assert.ok(byId.a1.downloadUrl.startsWith("/api/studio/download?"));
  assert.equal(byId.c3.previewUrl, null);
  assert.equal(byId.c3.downloadUrl, null);
  assert.equal(publicStudioCourse({ ...course, visibility: "hidden" }), null);
});

test("studio download lookup enforces every rule on the full document", async () => {
  const { findStudioPresentation, canDownload } = await import("../lib/studio.js");
  const content = { studioCourses: [{
    slug: "s1", title: "S1", visibility: "public",
    presentations: [
      { id: "ok", title: "OK", driveFileId: "file1234567890", visibility: "public", allowDownload: true },
      { id: "no", title: "No", driveFileId: "file1234567890", visibility: "public", allowDownload: false },
      { id: "hid", title: "Hid", driveFileId: "file1234567890", visibility: "hidden", allowDownload: true },
    ],
  }]};
  assert.equal(findStudioPresentation(content, "s1", "ok").presentation.id, "ok");
  assert.equal(canDownload(findStudioPresentation(content, "s1", "ok").presentation), true);
  assert.equal(canDownload(findStudioPresentation(content, "s1", "no").presentation), false);
  assert.equal(findStudioPresentation(content, "s1", "hid"), null);
  assert.equal(findStudioPresentation(content, "missing", "ok"), null);
  assert.equal(findStudioPresentation({ studioCourses: [{ ...content.studioCourses[0], visibility: "hidden" }] }, "s1", "ok"), null);
});

test("drive error mapping gives actionable messages", async () => {
  const { describeDriveError, getDriveFileMeta } = await import("../lib/drive.js");
  assert.equal(describeDriveError(404, "notFound").status, 404);
  assert.match(describeDriveError(404, "notFound").message, /anyone with the link/);
  assert.match(describeDriveError(403, "apiKeyInvalid").message, /GOOGLE_DRIVE_API_KEY/);
  assert.match(describeDriveError(403, "accessNotConfigured").message, /not enabled/);
  assert.match(describeDriveError(403, "rateLimitExceeded").message, /quota/);

  const fetchImpl = async () => new Response(
    JSON.stringify({ error: { code: 404, status: "notFound", errors: [{ reason: "notFound", message: "File not found: secret-details" }] } }),
    { status: 404, headers: { "Content-Type": "application/json" } },
  );
  await assert.rejects(
    getDriveFileMeta("someFileId123456", { env: { GOOGLE_DRIVE_API_KEY: "k" }, fetchImpl }),
    /anyone with the link/,
  );
});

test("folder sync recurses into subfolders (metadata only)", async () => {
  const { listDriveFolder } = await import("../lib/drive.js");
  const env = { GOOGLE_DRIVE_API_KEY: "test-key" };
  const fetchImpl = async (url) => {
    const body = String(url).includes("root1")
      ? { files: [
          { id: "a", name: "Lecture.pdf", mimeType: "application/pdf" },
          { id: "sub1", name: "Week 2", mimeType: "application/vnd.google-apps.folder" },
        ] }
      : { files: [{ id: "b", name: "Deck", mimeType: "application/vnd.google-apps.presentation" }] };
    return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  const files = await listDriveFolder("root1", { env, fetchImpl });
  assert.deepEqual(files.map((f) => f.id).sort(), ["a", "b"]);
});

test("files inherit sharing from an anyone-with-the-link folder", async () => {
  const { presentationFromDriveFile, mergeSyncedPresentations } = await import("../lib/drive.js");
  const file = { id: "pptxFileId123456", name: "Lecture.pptx", mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation", permissions: [] };
  assert.equal(presentationFromDriveFile(file).sharedPublicly, false);
  assert.equal(presentationFromDriveFile(file, { inheritedSharedPublicly: true }).sharedPublicly, true);
  const merged = mergeSyncedPresentations([], [file], { inheritedSharedPublicly: true });
  assert.equal(merged.presentations[0].sharedPublicly, true);
  assert.equal(merged.presentations[0].visibility, "hidden");
});

test("filename numbering and titles derive order and display title", async () => {
  const { orderFromFileName, titleFromFileName, presentationFromDriveFile, mergeSyncedPresentations } = await import("../lib/drive.js");
  assert.equal(orderFromFileName("03-Von-Neumann-vs-Harvard-Architecture.pptx"), 3);
  assert.equal(titleFromFileName("03-Von-Neumann-vs-Harvard-Architecture.pptx"), "Von Neumann vs Harvard Architecture");
  assert.equal(orderFromFileName("01-Data-Analysis-for-Information-Systems.pptx"), 1);
  assert.equal(titleFromFileName("01-Data-Analysis-for-Information-Systems.pptx"), "Data Analysis for Information Systems");
  assert.equal(orderFromFileName("Lecture 1.pptx"), null);
  assert.equal(titleFromFileName("Lecture 1.pptx"), "Lecture 1");
  assert.equal(titleFromFileName("Week 2 Slides"), "Week 2 Slides");

  const mk = (id, name) => ({ id, name, mimeType: "application/pdf" });
  const merged = mergeSyncedPresentations([], [
    mk("f3", "03-Von-Neumann-vs-Harvard-Architecture.pptx"),
    mk("f1", "01-Intro.pptx"),
    mk("fx", "Appendix.pdf"),
  ]);
  assert.deepEqual(merged.presentations.map((p) => p.order), [1, 3, null]);
  assert.equal(merged.presentations[1].title, "Von Neumann vs Harvard Architecture");
  assert.equal(merged.presentations[1].derivedTitle, "Von Neumann vs Harvard Architecture");

  // Auto title follows a rename; order follows the new name too.
  const renamed = mergeSyncedPresentations(merged.presentations, [mk("f3", "04-Von-Neumann-and-Harvard-Architectures.pptx")]);
  const p3 = renamed.presentations.find((p) => p.driveFileId === "f3");
  assert.equal(p3.title, "Von Neumann and Harvard Architectures");
  assert.equal(p3.order, 4);

  // A hand-edited title survives re-sync.
  const custom = merged.presentations.map((p) => (p.driveFileId === "f1" ? { ...p, title: "My intro title" } : p));
  const again = mergeSyncedPresentations(custom, [mk("f1", "01-Intro-Renamed.pptx")]);
  assert.equal(again.presentations.find((p) => p.driveFileId === "f1").title, "My intro title");
});

test("lecturing drive links plan hidden studio drafts", async () => {
  const { planLecturingStudioDrafts } = await import("../lib/studioPlan.js");
  const content = {
    courses: [
      { slug: "data-analysis", title: "Data Analysis", year: "2025-2026", semester: "1st semester", level: "M1", institution: "University of Naama", topics: ["PCA"], materialsUrl: "https://drive.google.com/drive/folders/1Q-IVetBEeIF9WdswoMn9MlPxPpYaFAAy?usp=sharing" },
      { slug: "no-link", title: "No Link", materialsUrl: "" },
    ],
    studioCourses: [],
  };
  const plan = planLecturingStudioDrafts(content);
  assert.equal(plan.changed, true);
  assert.equal(plan.studioCourses.length, 1);
  const sc = plan.studioCourses[0];
  assert.equal(sc.visibility, "hidden");
  assert.equal(sc.lecturingSlug, "data-analysis");
  assert.equal(sc.driveFolderId, "1Q-IVetBEeIF9WdswoMn9MlPxPpYaFAAy");
  assert.equal(sc.academicYear, "2025-2026");
  assert.deepEqual(plan.syncQueue, [sc.slug]);

  const again = planLecturingStudioDrafts({ ...content, studioCourses: plan.studioCourses });
  assert.equal(again.changed, false);
  assert.equal(again.studioCourses.length, 1);

  const relinked = planLecturingStudioDrafts({
    courses: [{ ...content.courses[0], materialsUrl: "https://drive.google.com/drive/folders/NEWfolderId123456" }],
    studioCourses: plan.studioCourses,
  });
  assert.equal(relinked.changed, true);
  assert.equal(relinked.studioCourses[0].driveFolderId, "NEWfolderId123456");
  assert.deepEqual(relinked.syncQueue, [sc.slug]);
});

test("pptx previews use the office deck viewer, pdfs keep drive preview", async () => {
  const { publicStudioCourse, officeEmbedUrl } = await import("../lib/studio.js");
  const course = {
    slug: "c", title: "C", visibility: "public",
    presentations: [
      { id: "p1", title: "Deck", kind: "pptx", driveFileId: "pptxFileId123", sharedPublicly: true, allowPreview: true, allowDownload: false, visibility: "public" },
      { id: "p2", title: "Doc", kind: "pdf", driveFileId: "pdfFileId1234", sharedPublicly: true, allowPreview: true, allowDownload: false, visibility: "public" },
    ],
  };
  const pub = publicStudioCourse(course);
  const byId = Object.fromEntries(pub.presentations.map((p) => [p.id, p]));
  // PPTX: no direct preview URL — the viewer feeds the Office embed from
    // our same-origin preview endpoint (Microsoft cannot ingest uc URLs).
  assert.equal(byId.p1.previewUrl, null);
  assert.ok(byId.p1.previewProxyPath.startsWith("/api/studio/download?"));
  assert.ok(byId.p1.previewProxyPath.includes("course=c"));
  assert.ok(byId.p1.previewProxyPath.includes("item=p1"));
  assert.ok(byId.p1.previewProxyPath.includes("purpose=preview"));
  const office = officeEmbedUrl(`https://example.com${byId.p1.previewProxyPath}`);
  assert.ok(office.startsWith("https://view.officeapps.live.com/op/embed.aspx?src="));
  assert.ok(decodeURIComponent(office).includes("/api/studio/download?course=c&item=p1&purpose=preview"));
  assert.ok(byId.p2.previewUrl.includes("drive.google.com/file/d/pdfFileId1234/preview"));
  // Preview does not require download permission.
  assert.equal(byId.p1.downloadUrl, null);
  assert.ok(byId.p1.openUrl.includes("drive.google.com/file/d/pptxFileId123/view"));
});

test("public drive byte fetch handles the virus-scan interstitial", async () => {
  const { fetchPublicDriveBytes } = await import("../lib/drive.js");
  const PPTX_CT = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
  const direct = async () => new Response("PK-direct-bytes", { status: 200, headers: { "Content-Type": PPTX_CT } });
  const r1 = await fetchPublicDriveBytes("file1234567890", { fetchImpl: direct });
  assert.equal(r1.ok, true);
  assert.equal(await r1.text(), "PK-direct-bytes");

  let calls = 0;
  const interstitial = async (url) => {
    calls += 1;
    if (calls === 1) {
      return new Response(
        '<form action="/uc?export=download"><input type="hidden" name="confirm" value="tokABC123"></form>',
        { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } },
      );
    }
    assert.ok(String(url).includes("confirm=tokABC123"));
    return new Response("PK-after-confirm", { status: 200, headers: { "Content-Type": PPTX_CT } });
  };
  const r2 = await fetchPublicDriveBytes("file1234567890", { fetchImpl: interstitial });
  assert.equal(r2.ok, true);
  assert.equal(await r2.text(), "PK-after-confirm");
  assert.equal(calls, 2);
});

test("studio course links include hidden drafts, slug pairing only", async () => {
  const { studioCourseLinks } = await import("../lib/studio.js");
  const links = studioCourseLinks({
    studioCourses: [
      { slug: "draft-course", lecturingSlug: "lec-1", visibility: "hidden", title: "Secret Draft Title", presentations: [{ driveFileId: "xyz" }] },
      { slug: "pub-course", lecturingSlug: "lec-2", visibility: "public" },
      { slug: "standalone", visibility: "public" },
      { lecturingSlug: "lec-3", visibility: "public" },
    ],
  });
  assert.deepEqual(links, [
    { lecturingSlug: "lec-1", slug: "draft-course" },
    { lecturingSlug: "lec-2", slug: "pub-course" },
  ]);
});
