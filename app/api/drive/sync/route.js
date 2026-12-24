import { NextResponse } from "next/server";
import { requireAdmin } from "../../../../lib/auth";
import {
  DriveError, parseDriveInput, getDriveFileMeta, listDriveFolder,
  syncableFiles, mergeSyncedPresentations, isPubliclyShared,
} from "../../../../lib/drive";

export const dynamic = "force-dynamic";

const json = (data, status = 200) =>
  NextResponse.json(data, {
    status: typeof status === "number" ? status : status?.status || 200,
    headers: { "Cache-Control": "no-store" },
  });

/**
 * Admin-only Drive metadata sync for Course Studio.
 * Body: { input: "<Drive folder/file URL or id>", presentations: [...] }
 * Returns the merged presentations array (admin fields preserved, new
 * items hidden by default) for the admin draft — nothing is saved here;
 * the normal admin Save persists the draft through /api/content.
 */
export async function POST(req) {
  const auth = await requireAdmin(req, { mutating: true });
  if (!auth.ok) return json({ error: auth.error }, { status: auth.status });

  let body;
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON." }, { status: 400 }); }

  const parsed = parseDriveInput(body?.input);
  if (!parsed) return json({ error: "Paste a Google Drive folder/file URL or file ID." }, { status: 400 });

  try {
    const meta = await getDriveFileMeta(parsed.id);
    const isFolder = meta?.mimeType === "application/vnd.google-apps.folder";
    const files = isFolder
      ? syncableFiles(await listDriveFolder(parsed.id))
      : syncableFiles([meta]);
    if (!files.length) {
      return json({ error: "No PDF, Google Slides or PowerPoint files were found in that folder or its subfolders." }, { status: 404 });
    }
    const merged = mergeSyncedPresentations(
      Array.isArray(body?.presentations) ? body.presentations : [],
      files,
      { inheritedSharedPublicly: isFolder ? isPubliclyShared(meta) : false },
    );
    return json({ presentations: merged.presentations, added: merged.added, updated: merged.updated, isFolder });
  } catch (e) {
    if (e instanceof DriveError) return json({ error: e.message }, { status: e.status });
    return json({ error: "Drive sync failed. Check server logs." }, { status: 502 });
  }
}
