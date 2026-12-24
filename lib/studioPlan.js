// Pure planning for the Lecturing → Course Studio bridge (see
// lib/studioSync.js for the server-side execution). Kept free of content
// store imports so it is unit-testable under plain Node.

import { parseDriveInput } from "./drive.js";
import { slugify, uniqueSlug } from "./slug.js";

/**
 * Given a content document, ensure every lecturing course with a Drive
 * link in `materialsUrl` has a linked Course Studio draft:
 *   - new drafts are hidden, metadata copied from the lecturing course,
 *     folder ID parsed from the link;
 *   - existing drafts follow link changes.
 * Returns { studioCourses, changed, syncQueue } where syncQueue holds the
 * slugs whose presentation metadata should be (re)synced from Drive.
 */
export function planLecturingStudioDrafts(content) {
  const lecturing = Array.isArray(content?.courses) ? content.courses : [];
  const studio = (Array.isArray(content?.studioCourses) ? content.studioCourses : []).map((s) => ({ ...s }));
  const taken = new Set(studio.map((s) => s.slug).filter(Boolean));
  const syncQueue = [];
  let changed = false;

  for (const lec of lecturing) {
    if (!lec?.slug) continue;
    const parsed = parseDriveInput(lec.materialsUrl || "");
    if (!parsed) continue;
    let sc = studio.find((s) => s.lecturingSlug === lec.slug);
    if (!sc) {
      const base = slugify(lec.title || "") || slugify(lec.slug) || "course";
      const slug = uniqueSlug(base, taken);
      taken.add(slug);
      sc = {
        title: lec.title || "Untitled course",
        slug,
        lecturingSlug: lec.slug,
        subtitle: "",
        description: "",
        academicYear: lec.year || "",
        semester: lec.semester || "",
        level: lec.level || "",
        institution: lec.institution || "",
        topics: Array.isArray(lec.topics) ? [...lec.topics] : [],
        driveFolderId: parsed.id,
        presentations: [],
        featured: false,
        visibility: "hidden",
      };
      studio.push(sc);
      changed = true;
      syncQueue.push(slug);
    } else if ((sc.driveFolderId || "") !== parsed.id) {
      sc.driveFolderId = parsed.id;
      changed = true;
      if (!syncQueue.includes(sc.slug)) syncQueue.push(sc.slug);
    } else if (!(sc.presentations || []).length && !syncQueue.includes(sc.slug)) {
      syncQueue.push(sc.slug);
    }
  }
  return { studioCourses: studio, changed, syncQueue };
}
