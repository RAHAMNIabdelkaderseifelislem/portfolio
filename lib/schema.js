// Versioned content schemas (Zod).
//
// Design rules:
// - `z.looseObject` keeps unknown legacy properties instead of dropping them.
// - Fields that existed before this redesign stay valid; new fields are optional
//   at the schema level and filled with safe defaults by `migrateContent`.
// - Cross-record rules (unique slugs, publishing requirements) live in
//   `validateContent`, which returns a flat list of human-readable errors.

import { z } from "zod";
import { isValidSlug } from "./slug.js";
import { isThemeChoice, DEFAULT_THEME_CHOICE } from "./themes.js";

export const SCHEMA_VERSION = 4;

export const PUBLICATION_STATUSES = ["published", "accepted", "in-press", "preprint", "submitted", "in-progress"];
export const VISIBILITIES = ["public", "hidden"];
export const PROJECT_CATEGORIES = ["open-source", "production", "prototype", "independent", "research-implementation", "private"];
export const PROJECT_STATUSES = ["in-production", "active", "in-development", "archived", "documented", "private"];
export const ARTICLE_CATEGORIES = ["engineering-stories", "research-notes", "technical-case-studies", "lessons-advice", "tutorials"];
export const ARTICLE_STATUSES = ["draft", "published"];
export const CERTIFICATE_CATEGORIES = ["governance", "engineering", "research", "lecturing", "other"];
export const LECTURING_STATUSES = ["completed", "assigned", "pending"];
export const RESEARCH_PROJECT_STATUSES = ["active", "completed", "described-in-publication", "planned"];
export const NAV_GROUPS = ["main", "teaching", "footer", "services"];
export const PATHWAY_THEMES = ["default", "accent"];

export const ARTICLE_CATEGORY_LABELS = {
  "engineering-stories": "Engineering Stories",
  "research-notes": "Research Notes",
  "technical-case-studies": "Technical Case Studies",
  "lessons-advice": "Lessons & Advice",
  tutorials: "Tutorials",
};

const optStr = z.string().optional().default("");
const strList = z.array(z.string()).optional().default([]);
const slugField = z.string().optional().default("");
const urlOrEmpty = z
  .string()
  .optional()
  .default("")
  .refine((v) => v === "" || /^(https?:\/\/|mailto:|\/)/i.test(v), { message: "must be an https URL, a mailto link or a root-relative path" });

export const publicationSchema = z.looseObject({
  id: optStr,
  slug: slugField,
  title: z.string().trim().min(1, "publication title is required"),
  abstract: optStr,
  takeaway: optStr,
  authors: z.union([z.string(), z.array(z.string())]).optional().default(""),
  venue: optStr,
  publisher: optStr,
  type: optStr,
  year: z.union([z.string(), z.number()]).optional().default(""),
  month: optStr,
  pages: optStr,
  isbn: optStr,
  doi: z.string().optional().default("").refine(
    (v) => v === "" || /^10\.\d{4,9}\/\S+$/i.test(v.trim()),
    { message: "DOI must look like 10.xxxx/… (without the https://doi.org/ prefix)" }
  ),
  url: urlOrEmpty,
  pdfUrl: urlOrEmpty,
  status: z.enum(PUBLICATION_STATUSES).optional().default("published"),
  tags: strList,
  relatedResearchProject: optStr,
  featured: z.boolean().optional().default(false),
  visibility: z.enum(VISIBILITIES).optional().default("public"),
  createdAt: optStr,
  updatedAt: optStr,
});

