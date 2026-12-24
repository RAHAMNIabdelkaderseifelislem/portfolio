import { NextResponse } from "next/server";
import { getContent } from "../../../../lib/content";
import { findStudioPresentation, canDownload } from "../../../../lib/studio";
import { canProxyDownloads, fetchDriveMedia, fetchPublicDriveBytes } from "../../../../lib/drive";

export const dynamic = "force-dynamic";

// Every denial returns the same bare 404: the endpoint never confirms
// whether a course/presentation exists, let alone whether it is hidden.
const notFound = () =>
  NextResponse.json({ error: "Not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });

function disposition(filename, type = "attachment") {
  const safe = String(filename || "download").replace(/[\r\n"\\]/g, "").trim() || "download";
  return `${type}; filename="${safe}"; filename*=UTF-8''${encodeURIComponent(safe)}`;
}

async function streamUpstream(upstream, presentation, type) {
  if (!upstream || !upstream.ok || !upstream.body) return null;
  const headers = {
    "Content-Type": presentation.mimeType || upstream.headers.get("content-type") || "application/octet-stream",
    "Content-Disposition": disposition(presentation.title || presentation.driveName, type),
    "Cache-Control": "no-store",
  };
  const length = upstream.headers.get("content-length");
  if (length) headers["Content-Length"] = length;
  return new Response(upstream.body, { status: 200, headers });
}

/**
 * Server-enforced Course Studio file endpoint (download + preview).
 * Rules are re-checked against the full content document on every request:
 * course public + presentation public, plus per-purpose permission
 * (`allowDownload` for downloads, `allowPreview` for previews).
 *
 * Downloads: OAuth-configured deployments stream the binary through this
 * endpoint (the Drive file stays private); otherwise publicly-shared
 * files redirect to Google's download URL.
 *
 * Previews (purpose=preview, used to feed the Office deck viewer for
 * PPTX): bytes are always streamed through this endpoint — publicly
 * shared files are fetched from Google server-side (handling the
 * virus-scan interstitial), because Microsoft's viewer fetcher cannot
 * ingest uc?export=download URLs directly.
 */
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const courseSlug = searchParams.get("course") || "";
  const itemId = searchParams.get("item") || "";
  const wantsPreview = searchParams.get("purpose") === "preview";
  if (!courseSlug || !itemId) return notFound();

  let found = null;
  try {
    found = findStudioPresentation(await getContent(), courseSlug, itemId);
  } catch {
    return notFound();
  }
  if (!found || !found.presentation.driveFileId) return notFound();
  const { presentation } = found;

  if (wantsPreview) {
    if (!presentation.allowPreview) return notFound();
    try {
      const upstream = canProxyDownloads()
        ? await fetchDriveMedia(presentation.driveFileId)
        : presentation.sharedPublicly
          ? await fetchPublicDriveBytes(presentation.driveFileId)
          : null;
      const streamed = await streamUpstream(upstream, presentation, "inline");
      if (streamed) return streamed;
    } catch { /* fall through to the uniform 404 below */ }
    return notFound();
  }

  if (!canDownload(presentation)) return notFound();

  if (canProxyDownloads()) {
    try {
      const streamed = await streamUpstream(
        await fetchDriveMedia(presentation.driveFileId),
        presentation,
        "attachment",
      );
      if (streamed) return streamed;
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
