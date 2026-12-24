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

import { comparePresentations } from "./studio.js";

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

/** Leading lecture/chapter number from names like "03-Title.pptx" ("03" -> 3). */
export function orderFromFileName(name) {
  const m = String(name || "").match(/^(\d{1,4})[\s\-_.]+/);
  return m ? parseInt(m[1], 10) : null;
}

/**
 * Display title derived from a Drive file name: strip the presentation
 * extension and any leading number, turn separators into spaces.
 * "03-Von-Neumann-vs-Harvard-Architecture.pptx" -> "Von Neumann vs Harvard Architecture".
 */
export function titleFromFileName(name) {
  let base = String(name || "").trim();
  base = base.replace(/\.(pdf|pptx|ppt|odp|key)$/i, "");
  base = base.replace(/^\d{1,4}[\s\-_.]+/, "");
  base = base.replace(/[-_.]+/g, " ").replace(/\s+/g, " ").trim();
  return base || String(name || "").trim();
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
export function presentationFromDriveFile(file, { inheritedSharedPublicly = false } = {}) {
  const derivedTitle = titleFromFileName(file.name) || "Untitled";
  return {
    id: String(file.id),
    title: derivedTitle,
    derivedTitle,
    order: orderFromFileName(file.name),
    driveName: String(file.name || ""),
    description: "",
    kind: kindForFile(file),
    mimeType: String(file.mimeType || ""),
    driveFileId: String(file.id),
    sizeBytes: sizeNumber(file),
    modifiedTime: String(file.modifiedTime || ""),
    // Files inside an anyone-with-the-link folder inherit read access
    // even when their own permission list has no explicit anyone entry.
    sharedPublicly: isPubliclyShared(file) || Boolean(inheritedSharedPublicly),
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
export function mergeSyncedPresentations(existing, driveFiles, options = {}) {
  const byDriveId = new Map();
  for (const p of Array.isArray(existing) ? existing : []) {
    if (p?.driveFileId) byDriveId.set(p.driveFileId, p);
  }
  const merged = (Array.isArray(existing) ? existing : []).slice();
  let added = 0;
  let updated = 0;
  for (const file of Array.isArray(driveFiles) ? driveFiles : []) {
    const fresh = presentationFromDriveFile(file, options);
    const prev = byDriveId.get(fresh.driveFileId);
    if (!prev) {
      merged.push(fresh);
      byDriveId.set(fresh.driveFileId, fresh);
      added += 1;
      continue;
    }
    const idx = merged.indexOf(prev);
    // Auto titles (previous derived title or legacy raw drive name) follow
    // the file name on re-sync; a title the admin typed themselves is kept.
    // Order always follows the current file name (numbering lives there).
    const isAutoTitle = !prev.title || prev.title === prev.driveName || (!!prev.derivedTitle && prev.title === prev.derivedTitle);
    const adminTitle = isAutoTitle ? fresh.title : prev.title;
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
  merged.sort(comparePresentations);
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

/**
 * Map a Google Drive API failure (status + error reason code) to an
 * actionable, admin-facing message. Only the reason enum is read from the
 * upstream body — never the raw message, which can contain account data.
 */
export function describeDriveError(status, reason) {
  const r = String(reason || "");
  if (status === 404 || r === "notFound") {
    return {
      status: 404,
      message: "Google Drive could not find this folder/file, or it is not visible to the site's credentials. With an API key the folder and its files must be shared 'anyone with the link' (verify in a private/incognito window while logged out), and the pasted link/ID must be correct.",
    };
  }
  if (r === "apiKeyInvalid" || status === 401) {
    return {
      status: 502,
      message: "Google rejected the configured credentials (apiKeyInvalid). Check GOOGLE_DRIVE_API_KEY in Netlify: correct value, its project has the Google Drive API enabled, and the key's application restrictions are set to None (server calls send no referer/IP).",
    };
  }
  if (r === "accessNotConfigured" || r === "serviceDisabled" || r === "SERVICE_DISABLED") {
    return {
      status: 502,
      message: "The Google Drive API is not enabled for this credential's project. Enable it in Google Cloud Console (APIs & Services → Library → Google Drive API), then redeploy.",
    };
  }
  if (r === "rateLimitExceeded" || r === "userRateLimitExceeded" || r === "quotaExceeded") {
    return { status: 502, message: "Google Drive quota/rate limit exceeded for this API key. Wait a few minutes and try again." };
  }
  if (status === 403) {
    return {
      status: 502,
      message: "Google Drive refused access (403). With an API key, share the folder/files as 'anyone with the link'; also check the key's API restrictions include the Google Drive API.",
    };
  }
  return { status: 502, message: `Google Drive API request failed (HTTP ${status}).` };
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
    // Read only the error *reason* enum for diagnostics; never surface the
    // raw upstream body (it can contain account details).
    const body = await res.json().catch(() => ({}));
    const reason = body?.error?.errors?.[0]?.reason || body?.error?.status || "";
    const mapped = describeDriveError(res.status, reason);
    throw new DriveError(mapped.message, mapped.status);
  }
  return res.json();
}

const FILE_FIELDS = "id,name,mimeType,size,modifiedTime,webViewLink,shared,permissions(type,role)";

/** Metadata for one file or folder (no binary content). */
export function getDriveFileMeta(fileId, options = {}) {
  return driveRequest(`files/${encodeURIComponent(fileId)}?fields=${encodeURIComponent(FILE_FIELDS)}`, options);
}

/**
 * All non-trashed files under a folder, recursing into subfolders
 * (metadata only). Bounded traversal: at most 50 folders and 1,000 files,
 * so a huge tree cannot run away with the admin request.
 */
export async function listDriveFolder(folderId, options = {}) {
  const files = [];
  const queue = [folderId];
  const visited = new Set();
  let foldersSeen = 0;
  while (queue.length && foldersSeen < 50 && files.length < 1000) {
    const current = queue.shift();
    if (visited.has(current)) continue;
    visited.add(current);
    foldersSeen += 1;
    let pageToken = "";
    for (let page = 0; page < 10; page += 1) {
      const q = encodeURIComponent(`'${current}' in parents and trashed = false`);
      const fields = encodeURIComponent(`nextPageToken,files(${FILE_FIELDS})`);
      const token = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "";
      const data = await driveRequest(`files?q=${q}&pageSize=100&fields=${fields}${token}`, options);
      for (const file of Array.isArray(data.files) ? data.files : []) {
        if (file?.mimeType === "application/vnd.google-apps.folder") queue.push(file.id);
        else files.push(file);
      }
      pageToken = data.nextPageToken || "";
      if (!pageToken) break;
    }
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

/**
 * Fetch a publicly-shared file's bytes via the uc download endpoint,
 * handling Google's virus-scan interstitial (HTML page instead of bytes)
 * by retrying with the confirm token. Used to stream PPTX bytes through
 * our own preview endpoint: Microsoft's Office viewer fetcher cannot
 * ingest uc URLs directly ("File not found / not publicly accessible"),
 * but happily fetches clean bytes from our origin.
 */
export async function fetchPublicDriveBytes(fileId, { fetchImpl = fetch } = {}) {
  const base = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
  let res = await fetchImpl(base, { redirect: "follow" });
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const ct = res.headers.get("content-type") || "";
    if (!res.ok || !ct.includes("text/html")) return res;
    const html = await res.text().catch(() => "");
    const token =
      html.match(/name="confirm"[^>]*value="([^"]+)"/)?.[1]
      || html.match(/[?&]confirm=([0-9A-Za-z_-]+)/)?.[1]
      || "t";
    res = await fetchImpl(`${base}&confirm=${encodeURIComponent(token)}`, { redirect: "follow" });
  }
  return res;
}

/** Keep only syncable presentation kinds (PDF / Slides / PowerPoint). */
export function syncableFiles(files) {
  return (Array.isArray(files) ? files : []).filter((f) => kindForFile(f) !== "other");
}