export const projectSchema = z.looseObject({
  id: optStr,
  slug: slugField,
  name: z.string().trim().min(1, "project name is required"),
  description: optStr,
  problem: optStr,
  motivation: optStr,
  role: optStr,
  contributions: z.union([z.string(), z.array(z.string())]).optional().default(""),
  architecture: optStr,
  technologies: strList,
  results: optStr,
  screenshots: strList,
  diagrams: strList,
  githubUrl: urlOrEmpty,
  deploymentUrl: urlOrEmpty,
  docsUrl: urlOrEmpty,
  status: z.enum(PROJECT_STATUSES).optional().default("active"),
  category: z.enum(PROJECT_CATEGORIES).optional().default("independent"),
  tags: strList,
  featured: z.boolean().optional().default(false),
  visibility: z.enum(VISIBILITIES).optional().default("public"),
  nonDeployedException: optStr,
  createdAt: optStr,
  updatedAt: optStr,
});

export const articleSchema = z.looseObject({
  id: optStr,
  slug: slugField,
  title: z.string().trim().min(1, "article title is required"),
  excerpt: optStr,
  content: optStr,
  coverImage: urlOrEmpty,
  category: z.enum(ARTICLE_CATEGORIES).optional().default("research-notes"),
  tags: strList,
  author: optStr,
  publishedAt: optStr,
  updatedAt: optStr,
  status: z.enum(ARTICLE_STATUSES).optional().default("draft"),
  featured: z.boolean().optional().default(false),
  visibility: z.enum(VISIBILITIES).optional().default("public"),
  seoTitle: optStr,
  seoDescription: optStr,
  references: z.union([z.string(), z.array(z.string())]).optional().default(""),
  relatedProjects: strList,
  relatedPublications: strList,
  readingTime: z.coerce.number().int().min(0).optional().default(0),
  createdAt: optStr,
});

export const certificateSchema = z.looseObject({
  id: optStr,
  slug: slugField,
  title: z.string().trim().min(1, "certificate title is required"),
  issuer: optStr,
  issueDate: optStr,
  expirationDate: optStr,
  credentialId: optStr,
  verificationUrl: urlOrEmpty,
  image: urlOrEmpty,
  pdf: urlOrEmpty,
  description: optStr,
  category: z.enum(CERTIFICATE_CATEGORIES).optional().default("other"),
  featured: z.boolean().optional().default(false),
  visibility: z.enum(VISIBILITIES).optional().default("public"),
});

export const experienceSchema = z.looseObject({
  id: optStr,
  org: z.string().trim().min(1, "experience organization is required"),
  role: optStr,
  period: optStr,
  employmentType: optStr,
  description: optStr,
  lines: z.array(z.array(z.string())).optional().default([]),
  footnote: optStr,
  technologies: strList,
  relatedProjects: strList,
  organizationUrl: urlOrEmpty,
  visibility: z.enum(VISIBILITIES).optional().default("public"),
});

export const lecturingSchema = z.looseObject({
  id: optStr,
  slug: slugField,
  year: optStr,
  semester: optStr,
  title: z.string().trim().min(1, "course title is required"),
  level: optStr,
  institution: optStr,
  department: optStr,
  scope: optStr,
  parts: strList,
  status: z.enum(LECTURING_STATUSES).optional().default("completed"),
  note: optStr,
  topics: strList,
  materialsUrl: urlOrEmpty,
  visibility: z.enum(VISIBILITIES).optional().default("public"),
});

export const researchProjectSchema = z.looseObject({
  id: optStr,
  slug: slugField,
  title: z.string().trim().min(1, "research project title is required"),
  summary: optStr,
  description: optStr,
  status: z.enum(RESEARCH_PROJECT_STATUSES).optional().default("active"),
  themes: strList,
  relatedPublications: strList,
  featured: z.boolean().optional().default(false),
  visibility: z.enum(VISIBILITIES).optional().default("public"),
});

export const statSchema = z.looseObject({
  id: optStr,
  value: z.union([z.string(), z.number()]).optional().default(""),
  label: z.string().trim().min(1, "stat label is required"),
  visibility: z.enum(VISIBILITIES).optional().default("public"),
});

export const timelineEntrySchema = z.looseObject({
  id: optStr,
  date: optStr,
  text: z.string().optional().default(""),
  visibility: z.enum(VISIBILITIES).optional().default("public"),
});

