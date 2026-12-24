// Server-side bridge between Lecturing courses and Course Studio.
//
// When an admin saves a lecturing course with a Google Drive link in
// `materialsUrl`, a hidden Course Studio draft is created (or updated)
// for it instead of exposing the raw Drive link publicly (planning lives
// in lib/studioPlan.js): presentation metadata is synced from Drive when
// credentials are configured, otherwise the draft waits for a manual
// sync in the Course Studio admin. The public Lecturing page links to
// the studio course when a public one exists for that lecturing slug
// (see components/PageBits.jsx CourseList). Drafts stay hidden until
// the admin publishes them in Course Studio.

import { getContent, saveContent } from "./content.js";
import {
  driveMode, getDriveFileMeta, listDriveFolder,
  syncableFiles, mergeSyncedPresentations, isPubliclyShared,
} from "./drive.js";
import { planLecturingStudioDrafts } from "./studioPlan.js";

export { planLecturingStudioDrafts };

/** Create/update lecturing-linked drafts and sync their metadata. Best-effort. */
export async function ensureStudioDraftsForLecturing() {
  const content = await getContent();
  const plan = planLecturingStudioDrafts(content);
  const studio = plan.studioCourses;
  let changed = plan.changed;

  if (driveMode() && plan.syncQueue.length) {
    for (const slug of plan.syncQueue) {
      const sc = studio.find((s) => s.slug === slug);
      if (!sc?.driveFolderId) continue;
      try {
        const meta = await getDriveFileMeta(sc.driveFolderId);
        const isFolder = meta?.mimeType === "application/vnd.google-apps.folder";
        const files = syncableFiles(isFolder ? await listDriveFolder(sc.driveFolderId) : [meta]);
        if (!files.length) continue;
        const merged = mergeSyncedPresentations(sc.presentations || [], files, {
          inheritedSharedPublicly: isFolder ? isPubliclyShared(meta) : false,
        });
        if (JSON.stringify(merged.presentations) !== JSON.stringify(sc.presentations || [])) {
          sc.presentations = merged.presentations;
          changed = true;
        }
      } catch { /* best-effort: the draft keeps its folder link for manual sync */ }
    }
  }

  if (changed) await saveContent({ ...content, studioCourses: studio });
  return changed;
}
