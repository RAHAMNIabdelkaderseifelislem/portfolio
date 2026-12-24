import { NextResponse } from "next/server";
import { getContent } from "../../../../lib/content";
import { findStudioPresentation, canDownload } from "../../../../lib/studio";
import { canProxyDownloads, fetchDriveMedia } from "../../../../lib/drive";

export const dynamic = "force-dynamic";

// Every denial returns the same bare 404: the endpoint never confirms
// whether a course/presentation exists, let alone whether it is hidden.
const notFound = () =>
  NextResponse.json({ error: "Not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });

function disposition(filename) {
  const safe = String(filename || "download").replace(/[\r\n"\\]/g, "").trim() || "download";
  return `attachment; filename="${safe}"; filename*=UTF-8''${encodeURIComponent(safe)}`;
}

/**
 * Server-enforced Course Studio download.
 * Rules are re-checked against the full content document on every request:
 * course public + presentation public + allowDownload. Transport:
 *   - OAuth configured  -> stream the binary from Drive through this
 *     endpoint (the Drive file itself stays private).
 *   - otherwise, if the file is shared "anyone with the link" in Drive ->
 *     redirect to Google's download URL.
 *   - otherwise -> 404.
 */
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const courseSlug = searchParams.get("course") || "";
  const itemId = searchParams.get("item") || "";
  if (!courseSlug || !itemId) return notFound();

  let found = null;
  try {
    found = findStudioPresentation(await getContent(), courseSlug, itemId);
  } catch {
    return notFound();
  }
  if (!found || !canDownload(found.presentation)) return notFound();
  const { presentation } = found;

  if (canProxyDownloads()) {
    try {
      const upstream = await fetchDriveMedia(presentation.driveFileId);
      if (upstream && upstream.ok && upstream.body) {
        const headers = {
          "Content-Type": presentation.mimeType || upstream.headers.get("content-type") || "application/octet-stream",
          "Content-Disposition": disposition(presentation.title || presentation.driveName),
          "Cache-Control": "no-store",
        };
        const length = upstream.headers.get("content-length");
        if (length) headers["Content-Length"] = length;
        return new Response(upstream.body, { status: 200, headers });
      }
    } catch { /* fall through to the shared-file redirect below */ }
  }

  if (presentation.sharedPublicly) {
    return NextResponse.redirect(
      `https://drive.google.com/uc?export=download&id=${encodeURIComponent(presentation.driveFileId)}`,
      302,
    );
  }
  return notFound();
}