export const profileSchema = z.looseObject({
  name: optStr,
  shortName: optStr,
  kicker: optStr,
  headline: optStr,
  intro: optStr,
  researchFocus: optStr,
  researchAreas: optStr,
  aboutParagraphs: strList,
  researchRoot: optStr,
  jobTitle: optStr,
  positionSummary: optStr,
  alsoSummary: optStr,
  expertise: strList,
  affiliations: z.array(z.array(z.string())).optional().default([]),
  // Site-wide default visitor theme (Appearance settings). A visitor's own
  // stored choice always wins; this only themes first-time visits.
  defaultTheme: z.string().refine((v) => isThemeChoice(v), "unknown theme choice").optional().default(DEFAULT_THEME_CHOICE),
});

export const PRESENTATION_KINDS = ["pdf", "slides", "pptx", "other"];

export const presentationSchema = z.looseObject({
  id: optStr,
  title: z.string().trim().min(1, "presentation title is required"),
  driveName: optStr,
  description: optStr,
  kind: z.enum(PRESENTATION_KINDS).optional().default("other"),
  mimeType: optStr,
  driveFileId: optStr,
  sizeBytes: z.coerce.number().nullable().optional().default(null),
  modifiedTime: optStr,
  order: z.coerce.number().int().nullable().optional().default(null),
  derivedTitle: optStr,
  sharedPublicly: z.boolean().optional().default(false),
  allowPreview: z.boolean().optional().default(false),
  allowDownload: z.boolean().optional().default(false),
  // Fail-closed: synced/imported presentations start hidden until the admin
  // publishes each one explicitly.
  visibility: z.enum(VISIBILITIES).optional().default("hidden"),
  source: z.enum(["drive-sync", "manual"]).optional().default("manual"),
});

export const studioCourseSchema = z.looseObject({
  id: optStr,
  slug: slugField,
  title: z.string().trim().min(1, "studio course title is required"),
  subtitle: optStr,
  description: optStr,
  academicYear: optStr,
  semester: optStr,
  level: optStr,
  institution: optStr,
  topics: strList,
  driveFolderId: optStr,
  lecturingSlug: optStr,
  presentations: z.array(presentationSchema).optional().default([]),
  featured: z.boolean().optional().default(false),
  visibility: z.enum(VISIBILITIES).optional().default("public"),
});

export const navigationItemSchema = z.looseObject({
  id: optStr,
  href: z.string().trim().min(1, "navigation href is required").refine((v) => /^(https?:\/\/|mailto:|\/)/i.test(v), { message: "must be an https URL, a mailto link or a root-relative path" }),
  label: z.string().trim().min(1, "navigation label is required"),
  group: z.enum(NAV_GROUPS).optional().default("main"),
  visibility: z.enum(VISIBILITIES).optional().default("public"),
});

export const serviceTrackSchema = z.looseObject({
  id: optStr,
  key: z.string().trim().min(1, "service track key is required").refine((v) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v), { message: "service track key must be a lowercase slug (used as ?topic=… on the contact form)" }),
  title: z.string().trim().min(1, "service track title is required"),
  audience: optStr,
  items: strList,
  ctaLabel: optStr,
  ctaUrl: urlOrEmpty,
  visibility: z.enum(VISIBILITIES).optional().default("public"),
});

export const availabilitySlotSchema = z.looseObject({
  id: optStr,
  date: z.string().trim().refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v), { message: "slot date must be YYYY-MM-DD" }),
  time: z.string().trim().refine((v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v), { message: "slot start time must be HH:MM" }),
  endTime: z.string().trim().refine((v) => !v || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), { message: "slot end time must be HH:MM" }).optional().default(""),
  durationMinutes: z.coerce.number().int().min(5).max(480).optional().default(60),
  timezone: optStr,
  services: strList,
  note: optStr,
  visibility: z.enum(VISIBILITIES).optional().default("public"),
});

