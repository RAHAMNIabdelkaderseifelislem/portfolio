// Course Studio — pure visibility/serialization logic shared by the public
// pages, the public-content pipeline, and the download endpoint.
//
// Privacy contract (fail-closed):
// - A course is public only when visibility === "public".
// - A presentation is public only when visibility === "public" (new synced
//   items default to "hidden" until the admin publishes them explicitly).
// - Public output NEVER contains driveFileId. Preview/download affordances
//   are derived server-side; download always goes through
//   /api/studio/download, which re-checks every rule against the full
//   content document before serving or redirecting anything.

export const STUDIO_KINDS = ["pdf", "slides", "pptx", "other"];

export const KIND_LABELS = {
  pdf: "PDF",
  slides: "Google Slides",
  pptx: "PowerPoint",
  other: "File",
};

export function isPublicCourse(course) {
  return course?.visibility === "public";
}

export function isPublicPresentation(presentation) {
  return presentation?.visibility === "public";
}

/**
 * Deck-style preview URL per file kind (all require the file to be shared
 * "anyone with the link" in Drive and preview explicitly allowed):
 *   pptx   -> Microsoft Office viewer (real slide deck, ←/→ between slides)
 *   slides -> Google Slides player embed (deck player, not page stack)
 *  pdf/other -> Drive preview
 * The Drive preview renders PPTX as a vertically scrolling document,
 * which is why decks use their native players instead.
 */
export function drivePreviewUrl(presentation) {
  if (!presentation?.sharedPublicly || !presentation?.allowPreview) return null;
  if (!presentation?.driveFileId) return null;
  // PPTX previews go through the Office viewer fed by our own preview
  // endpoint (see previewProxyPath) — Microsoft's fetcher cannot ingest
  // Google's uc?export=download URLs directly. The viewer component
  // absolutizes the relative proxy path before embedding.
  if (presentation.kind === "pptx") return null;
  const id = encodeURIComponent(presentation.driveFileId);
  if (presentation.kind === "slides") {
    return `https://docs.google.com/presentation/d/${id}/embed?start=false&loop=false&delayms=3000`;
  }
  return `https://drive.google.com/file/d/${id}/preview`;
}

/** Same-origin path that streams this presentation's bytes for previewing. */
export function presentationPreviewProxyPath(course, presentation) {
  if (presentation?.kind !== "pptx") return null;
  if (!presentation.sharedPublicly || !presentation.allowPreview || !presentation.driveFileId) return null;
  const courseSlug = encodeURIComponent(course?.slug || "");
  const itemId = encodeURIComponent(presentation.id || "");
  return `/api/studio/download?course=${courseSlug}&item=${itemId}&purpose=preview`;
}

/** Absolute Microsoft Office viewer URL for a same-origin preview URL. */
export function officeEmbedUrl(absoluteProxyUrl) {
  return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(absoluteProxyUrl)}`;
}

/** Direct Drive view link (fallback when an embed refuses to load). */
export function presentationOpenUrl(presentation) {
  if (!presentation?.sharedPublicly || !presentation?.driveFileId) return null;
  return `https://drive.google.com/file/d/${encodeURIComponent(presentation.driveFileId)}/view`;
}

/** Numbered presentations first (by filename number), then unnumbered A-Z. */
export function comparePresentations(a, b) {
  const norm = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
  const ao = norm(a?.order);
  const bo = norm(b?.order);
  if (ao != null && bo != null && ao !== bo) return ao - bo;
  if (ao != null && bo == null) return -1;
  if (ao == null && bo != null) return 1;
  return String(a?.title || "").localeCompare(String(b?.title || ""), undefined, { numeric: true });
}

/** Sanitized public shape of one presentation, or null when it must not be exposed. */
export function publicPresentation(course, presentation) {
  if (!isPublicCourse(course) || !isPublicPresentation(presentation)) return null;
  const downloadUrl = presentation.allowDownload
    ? `/api/studio/download?course=${encodeURIComponent(course.slug || "")}&item=${encodeURIComponent(presentation.id || "")}`
    : null;
  return {
    id: presentation.id || "",
    title: presentation.title || "",
    description: presentation.description || "",
    kind: STUDIO_KINDS.includes(presentation.kind) ? presentation.kind : "other",
    mimeType: presentation.mimeType || "",
    sizeBytes: presentation.sizeBytes ?? null,
    modifiedTime: presentation.modifiedTime || "",
    order: presentation.order == null || !Number.isFinite(Number(presentation.order)) ? null : Number(presentation.order),
    previewUrl: drivePreviewUrl(presentation),
    previewProxyPath: presentationPreviewProxyPath(course, presentation),
    openUrl: presentationOpenUrl(presentation),
    downloadUrl,
  };
}

/** Sanitized public shape of a studio course, or null when hidden. */
export function publicStudioCourse(course) {
  if (!isPublicCourse(course)) return null;
  const presentations = (Array.isArray(course.presentations) ? course.presentations : [])
    .slice()
    .sort(comparePresentations)
    .map((p) => publicPresentation(course, p))
    .filter(Boolean);
  return {
    id: course.id || course.slug || "",
    slug: course.slug || "",
    title: course.title || "",
    subtitle: course.subtitle || "",
    description: course.description || "",
    academicYear: course.academicYear || "",
    semester: course.semester || "",
    level: course.level || "",
    institution: course.institution || "",
    topics: Array.isArray(course.topics) ? course.topics : [],
    featured: Boolean(course.featured),
    presentations,
    presentationCount: presentations.length,
  };
}

export function publicStudioCourses(content) {
  return (Array.isArray(content?.studioCourses) ? content.studioCourses : [])
    .map(publicStudioCourse)
    .filter(Boolean);
}

/**
 * Slug pairing between lecturing courses and their Course Studio courses
 * (lecturingSlug -> studio slug). Unlike publicStudioCourses (which drops
 * hidden courses — and the lecturer bridge field), this includes
 * unpublished drafts so the Lecturing page can link straight to the studio
 * course page, which itself shows a "not published yet" state. Carries
 * slugs only: no titles, descriptions, presentations or Drive ids.
 */
export function studioCourseLinks(content) {
  return (Array.isArray(content?.studioCourses) ? content.studioCourses : [])
    .filter((c) => c?.slug && c?.lecturingSlug)
    .map((c) => ({ lecturingSlug: c.lecturingSlug, slug: c.slug }));
}

/**
 * Full-document lookup for the download endpoint. Returns the raw records
 * only when every rule passes; the caller decides transport (OAuth proxy
 * stream vs redirect to a publicly-shared file) and never receives a
 * "close but denied" distinction — all denials look identical (404).
 */
export function findStudioPresentation(content, courseSlug, itemId) {
  const courses = Array.isArray(content?.studioCourses) ? content.studioCourses : [];
  const course = courses.find((c) => c?.slug === courseSlug);
  if (!isPublicCourse(course)) return null;
  const presentations = Array.isArray(course.presentations) ? course.presentations : [];
  const presentation = presentations.find((p) => p?.id === itemId);
  if (!isPublicPresentation(presentation)) return null;
  return { course, presentation };
}

export function canDownload(presentation) {
  return Boolean(presentation && presentation.allowDownload && presentation.driveFileId);
}
