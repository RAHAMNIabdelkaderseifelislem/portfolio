// Content migration: schema v1 (the original single-JSON site) -> v2 -> v3 -> v4.
// v3 moves every static-page string, navigation item, service track,
// testimonial, inquiry type and taxonomy label into the admin-managed
// document (`site`, `seo`, and the collections below). Migration only
// normalises structure — the human-readable defaults live in the bundled
// seed document and are deep-merged underneath saved content on read
// (lib/content.js), so existing live documents gain the new fields in the
// admin without a destructive rewrite.
//
// Guarantees:
// - No legacy property is deleted. Unknown keys are copied through untouched.
// - Every record gains a stable `id`, slug-based identifiers where the record
//   is addressable by URL, timestamps, and a `visibility` field.
// - Papers keep their historically published status unless a record already
//   carries an explicit status; new statuses (accepted, preprint, …) are
//   supported by the schema and editable in the admin.
// - The obsolete institution name is rewritten to the current one.

import { slugify, uniqueSlug, readingTimeMinutes } from "./slug.js";
import { SCHEMA_VERSION } from "./schema.js";
import { isThemeChoice, DEFAULT_THEME_CHOICE } from "./themes.js";

const OBSOLETE_INSTITUTION = "University Centre of Naama";
const CURRENT_INSTITUTION = "University of Naama – Salhi Ahmed";

function clone(v) {
  return v === undefined ? undefined : JSON.parse(JSON.stringify(v));
}

function fixInstitutionNames(value) {
  if (typeof value === "string") return value.split(OBSOLETE_INSTITUTION).join(CURRENT_INSTITUTION);
  if (Array.isArray(value)) return value.map(fixInstitutionNames);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fixInstitutionNames(v)]));
  }
  return value;
}

function withSlugs(items, baseOf, now) {
  const taken = new Set();
  return items.map((item) => {
    const base = item.slug || slugify(baseOf(item) || "item");
    const slug = uniqueSlug(base, taken);
    taken.add(slug);
    return {
      ...item,
      id: item.id || slug,
      slug,
      visibility: item.visibility === "hidden" ? "hidden" : "public",
      createdAt: item.createdAt || now,
      updatedAt: item.updatedAt || item.createdAt || now,
    };
  });
}

function withIds(items, baseOf) {
  const taken = new Set();
  return items.map((item, i) => {
    const fallback = `${slugify(baseOf(item) || "item")}-${i + 1}`;
    const id = uniqueSlug(item.id || fallback, taken);
    taken.add(id);
    return { ...item, id, visibility: item.visibility === "hidden" ? "hidden" : "public" };
  });
}

/**
 * Migrate any supported content shape to SCHEMA_VERSION.
 * Pure and idempotent: migrating an already-v2 document is a no-op apart
 * from default-filling for newly added records.
 */
