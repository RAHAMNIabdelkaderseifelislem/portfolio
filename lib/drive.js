// Google Drive API (v3) integration for Course Studio — official API only.
//
// Two credential modes, both server-side environment variables:
//   1. OAuth refresh token (GOOGLE_DRIVE_CLIENT_ID / _CLIENT_SECRET /
//      _REFRESH_TOKEN): can read the owner's private files' metadata AND
//      proxy downloads through our server (files kept private in Drive).
//   2. API key (GOOGLE_DRIVE_API_KEY): metadata + downloads only for files
//      shared as "anyone with the link".
//
// Only metadata is ever fetched and stored (name, mime type, size, modified
// time, sharing state). File binaries are never written into the content
// JSON; downloads stream through /api/studio/download after the server has
// re-checked Course Studio visibility rules on the full document.

const API_BASE = "https://www.googleapis.com/drive/v3";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

const MIME_KINDS = new Map([
  ["application/pdf", "pdf"],
  ["application/vnd.google-apps.presentation", "slides"],
  ["application/vnd.openxmlformats-officedocument.presentationml.presentation", "pptx"],
  ["application/vnd.ms-powerpoint", "pptx"],
]);

export class DriveError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
    this.name = "DriveError";
  }
}

/** "oauth" | "apikey" | null — which credential mode the environment provides. */
export function driveMode(env = process.env) {
  if (env.GOOGLE_DRIVE_REFRESH_TOKEN && env.GOOGLE_DRIVE_CLIENT_ID && env.GOOGLE_DRIVE_CLIENT_SECRET) return "oauth";
  if (env.GOOGLE_DRIVE_API_KEY) return "apikey";
  return null;
}

export function canProxyDownloads(env = process.env) {
  return driveMode(env) === "oauth";
}

export function kindFromMime(mimeType) {
  return MIME_KINDS.get(String(mimeType || "").toLowerCase()) || "other";
}

export function kindFromName(name) {
  const lower = String(name || "").toLowerCase();
  if (lower.endsWith(".pdf")) return "pdf";
  if (lower.endsWith(".pptx") || lower.endsWith(".ppt")) return "pptx";
  return "other";
}

export function kindForFile(file) {
  const byMime = kindFromMime(file?.mimeType);
  return byMime !== "other" ? byMime : kindFromName(file?.name);
}

/**
 * Extract a Drive file/folder id from a pasted URL or a bare id.
 * Returns { id, folderHint } or null when nothing recognizable is found.
 */
export function parseDriveInput(input) {
  const value = String(input || "").trim();
  if (!value) return null;
  const patterns = [
    [/\/folders\/([A-Za-z0-9_-]{10,})/, true],
    [/\/file\/d\/([A-Za-z0-9_-]{10,})/, false],
    [/[?&]id=([A-Za-z0-9_-]{10,})/, false],
    [/^([A-Za-z0-9_-]{10,})$/, false],
  ];
  for (const [re, folderHint] of patterns) {
    const m = value.match(re);
    if (m) return { id: m[1], folderHint };
  }
  return null;
}

/** True when the file's permissions include an "anyone" grant. */
export function isPubliclyShared(file) {
  const perms = Array.isArray(file?.permissions) ? file.permissions : [];
  return perms.some(
    (p) => p?.type === "anyone" && ["reader", "commenter", "writer", "owner"].includes(p?.role),
  );
}