export const testimonialEntrySchema = z.looseObject({
  id: optStr,
  quote: z.string().trim().min(1, "testimonial quote is required"),
  name: z.string().trim().min(1, "testimonial name is required"),
  role: optStr,
  context: optStr,
  visibility: z.enum(VISIBILITIES).optional().default("public"),
});

export const inquiryTypeSchema = z.looseObject({
  id: optStr,
  key: z.string().trim().min(1, "inquiry type key is required").refine((v) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v), { message: "inquiry type key must be a lowercase slug" }),
  label: z.string().trim().min(1, "inquiry type label is required"),
  visibility: z.enum(VISIBILITIES).optional().default("public"),
});

export const textStepSchema = z.looseObject({
  id: optStr,
  title: z.string().trim().min(1, "step title is required"),
  body: optStr,
  visibility: z.enum(VISIBILITIES).optional().default("public"),
});

export const researchQuestionSchema = z.looseObject({
  id: optStr,
  question: z.string().trim().min(1, "research question is required"),
  body: optStr,
  visibility: z.enum(VISIBILITIES).optional().default("public"),
});

export const speakingTopicSchema = z.looseObject({
  id: optStr,
  title: z.string().trim().min(1, "speaking topic title is required"),
  body: optStr,
  visibility: z.enum(VISIBILITIES).optional().default("public"),
});

export const pathwayCardSchema = z.looseObject({
  id: optStr,
  eyebrow: optStr,
  title: z.string().trim().min(1, "pathway title is required"),
  body: optStr,
  href: z.string().trim().min(1, "pathway link is required").refine((v) => /^(https?:\/\/|mailto:|\/)/i.test(v), { message: "must be an https URL, a mailto link or a root-relative path" }),
  ctaLabel: optStr,
  theme: z.enum(PATHWAY_THEMES).optional().default("default"),
  visibility: z.enum(VISIBILITIES).optional().default("public"),
});

export const contactSchema = z.looseObject({
  academicEmail: optStr,
  professionalEmail: optStr,
  whatsapp: optStr,
  bookingUrl: urlOrEmpty,
  bookingLabel: optStr,
  links: z.array(z.array(z.string())).optional().default([]),
  services: z.array(z.array(z.string())).optional().default([]),
});

export const seoSchema = z.looseObject({
  // Legacy homepage overrides (kept for backward compatibility).
  title: optStr,
  description: optStr,
  siteName: optStr,
  titleTemplate: optStr,
  defaultTitle: optStr,
  defaultDescription: optStr,
  homeTitle: optStr,
  homeDescription: optStr,
  ogTitle: optStr,
  ogDescription: optStr,
  twitterTitle: optStr,
  twitterDescription: optStr,
  rssTitle: optStr,
  rssDescription: optStr,
});

const copySectionSchema = z.looseObject({}).optional().default({});
export const siteSchema = z.looseObject({
  teachingMenuLabel: optStr,
  githubProfileUrl: urlOrEmpty,
  engineeringCategoryOrder: strList,
  blogCategoryOrder: strList,
  copy: z.looseObject({
    common: copySectionSchema,
    header: copySectionSchema,
    footer: copySectionSchema,
    home: copySectionSchema,
    research: copySectionSchema,
    engineering: copySectionSchema,
    experience: copySectionSchema,
    credentials: copySectionSchema,
    blog: copySectionSchema,
    blogDetail: copySectionSchema,
    publications: copySectionSchema,
    publicationDetail: copySectionSchema,
    engineeringDetail: copySectionSchema,
    courseStudio: copySectionSchema,
    courseStudioDetail: copySectionSchema,
    lecturing: copySectionSchema,
    services: copySectionSchema,
    contact: copySectionSchema,
  }).optional().default({}),
  labels: z.looseObject({
    publicationStatuses: z.looseObject({}).optional().default({}),
    projectCategories: z.looseObject({}).optional().default({}),
    projectStatuses: z.looseObject({}).optional().default({}),
    articleCategories: z.looseObject({}).optional().default({}),
    certificateCategories: z.looseObject({}).optional().default({}),
    courseStatuses: z.looseObject({}).optional().default({}),
    presentationKinds: z.looseObject({}).optional().default({}),
  }).optional().default({}),
});