export function migrateContent(input, now = new Date().toISOString()) {
  const source = input && typeof input === "object" && !Array.isArray(input) ? clone(input) : {};
  const c = fixInstitutionNames(source);

  c.schemaVersion = SCHEMA_VERSION;
  c.profile = c.profile && typeof c.profile === "object" ? c.profile : {};

  // Editorial refresh (design iteration 2): documents still carrying one of
  // the previous default hero strings are upgraded; any customised value is
  // left exactly as the administrator set it.
  const LEGACY_HEADLINES = new Set([
    "Building intelligent systems. Understanding how they improve.",
    "I work at the intersection of artificial intelligence research, production software engineering, and higher education.",
  ]);
  const LEGACY_INTROS = new Set([
    "AI researcher and engineer exploring the foundations of adaptive intelligent agents while building practical AI systems that work beyond the research environment. PhD researcher at the University of Naama – Salhi Ahmed.",
    "As a PhD researcher in Artificial Intelligence at the University of Naama — Salhi Ahmed, my research focuses on methods for building autonomous intelligent agents capable of improving their behavior through experience.",
  ]);
  if (LEGACY_HEADLINES.has(c.profile.headline)) {
    c.profile.headline = "Researching how intelligent systems improve. Building the systems that make it possible.";
  }
  if (LEGACY_INTROS.has(c.profile.intro)) {
    c.profile.intro = "AI researcher and engineer exploring autonomous and self-improving agents while developing practical AI systems for real-world applications.";
  }

  // Default public theme (Appearance settings): any valid choice (bare
  // colorway id, "<colorway>:<mode>", "system", legacy values) is kept as
  // recorded; anything else falls back to Midnight Editorial · Dark.
  if (!isThemeChoice(c.profile.defaultTheme)) c.profile.defaultTheme = DEFAULT_THEME_CHOICE;
  c.contact = c.contact && typeof c.contact === "object" ? c.contact : {};
  if (typeof c.contact.bookingUrl !== "string") c.contact.bookingUrl = "";
  if (typeof c.contact.bookingLabel !== "string") c.contact.bookingLabel = "";
  c.cv = c.cv && typeof c.cv === "object" ? c.cv : {};

  // v3 site settings: structure only. Absent nested keys are filled from the
  // bundled seed by the deep-merge on read; explicitly saved values win.
  c.seo = c.seo && typeof c.seo === "object" && !Array.isArray(c.seo) ? c.seo : {};
  if (!String(c.seo.homeTitle || "").trim() && String(c.seo.title || "").trim()) c.seo.homeTitle = c.seo.title;
  if (!String(c.seo.homeDescription || "").trim() && String(c.seo.description || "").trim()) c.seo.homeDescription = c.seo.description;
  c.site = c.site && typeof c.site === "object" && !Array.isArray(c.site) ? c.site : {};
  c.site.copy = c.site.copy && typeof c.site.copy === "object" && !Array.isArray(c.site.copy) ? c.site.copy : {};
  c.site.labels = c.site.labels && typeof c.site.labels === "object" && !Array.isArray(c.site.labels) ? c.site.labels : {};
  if (!Array.isArray(c.site.engineeringCategoryOrder)) c.site.engineeringCategoryOrder = ["production", "prototype", "open-source", "research-implementation", "independent", "private"];
  if (!Array.isArray(c.site.blogCategoryOrder)) c.site.blogCategoryOrder = ["engineering-stories", "research-notes", "technical-case-studies", "lessons-advice", "tutorials"];
  // New collections are normalised only when present in the source document:
  // when absent, they stay absent here so the seed defaults merged on read
  // can supply them; when present (even as []), the saved value is honoured.
  if (Array.isArray(c.navigationItems)) c.navigationItems = withIds(c.navigationItems, (x) => x.label || x.href);
  if (Array.isArray(c.pathwayCards)) c.pathwayCards = withIds(c.pathwayCards, (x) => x.title);
  if (Array.isArray(c.serviceTracks)) c.serviceTracks = withIds(c.serviceTracks, (x) => x.title || x.key);
  if (Array.isArray(c.testimonials)) c.testimonials = withIds(c.testimonials, (x) => x.name || x.quote);
  if (Array.isArray(c.inquiryTypes)) c.inquiryTypes = withIds(c.inquiryTypes, (x) => x.label || x.key);
  if (Array.isArray(c.engagementSteps)) c.engagementSteps = withIds(c.engagementSteps, (x) => x.title);
  if (Array.isArray(c.researchQuestions)) c.researchQuestions = withIds(c.researchQuestions, (x) => x.question);
  if (Array.isArray(c.engineeringSteps)) c.engineeringSteps = withIds(c.engineeringSteps, (x) => x.title);
  if (Array.isArray(c.speakingTopics)) c.speakingTopics = withIds(c.speakingTopics, (x) => x.title);
  // v4: open call slots (admin-managed availability for the booking flow).
  // Present-only normalisation, like the other v3 collections: an absent key
  // inherits the seed slots on deep-merge; a saved [] stays empty.
  if (Array.isArray(c.availabilitySlots)) {
    c.availabilitySlots = withIds(c.availabilitySlots, (x) => `${x.date || ""}-${x.time || ""}`).map((x) => ({
      ...x,
      date: String(x.date || ""),
      time: String(x.time || ""),
      endTime: String(x.endTime || ""),
      durationMinutes: Number.isFinite(Number(x.durationMinutes)) && Number(x.durationMinutes) > 0 ? Number(x.durationMinutes) : 60,
      timezone: String(x.timezone || ""),
      services: Array.isArray(x.services) ? x.services.filter((v) => typeof v === "string" && v.trim()) : [],
      note: String(x.note || ""),
    }));
  }

  // Publications (historically `papers`).
  const papers = Array.isArray(c.papers) ? c.papers : [];
  c.papers = withSlugs(papers, (p) => p.title, now).map((p, i) => ({
    ...p,
    status: p.status || "published",
    abstract: p.abstract || "",
    takeaway: typeof p.takeaway === "string" ? p.takeaway : "",
    publisher: p.publisher || "",
    pdfUrl: p.pdfUrl || "",
    relatedResearchProject: p.relatedResearchProject || "",
    featured: typeof p.featured === "boolean" ? p.featured : i < 2,
    tags: Array.isArray(p.tags) ? p.tags : [],
  }));

  // Engineering projects (new in v2).
  c.projects = withSlugs(Array.isArray(c.projects) ? c.projects : [], (p) => p.name, now).map((p) => ({
    ...p,
    description: p.description || "",
    status: p.status || "active",
    category: p.category || "independent",
    technologies: Array.isArray(p.technologies) ? p.technologies : [],
    tags: Array.isArray(p.tags) ? p.tags : [],
    featured: Boolean(p.featured),
    nonDeployedException: p.nonDeployedException || "",
  }));

  // Blog articles (new in v2).
  c.articles = withSlugs(Array.isArray(c.articles) ? c.articles : [], (a) => a.title, now).map((a) => ({
    ...a,
    excerpt: a.excerpt || "",
    content: a.content || "",
    category: a.category || "research-notes",
    status: a.status === "published" ? "published" : "draft",
    visibility: a.status === "published" && a.visibility !== "hidden" ? "public" : a.visibility === "hidden" ? "hidden" : a.visibility || "public",
    tags: Array.isArray(a.tags) ? a.tags : [],
    relatedProjects: Array.isArray(a.relatedProjects) ? a.relatedProjects : [],
    relatedPublications: Array.isArray(a.relatedPublications) ? a.relatedPublications : [],
    readingTime: a.readingTime && a.readingTime > 0 ? a.readingTime : readingTimeMinutes(a.content || ""),
    featured: Boolean(a.featured),
  }));

  // Research projects (new in v2).
  c.researchProjects = withSlugs(Array.isArray(c.researchProjects) ? c.researchProjects : [], (r) => r.title, now).map((r) => ({
    ...r,
    summary: r.summary || "",
    status: r.status || "active",
    themes: Array.isArray(r.themes) ? r.themes : [],
    relatedPublications: Array.isArray(r.relatedPublications) ? r.relatedPublications : [],
    featured: Boolean(r.featured),
  }));

  // Lecturing (historically `courses`).
  c.courses = withIds(Array.isArray(c.courses) ? c.courses : [], (x) => `${x.title}-${x.year}`).map((x) => ({
    ...x,
    slug: x.slug || slugify(`${x.title || "course"}-${x.year || ""}`),
    topics: Array.isArray(x.topics) ? x.topics : [],
    status: x.status || "completed",
  }));

  // Experience.
  c.experience = withIds(Array.isArray(c.experience) ? c.experience : [], (e) => e.org).map((e) => ({
    ...e,
    lines: Array.isArray(e.lines) ? e.lines : [],
    technologies: Array.isArray(e.technologies) ? e.technologies : [],
    relatedProjects: Array.isArray(e.relatedProjects) ? e.relatedProjects : [],
  }));

  // Course Studio: courses with embedded presentation metadata (Drive
  // files are referenced by id + metadata only; binaries never enter the
  // document). Presentation visibility stays fail-closed: anything not
  // explicitly "public" migrates as hidden.
  c.studioCourses = withSlugs(Array.isArray(c.studioCourses) ? c.studioCourses : [], (x) => x.title || "course").map((course) => ({
    ...course,
    topics: Array.isArray(course.topics) ? course.topics : [],
    lecturingSlug: typeof course.lecturingSlug === "string" ? course.lecturingSlug : "",
    featured: Boolean(course.featured),
    presentations: withIds(Array.isArray(course.presentations) ? course.presentations : [], (p) => p.title || "presentation").map((p) => ({
      ...p,
      visibility: p.visibility === "public" ? "public" : "hidden",
      allowPreview: Boolean(p.allowPreview),
      allowDownload: Boolean(p.allowDownload),
      sharedPublicly: Boolean(p.sharedPublicly),
      kind: ["pdf", "slides", "pptx", "other"].includes(p.kind) ? p.kind : "other",
      order: p.order == null || !Number.isFinite(Number(p.order)) ? null : Number(p.order),
      derivedTitle: typeof p.derivedTitle === "string" && p.derivedTitle ? p.derivedTitle : (p.title || ""),
      source: p.source === "drive-sync" ? "drive-sync" : "manual",
    })),
  }));

  c.stats = withIds(Array.isArray(c.stats) ? c.stats : [], (s) => s.label);
  c.evolution = withIds(Array.isArray(c.evolution) ? c.evolution : [], (e) => e.date);
  c.capabilities = Array.isArray(c.capabilities) ? c.capabilities : [];
  if (!Array.isArray(c.skills)) c.skills = c.capabilities;
  c.researchMap = Array.isArray(c.researchMap) ? c.researchMap : [];

  // Certificates: structured records derived once from the legacy CV string
  // list when no structured list exists yet. The legacy list itself is kept.
  if (!Array.isArray(c.certificates)) {
    const legacy = Array.isArray(c.cv?.certifications) ? c.cv.certifications : [];
    const seen = new Set();
    c.certificates = legacy
      .filter((t) => typeof t === "string" && t.trim())
      .map((title) => {
        const slug = uniqueSlug(slugify(title), seen);
        seen.add(slug);
        const isIso = /42001/i.test(title);
        return {
          id: slug,
          slug,
          title: title.trim(),
          issuer: isIso ? "PECB" : /huawei/i.test(title) ? "Huawei" : "",
          issueDate: (title.match(/\b(20\d{2})\b/) || [])[1] || "",
          expirationDate: "",
          credentialId: "",
          verificationUrl: "",
          image: "",
          pdf: "",
          description: "",
          category: isIso ? "governance" : "other",
          featured: isIso,
          visibility: "public",
        };
      });
  } else {
    c.certificates = withSlugs(c.certificates, (x) => x.title, now).map((x) => ({
      ...x,
      // "Lecturing" wording: legacy category value normalised on read.
      category: x.category === "teaching" ? "lecturing" : x.category,
    }));
  }

  return c;
}

/** Deep-merge saved content over the bundled defaults (objects merge, arrays/scalars from `over` win). */
export function deepMerge(base, over) {
  if (Array.isArray(over) || over === null || typeof over !== "object") return over === undefined ? clone(base) : clone(over);
  if (!base || typeof base !== "object" || Array.isArray(base)) return clone(over);
  const out = clone(base);
  for (const [k, v] of Object.entries(over)) {
    out[k] = v && typeof v === "object" && !Array.isArray(v) && out[k] && typeof out[k] === "object" && !Array.isArray(out[k])
      ? deepMerge(out[k], v)
      : clone(v);
  }
  return out;
}
