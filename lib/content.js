// Content persistence.
//
// Source of truth resolution order:
//   1. Netlify Blobs store "portfolio" (production) / in-memory store (local dev)
//   2. Bundled `data/content.json`
// Saved content is deep-merged over the bundled defaults and migrated to the
// current schema version on every read, so legacy documents keep working and
// no legacy property is silently dropped. Every save first snapshots the
// previous document as a revision (last 20 kept), which powers
// Backups & Revisions in the admin.

// Static JSON import on purpose: the bundler inlines the document into the
// server bundle. A runtime createRequire() is NOT traced into Netlify's
// function zip, which made every page 500 on Deploy Previews while local
// development (real files on disk) appeared fine.
import fallbackJson from "../data/content.json";
import { migrateContent, deepMerge } from "./migrate.js";
import { validateContent, validateContentDetailed, firstValidationError } from "./schema.js";
import {
  storeGetJson, storeSetJson, storeDelete, storeList,
  storePutBuffer, storeGetBufferWithMeta, storeGetMeta,
} from "./store.js";
import { publicStudioCourses, studioCourseLinks } from "./studio.js";

const CONTENT_STORE = "portfolio";
const ASSET_STORE = "portfolio-assets";
const KEY = "content";
const MAX_REVISIONS = 20;
const SNAPSHOT_PREFIXES = ["revision:", "backup:"];

export const ASSET_KINDS = ["photo", "cv"];
export const CERTIFICATE_ASSET_RE = /^certificate-[a-z0-9][a-z0-9-]*$/;
export const MEDIA_ASSET_RE = /^media-[a-z0-9][a-z0-9-]*$/;

export function isValidAssetKind(kind) {
  return ASSET_KINDS.includes(kind) || CERTIFICATE_ASSET_RE.test(kind || "") || MEDIA_ASSET_RE.test(kind || "");
}

export { validateContent, validateContentDetailed, firstValidationError };
export function validate(c) {
  return firstValidationError(c);
}

// --- core document ----------------------------------------------------------

async function loadSaved() {
  try {
    return await storeGetJson(CONTENT_STORE, KEY);
  } catch {
    return null;
  }
}

/** Full migrated content including drafts/hidden records (admin use). */
export async function getContent() {
  const migratedFallback = migrateContent(fallbackJson);
  const saved = await loadSaved();
  const merged = saved && typeof saved === "object"
    ? migrateContent(deepMerge(migratedFallback, migrateContent(saved)))
    : migratedFallback;
  const { assets: _ignored, ...rest } = merged;
  return { ...rest, assets: await getAssetMeta() };
}

/** Public content: hidden records removed, draft articles never exposed. */
export async function getPublicContent() {
  const c = await getContent();
  const visible = (arr) => (Array.isArray(arr) ? arr.filter((x) => x?.visibility !== "hidden") : []);
  return {
    ...c,
    papers: visible(c.papers),
    projects: visible(c.projects),
    articles: (c.articles || []).filter((a) => a.status === "published" && a.visibility !== "hidden"),
    certificates: visible(c.certificates),
    researchProjects: visible(c.researchProjects),
    courses: visible(c.courses),
    // Sanitized deep: hidden courses/presentations removed, Drive file ids
    // never exposed (see lib/studio.js privacy contract).
    studioCourses: publicStudioCourses(c),
    // Slug-only lecturing->studio pairing (drafts included) so the
    // Lecturing button can lead to the studio course page even before
    // the course is published; the studio page shows the unpublished
    // state itself. No file data crosses this boundary.
    studioCourseLinks: studioCourseLinks(c),
    experience: visible(c.experience),
    evolution: visible(c.evolution),
    stats: visible(c.stats),
    // v3 admin-managed site surfaces: hidden entries never reach the public site.
    navigationItems: visible(c.navigationItems),
    pathwayCards: visible(c.pathwayCards),
    serviceTracks: visible(c.serviceTracks),
    testimonials: visible(c.testimonials),
    inquiryTypes: visible(c.inquiryTypes),
    engagementSteps: visible(c.engagementSteps),
    researchQuestions: visible(c.researchQuestions),
    engineeringSteps: visible(c.engineeringSteps),
    speakingTopics: visible(c.speakingTopics),
    availabilitySlots: visible(c.availabilitySlots),
  };
}