export const contentSchema = z.looseObject({
  schemaVersion: z.coerce.number().int().optional().default(SCHEMA_VERSION),
  profile: profileSchema.optional().default({}),
  contact: contactSchema.optional().default({}),
  seo: seoSchema.optional().default({}),
  site: siteSchema.optional().default({}),
  navigationItems: z.array(navigationItemSchema).optional().default([]),
  pathwayCards: z.array(pathwayCardSchema).optional().default([]),
  serviceTracks: z.array(serviceTrackSchema).optional().default([]),
  testimonials: z.array(testimonialEntrySchema).optional().default([]),
  inquiryTypes: z.array(inquiryTypeSchema).optional().default([]),
  engagementSteps: z.array(textStepSchema).optional().default([]),
  researchQuestions: z.array(researchQuestionSchema).optional().default([]),
  engineeringSteps: z.array(textStepSchema).optional().default([]),
  speakingTopics: z.array(speakingTopicSchema).optional().default([]),
  availabilitySlots: z.array(availabilitySlotSchema).optional().default([]),
  cv: z.looseObject({}).optional().default({}),
  stats: z.array(statSchema).optional().default([]),
  papers: z.array(publicationSchema).optional().default([]),
  projects: z.array(projectSchema).optional().default([]),
  articles: z.array(articleSchema).optional().default([]),
  certificates: z.array(certificateSchema).optional().default([]),
  researchProjects: z.array(researchProjectSchema).optional().default([]),
  courses: z.array(lecturingSchema).optional().default([]),
  studioCourses: z.array(studioCourseSchema).optional().default([]),
  experience: z.array(experienceSchema).optional().default([]),
  evolution: z.array(timelineEntrySchema).optional().default([]),
  researchMap: z.array(z.looseObject({ label: optStr, note: optStr })).optional().default([]),
  skills: z.array(z.array(z.string())).optional().default([]),
  capabilities: z.array(z.array(z.string())).optional().default([]),
});

/** Publishing rule: a public open-source project needs both links, unless an explicit exception is recorded. */
export function projectPublishingErrors(project) {
  const errors = [];
  if (!project || typeof project !== "object") return ["project must be an object"];
  const isPublic = (project.visibility ?? "public") === "public";
  const exception = String(project.nonDeployedException ?? "").trim();
  if (isPublic && project.category === "open-source" && !exception) {
    if (!String(project.githubUrl ?? "").trim()) errors.push(`open-source project "${project.name || project.slug || "?"}" needs a GitHub URL before publishing`);
    if (!String(project.deploymentUrl ?? "").trim()) errors.push(`open-source project "${project.name || project.slug || "?"}" needs a deployment URL before publishing (or record a non-deployed exception)`);
  }
  return errors;
}

function zodErrors(result, label) {
  if (result.success) return [];
  return result.error.issues.map((i) => `${label}: ${i.path.join(".") || "value"} — ${i.message}`);
}

function slugErrors(items, label, slugOf) {
  const errors = [];
  const seen = new Map();
  items.forEach((item, idx) => {
    const slug = slugOf(item);
    if (!slug) { errors.push(`${label}[${idx}]: slug is required`); return; }
    if (!isValidSlug(slug)) errors.push(`${label}[${idx}]: slug "${slug}" must be lowercase letters, digits and hyphens`);
    if (seen.has(slug)) errors.push(`${label}: duplicate slug "${slug}"`);
    seen.set(slug, idx);
  });
  return errors;
}