function sizeNumber(file) {
  const n = Number(file?.size);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Build a fresh presentation record from Drive metadata. Fail-closed
 * defaults: hidden, no preview, no download — the admin publishes each
 * item explicitly in Course Studio admin.
 */
export function presentationFromDriveFile(file) {
  return {
    id: String(file.id),
    title: String(file.name || "Untitled"),
    driveName: String(file.name || ""),
    description: "",
    kind: kindForFile(file),
    mimeType: String(file.mimeType || ""),
    driveFileId: String(file.id),
    sizeBytes: sizeNumber(file),
    modifiedTime: String(file.modifiedTime || ""),
    sharedPublicly: isPubliclyShared(file),
    allowPreview: false,
    allowDownload: false,
    visibility: "hidden",
    source: "drive-sync",
  };
}

/**
 * Upsert freshly fetched Drive files into an existing presentations array.
 * Admin-curated fields (visibility, allowPreview, allowDownload,
 * description) are preserved; metadata (kind, mime, size, modified time,
 * sharing state) follows Drive. A title the admin customized (different
 * from the last synced Drive name) is kept; otherwise it follows Drive.
 */
export function mergeSyncedPresentations(existing, driveFiles) {
  const byDriveId = new Map();
  for (const p of Array.isArray(existing) ? existing : []) {
    if (p?.driveFileId) byDriveId.set(p.driveFileId, p);
  }
  const merged = (Array.isArray(existing) ? existing : []).slice();
  let added = 0;
  let updated = 0;
  for (const file of Array.isArray(driveFiles) ? driveFiles : []) {
    const fresh = presentationFromDriveFile(file);
    const prev = byDriveId.get(fresh.driveFileId);
    if (!prev) {
      merged.push(fresh);
      byDriveId.set(fresh.driveFileId, fresh);
      added += 1;
      continue;
    }
    const idx = merged.indexOf(prev);
    const adminTitle = prev.title && prev.title !== prev.driveName ? prev.title : fresh.title;
    merged[idx] = {
      ...prev,
      ...fresh,
      id: prev.id || fresh.id,
      title: adminTitle,
      description: prev.description || "",
      visibility: prev.visibility === "public" ? "public" : "hidden",
      allowPreview: Boolean(prev.allowPreview),
      allowDownload: Boolean(prev.allowDownload),
      source: prev.source === "manual" && !prev.driveFileId ? "manual" : "drive-sync",
    };
    updated += 1;
  }
  return { presentations: merged, added, updated };
}

async function getAccessToken(env, fetchImpl) {
  const res = await fetchImpl(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_DRIVE_CLIENT_ID,
      client_secret: env.GOOGLE_DRIVE_CLIENT_SECRET,
      refresh_token: env.GOOGLE_DRIVE_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) throw new DriveError("Google OAuth token exchange failed. Check GOOGLE_DRIVE_* credentials.", 502);
  const data = await res.json().catch(() => ({}));
  if (!data.access_token) throw new DriveError("Google OAuth token exchange returned no access token.", 502);
  return data.access_token;
}

async function driveRequest(pathAndQuery, { env = process.env, fetchImpl = fetch } = {}) {
  const mode = driveMode(env);
  if (!mode) {
    throw new DriveError(
      "Google Drive is not configured. Set GOOGLE_DRIVE_API_KEY (public files) or GOOGLE_DRIVE_CLIENT_ID, GOOGLE_DRIVE_CLIENT_SECRET and GOOGLE_DRIVE_REFRESH_TOKEN (owner files) in the server environment.",
      503,
    );
  }
  const headers = {};
  let url = `${API_BASE}/${pathAndQuery}`;
  if (mode === "oauth") {
    headers.Authorization = `Bearer ${await getAccessToken(env, fetchImpl)}`;
  } else {
    url += `${url.includes("?") ? "&" : "?"}key=${encodeURIComponent(env.GOOGLE_DRIVE_API_KEY)}`;
  }
  const res = await fetchImpl(url, { headers });
  if (!res.ok) {
    // Never echo upstream bodies (they can contain account details).
    throw new DriveError(
      res.status === 404
        ? "Drive item not found, or the configured credentials cannot see it."
        : `Google Drive API request failed (HTTP ${res.status}).`,
      res.status === 404 ? 404 : 502,
    );
  }
  return res.json();
}

const FILE_FIELDS = "id,name,mimeType,size,modifiedTime,webViewLink,shared,permissions(type,role)";

/** Metadata for one file or folder (no binary content). */
export function getDriveFileMeta(fileId, options = {}) {
  return driveRequest(`files/${encodeURIComponent(fileId)}?fields=${encodeURIComponent(FILE_FIELDS)}`, options);
}

/** All non-trashed children of a folder, paginated (metadata only). */
export async function listDriveFolder(folderId, options = {}) {
  const files = [];
  let pageToken = "";
  for (let page = 0; page < 10; page += 1) {
    const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
    const fields = encodeURIComponent(`nextPageToken,files(${FILE_FIELDS})`);
    const token = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "";
    const data = await driveRequest(`files?q=${q}&pageSize=100&fields=${fields}${token}`, options);
    if (Array.isArray(data.files)) files.push(...data.files);
    pageToken = data.nextPageToken || "";
    if (!pageToken) break;
  }
  return files;
}

/**
 * Stream a file's binary content (OAuth mode only). Used exclusively by the
 * download endpoint after Course Studio visibility rules pass.
 */
export async function fetchDriveMedia(fileId, { env = process.env, fetchImpl = fetch } = {}) {
  if (driveMode(env) !== "oauth") return null;
  const token = await getAccessToken(env, fetchImpl);
  const res = await fetchImpl(`${API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res;
}

/** Keep only syncable presentation kinds (PDF / Slides / PowerPoint). */
export function syncableFiles(files) {
  return (Array.isArray(files) ? files : []).filter((f) => kindForFile(f) !== "other");
}