async function snapshot(kind, content, label = "") {
  // Zero-padded timestamp keeps keys lexicographically sortable.
  const key = `${kind}${String(Date.now()).padStart(13, "0")}`;
  await storeSetJson(CONTENT_STORE, key, {
    createdAt: new Date().toISOString(),
    label,
    content: stripAssets(content),
  });
  return key;
}

async function pruneSnapshots(kind, keep) {
  const all = (await storeList(CONTENT_STORE, kind)).map((s) => s.key).sort();
  const excess = all.slice(0, Math.max(0, all.length - keep));
  for (const key of excess) await storeDelete(CONTENT_STORE, key);
}

export function stripAssets(obj) {
  const { assets: _ignored, ...rest } = obj || {};
  return rest;
}

export async function saveContent(obj) {
  const errors = validateContent(obj);
  if (errors.length) {
    const err = new Error(errors.join(" "));
    err.validationErrors = errors;
    err.issues = validateContentDetailed(obj);
    throw err;
  }
  const migrated = migrateContent(stripAssets(obj));
  try {
    const previous = await loadSaved();
    if (previous) {
      await snapshot("revision:", previous, "before save");
      await pruneSnapshots("revision:", MAX_REVISIONS);
    }
  } catch { /* snapshot is best-effort; the save itself is the priority */ }
  await storeSetJson(CONTENT_STORE, KEY, migrated);
  return migrated;
}

export async function resetContent() {
  await storeDelete(CONTENT_STORE, KEY);
}

// --- backups & revisions ------------------------------------------------------

async function listSnapshots(kind) {
  const items = await storeList(CONTENT_STORE, kind);
  const out = [];
  for (const item of items) {
    const doc = await storeGetJson(CONTENT_STORE, item.key).catch(() => null);
    out.push({
      id: item.key,
      kind: kind.replace(":", ""),
      createdAt: doc?.createdAt || "",
      label: doc?.label || "",
      schemaVersion: doc?.content?.schemaVersion ?? null,
    });
  }
  return out.sort((a, b) => b.id.localeCompare(a.id));
}

export async function listRevisions() { return listSnapshots("revision:"); }
export async function listBackups() { return listSnapshots("backup:"); }

export async function createBackup(label = "") {
  const current = stripAssets(await getContent());
  const id = await snapshot("backup:", current, label || "manual backup");
  return id;
}

export async function restoreSnapshot(id) {
  if (!SNAPSHOT_PREFIXES.some((p) => String(id || "").startsWith(p))) {
    throw new Error("Unknown snapshot.");
  }
  const doc = await storeGetJson(CONTENT_STORE, id);
  if (!doc?.content) throw new Error("Snapshot not found.");
  // Restoring goes through the same validated save path (and itself creates a revision).
  return saveContent(doc.content);
}

export async function deleteSnapshot(id) {
  if (!SNAPSHOT_PREFIXES.some((p) => String(id || "").startsWith(p))) {
    throw new Error("Unknown snapshot.");
  }
  await storeDelete(CONTENT_STORE, id);
}

// --- assets -------------------------------------------------------------------

/** Metadata of uploaded assets ({ photo?, cv?, "certificate-…"? , "media-…"? }). */
export async function getAssetMeta() {
  const out = {};
  const fixed = await Promise.all(ASSET_KINDS.map((k) => storeGetMeta(ASSET_STORE, k).catch(() => null)));
  ASSET_KINDS.forEach((k, i) => { if (fixed[i]) out[k] = fixed[i]; });
  try {
    const listed = await storeList(ASSET_STORE, "");
    for (const item of listed) {
      if (isValidAssetKind(item.key) && !ASSET_KINDS.includes(item.key) && item.metadata && Object.keys(item.metadata).length) {
        out[item.key] = item.metadata;
      }
    }
  } catch { /* listing is best-effort */ }
  return out;
}

export async function putAsset(kind, data, metadata) {
  await storePutBuffer(ASSET_STORE, kind, data, metadata);
}
export async function getAsset(kind) {
  return storeGetBufferWithMeta(ASSET_STORE, kind);
}
export async function deleteAsset(kind) {
  await storeDelete(ASSET_STORE, kind);
}

// --- presentation helpers -----------------------------------------------------

export function safeUrl(u) {
  return typeof u === "string" && /^(https?:\/\/|mailto:|tel:|\/)/i.test(u.trim()) ? u.trim() : "#";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function fmtDate(year, month) {
  const m = MONTHS[parseInt(month, 10) - 1];
  return m ? `${m} ${year}` : `${year || ""}`;
}