/** Validate a whole content document. Returns a list of error strings (empty = valid). */
export function validateContent(content) {
  if (!content || typeof content !== "object" || Array.isArray(content)) return ["Content must be an object."];
  const errors = [];
  const top = contentSchema.safeParse(content);
  errors.push(...zodErrors(top, "content"));
  if (!top.success) return errors;

  const c = content;
  errors.push(...slugErrors(c.papers || [], "papers", (p) => p.slug));
  errors.push(...slugErrors(c.projects || [], "projects", (p) => p.slug));
  errors.push(...slugErrors(c.articles || [], "articles", (a) => a.slug));
  errors.push(...slugErrors(c.researchProjects || [], "researchProjects", (r) => r.slug));
  errors.push(...slugErrors(c.studioCourses || [], "studioCourses", (s) => s.slug));

  for (const p of c.projects || []) errors.push(...projectPublishingErrors(p));

  // Draft articles may be incomplete; published ones need the basics.
  (c.articles || []).forEach((a, i) => {
    if ((a.status ?? "draft") === "published") {
      if (!String(a.title || "").trim()) errors.push(`articles[${i}]: published article needs a title`);
      if (!String(a.content || "").trim()) errors.push(`articles[${i}]: published article needs content`);
      if (!String(a.publishedAt || "").trim()) errors.push(`articles[${i}]: published article needs a publication date (publishedAt)`);
    }
  });

  if (JSON.stringify(c).length > 1_500_000) errors.push("Content is too large (1.5 MB limit).");
  return errors;
}

/**
 * Structured twin of validateContent: same rules, but every error carries the
 * path of the offending field (e.g. ["papers", 1, "slug"]) so the admin can
 * render the message next to the exact input. validateContent keeps its
 * string format for existing callers/tests.
 */
export function validateContentDetailed(content) {
  if (!content || typeof content !== "object" || Array.isArray(content)) {
    return [{ path: [], message: "Content must be an object." }];
  }
  const issues = [];
  const top = contentSchema.safeParse(content);
  if (!top.success) for (const i of top.error.issues) issues.push({ path: [...i.path], message: i.message });

  const slugColls = ["papers", "projects", "articles", "researchProjects", "certificates", "courses", "studioCourses"];
  for (const coll of slugColls) {
    const seen = new Map();
    ((content[coll] || [])).forEach((item, idx) => {
      const slug = item?.slug;
      if (!slug) { issues.push({ path: [coll, idx, "slug"], message: "slug is required" }); return; }
      if (!isValidSlug(slug)) issues.push({ path: [coll, idx, "slug"], message: `slug "${slug}" must be lowercase letters, digits and hyphens` });
      else if (seen.has(slug)) issues.push({ path: [coll, idx, "slug"], message: `duplicate slug "${slug}"` });
      seen.set(slug, idx);
    });
  }

  (content.projects || []).forEach((proj, i) => {
    const isPublic = (proj?.visibility ?? "public") === "public";
    const exception = String(proj?.nonDeployedException ?? "").trim();
    if (isPublic && proj?.category === "open-source" && !exception) {
      if (!String(proj.githubUrl ?? "").trim()) issues.push({ path: ["projects", i, "githubUrl"], message: "Open-source projects need a GitHub URL before publishing." });
      if (!String(proj.deploymentUrl ?? "").trim()) issues.push({ path: ["projects", i, "deploymentUrl"], message: "needs a deployment URL before publishing (or record a non-deployed exception)." });
    }
  });

  (content.articles || []).forEach((a, i) => {
    if ((a?.status ?? "draft") === "published") {
      if (!String(a.title || "").trim()) issues.push({ path: ["articles", i, "title"], message: "Published article needs a title." });
      if (!String(a.content || "").trim()) issues.push({ path: ["articles", i, "content"], message: "Published article needs content." });
      if (!String(a.publishedAt || "").trim()) issues.push({ path: ["articles", i, "publishedAt"], message: "Published article needs a publication date (publishedAt)." });
    }
  });

  if (JSON.stringify(content).length > 1_500_000) issues.push({ path: [], message: "Content is too large (1.5 MB limit)." });
  return issues;
}

/** First validation error, or null. Kept for the previous `validate()` contract. */
export function firstValidationError(content) {
  const errors = validateContent(content);
  return errors.length ? errors[0] : null;
}
