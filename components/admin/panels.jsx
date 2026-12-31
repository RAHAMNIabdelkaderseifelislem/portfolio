"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Field, ObjList, SlugPicker, StringList, duplicateItem } from "./fields";
import { BLANK, ARTICLE_FIELDS, TITLE } from "./defs";
import { renderMarkdown } from "../../lib/markdown";
import { slugify } from "../../lib/slug";
import { zonedTimeToUtc } from "../../lib/calendar";

const adminFetch = (url, init = {}) =>
  fetch(url, { ...init, headers: { "x-admin-request": "1", ...(init.headers || {}) } });

function resizeImage(file, max = 1000) {
  return createImageBitmap(file).then((bmp) => {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const cv = document.createElement("canvas");
    cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
    // WebP first (≈half the bytes of JPEG at the same quality); engines
    // without WebP encoding fall back to the canvas default (PNG), so
    // explicitly re-encode as JPEG in that case.
    return new Promise((res, rej) => cv.toBlob((b) => {
      if (!b) return rej(new Error("toBlob"));
      if (b.type === "image/webp") return res(b);
      cv.toBlob((j) => (j ? res(j) : rej(new Error("toBlob"))), "image/jpeg", 0.88);
    }, "image/webp", 0.88));
  });
}

/* ---------------- Blog panel (with Markdown preview) ---------------- */

export function BlogPanel({ items, onChange, errors, setMsg, projects = [], papers = [] }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [previewIndex, setPreviewIndex] = useState(null);
  const [uploading, setUploading] = useState(null);
  const contentRefs = useRef({});
  const upd = (i, k, v) => onChange(items.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
  const dup = (i) => {
    const copy = duplicateItem(items[i]);
    copy.status = "draft";
    const next = [...items];
    next.splice(i + 1, 0, copy);
    onChange(next);
  };

  // Direct image uploads (cover + insert-at-cursor) through the same
  // validated asset endpoint as the Media Library — no external links needed.
  async function uploadImage(file, kindBase) {
    if (!file.type.startsWith("image/")) throw new Error("Choose an image file (JPG, PNG or WebP).");
    if (file.size > 4.5 * 1024 * 1024) throw new Error("Image is over 4.5 MB. Resize it first.");
    const kind = `media-${kindBase}`.replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "");
    const r = await adminFetch(`/api/asset/${kind}`, {
      method: "PUT",
      headers: { "Content-Type": file.type || "application/octet-stream", "x-filename": file.name },
      body: file,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Upload failed.");
    return `/api/asset/${kind}`;
  }

  async function pickCover(e, i, it) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    setUploading(`cover-${i}`); if (setMsg) setMsg(null);
    try {
      const url = await uploadImage(f, `${slugify(it.slug || it.title || "article")}-cover`);
      upd(i, "coverImage", url);
      if (setMsg) setMsg({ t: "Cover image uploaded. Press Save to publish the article with it." });
    } catch (err) { if (setMsg) setMsg({ e: true, t: err.message || "Upload failed." }); }
    setUploading(null);
  }

  async function pickInsert(e, i, it) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    setUploading(`insert-${i}`); if (setMsg) setMsg(null);
    try {
      const base = f.name.replace(/\.[^.]+$/, "") || "image";
      const url = await uploadImage(f, `${slugify(it.slug || it.title || "article")}-${slugify(base)}-${Date.now().toString(36)}`);
      const alt = base.replace(/[-_]+/g, " ").trim() || "image";
      const markdown = `![${alt}](${url})`;
      const current = it.content || "";
      const ta = contentRefs.current[i];
      if (ta && document.contains(ta) && typeof ta.selectionStart === "number") {
        const start = ta.selectionStart ?? current.length;
        const end = ta.selectionEnd ?? start;
        upd(i, "content", current.slice(0, start) + markdown + current.slice(end));
        requestAnimationFrame(() => { ta.focus(); const pos = start + markdown.length; try { ta.setSelectionRange(pos, pos); } catch { /* ignore */ } });
      } else {
        upd(i, "content", `${current.replace(/\s*$/, "")}\n\n${markdown}\n`);
      }
      if (setMsg) setMsg({ t: "Image inserted into the article content. Press Save to publish." });
    } catch (err) { if (setMsg) setMsg({ e: true, t: err.message || "Upload failed." }); }
    setUploading(null);
  }

  const errFor = (i, field) => (errors || []).filter((e) => e.index === i && e.field === field).map((e) => e.message).join(" ") || undefined;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.map((it, i) => [it, i]).filter(([it]) => {
      if (statusFilter !== "all" && (it?.status || "draft") !== statusFilter) return false;
      return !q || JSON.stringify(it).toLowerCase().includes(q);
    });
  }, [items, query, statusFilter]);

  return (
    <div>
      <p className="meta">
        Drafts are never shown publicly, never in the sitemap or RSS, and return 404 on their public URL.
        Publishing requires a title, content and a publication date (enforced at Save).
      </p>
      <div className="search">
        <label htmlFor="blog-search">Search articles</label>
        <input id="blog-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search title, tags, category…" />
      </div>
      <div className="search">
        <label htmlFor="blog-status-filter">Filter by status</label>
        <select id="blog-status-filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All articles ({items.length})</option>
          <option value="published">Published ({items.filter((x) => x?.status === "published").length})</option>
          <option value="draft">Drafts ({items.filter((x) => (x?.status || "draft") === "draft").length})</option>
        </select>
      </div>
      <div className="row">
        <button type="button" className="btn p" onClick={() => onChange([structuredClone(BLANK.articles), ...items])}>+ New article (draft)</button>
        <span className="meta">{items.length} article{items.length === 1 ? "" : "s"} total</span>
      </div>
      {items.length === 0 && <div className="empty-state">No articles yet. Create the first draft above, then press Save.</div>}
      {shown.map(([it, i]) => (
        <details className="item" key={`${it.id || i}-${i}`} open={previewIndex === i}>
          <summary>{TITLE.articles(it) || "(untitled article)"}{it.publishedAt ? ` · ${it.publishedAt}` : ""}</summary>
          <div className="g2">
            {ARTICLE_FIELDS.map((d) => (
              <div key={d[0]} style={d[2] === "area" || d[2] === "md" ? { gridColumn: "1 / -1" } : undefined}>
                <Field def={d} value={it[d[0]]} onChange={(v) => upd(i, d[0], v)} error={errFor(i, d[0])} inputRef={d[0] === "content" ? (el) => { contentRefs.current[i] = el; } : undefined} />
              </div>
            ))}
          </div>
          <div className="g2" style={{ marginTop: 6 }}>
            <SlugPicker
              label="Related projects"
              help="Linked from the article footer. Pick from your Engineering Projects — no slugs to type."
              placeholder="Search projects…"
              options={projects.map((x) => ({ slug: x.slug, label: x.name || x.slug, sub: [x.category, x.visibility === "hidden" ? "hidden" : ""].filter(Boolean).join(" · ") }))}
              selected={it.relatedProjects || []}
              onChange={(v) => upd(i, "relatedProjects", v)}
              error={errFor(i, "relatedProjects")}
            />
            <SlugPicker
              label="Related publications"
              help="Linked from the article footer. Pick from your Publications — no slugs to type."
              placeholder="Search publications…"
              options={papers.map((x) => ({ slug: x.slug, label: x.title || x.slug, sub: [x.year, x.status, x.visibility === "hidden" ? "hidden" : ""].filter(Boolean).join(" · ") }))}
              selected={it.relatedPublications || []}
              onChange={(v) => upd(i, "relatedPublications", v)}
              error={errFor(i, "relatedPublications")}
            />
          </div>
          <div className="filebox" style={{ marginTop: 14 }}>
            <h3 style={{ fontSize: "1rem", margin: 0 }}>Images</h3>
            <p className="meta" style={{ marginTop: 6 }}>
              Upload a cover image, or insert an image at the cursor in the Content (Markdown) box.
              Files are validated and stored by this site — no external links needed. Remember to press Save.
            </p>
            {it.coverImage && (
              <div style={{ margin: "10px 0" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.coverImage} alt="Current cover" style={{ maxWidth: 220, height: "auto", borderRadius: 8, border: "1px solid var(--line)" }} />
              </div>
            )}
            <div className="row" style={{ marginBottom: 0 }}>
              <label htmlFor={`cover-upload-${i}`} className="btn" style={{ margin: 0 }}>Upload cover image</label>
              <input id={`cover-upload-${i}`} data-upload="cover" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pickCover(e, i, it)} disabled={uploading !== null} />
              {it.coverImage && (
                <button type="button" className="btn d" onClick={() => upd(i, "coverImage", "")}>Remove cover</button>
              )}
              <label htmlFor={`insert-upload-${i}`} className="btn" style={{ margin: 0 }}>Insert image into content</label>
              <input id={`insert-upload-${i}`} data-upload="insert" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pickInsert(e, i, it)} disabled={uploading !== null} />
            </div>
            {uploading === `cover-${i}` || uploading === `insert-${i}` ? <p className="meta" role="status" style={{ marginTop: 8 }}>Uploading image…</p> : null}
          </div>
          <div className="row">
            <button type="button" className="btn" onClick={() => setPreviewIndex(previewIndex === i ? null : i)} aria-expanded={previewIndex === i}>
              {previewIndex === i ? "Hide preview" : "Preview rendered Markdown"}
            </button>
            <button type="button" className="btn" onClick={() => dup(i)} aria-label={`Duplicate ${it.title || "article"}`}>
              Duplicate as draft
            </button>
            <button
              type="button"
              className="btn d"
              onClick={() => { if (confirm("Remove this article from the form? Press Save to make it permanent.")) onChange(items.filter((_, j) => j !== i)); }}
            >
              Remove article
            </button>
          </div>
          {previewIndex === i && (
            <div className="preview" aria-label="Article preview">
              <h2 style={{ fontSize: "1.6rem", marginBottom: 6 }}>{it.title || "(untitled)"}</h2>
              <div className="md" dangerouslySetInnerHTML={{ __html: renderMarkdown(it.content || "") }} />
            </div>
          )}
        </details>
      ))}
      {items.length > 0 && shown.length === 0 && <div className="empty-state">No articles match your current search/filter.</div>}
    </div>
  );
}

/* ---------------- Files: photo & CV ---------------- */

export function FilesPanel({ content, reloadAssets, setMsg }) {
  const [busy, setBusy] = useState(false);
  const photo = content.assets?.photo;
  const cv = content.assets?.cv;
  const when = (m) => new Date(m.updated).toLocaleString();

  async function send(kind, body, type, name) {
    setBusy(true); setMsg(null);
    try {
      const r = await adminFetch(`/api/asset/${kind}`, { method: "PUT", headers: { "Content-Type": type, "x-filename": name || "" }, body });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { await reloadAssets(); setMsg({ t: kind === "photo" ? "Photo updated." : "Resume updated." }); }
      else setMsg({ e: true, t: j.error || "Upload failed." });
    } catch { setMsg({ e: true, t: "Upload failed. Check your connection." }); }
    setBusy(false);
  }
  async function remove(kind) {
    if (!confirm("Remove the uploaded file and go back to the default?")) return;
    setBusy(true); setMsg(null);
    const r = await adminFetch(`/api/asset/${kind}`, { method: "DELETE" });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { await reloadAssets(); setMsg({ t: "Removed." }); } else setMsg({ e: true, t: j.error || "Could not remove." });
    setBusy(false);
  }
  async function pickPhoto(e) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) return setMsg({ e: true, t: "Choose an image file (JPG, PNG or WebP)." });
    try { const blob = await resizeImage(f); await send("photo", blob, blob.type || "image/jpeg"); }
    catch { setMsg({ e: true, t: "This browser could not read that image. Try a JPG or PNG." }); }
  }
  async function pickCv(e) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    if (!/\.pdf$/i.test(f.name)) return setMsg({ e: true, t: "The resume must be a PDF." });
    if (f.size > 4.5 * 1024 * 1024) return setMsg({ e: true, t: "PDF is over 4.5 MB. Compress it and try again." });
    await send("cv", f, "application/pdf", f.name);
  }

  return (
    <div className="g2">
      <div className="filebox">
        <h3>Photo</h3>
        <div className="ph small" style={{ margin: "12px 0" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo ? `/api/asset/photo?v=${photo.updated}` : "/photo.jpg"} alt="Current portrait" onError={(e) => { e.currentTarget.style.display = "none"; }} />
          <span>No photo</span>
        </div>
        <p className="meta">{photo ? `Uploaded ${when(photo)}` : "Nothing uploaded. The site uses public/photo.jpg if it exists."}</p>
        <label htmlFor="photo-in">Choose JPG, PNG or WebP (resized to 1000 px in your browser)</label>
        <input id="photo-in" type="file" accept="image/*" onChange={pickPhoto} disabled={busy} />
        {photo && <div className="row"><button type="button" className="btn d" onClick={() => remove("photo")} disabled={busy}>Remove uploaded photo</button></div>}
      </div>
      <div className="filebox">
        <h3>Resume (PDF)</h3>
        <p className="meta" style={{ margin: "12px 0" }}>
          {cv ? <>Uploaded {when(cv)} · {(cv.size / 1024).toFixed(0)} KB · <a href={`/api/asset/cv?v=${cv.updated}`} target="_blank" rel="noreferrer">Open</a></> : "Nothing uploaded. The site links to the PDF in public/ named in data/content.json."}
        </p>
        <label htmlFor="cv-in">Choose a PDF, 4.5 MB maximum</label>
        <input id="cv-in" type="file" accept="application/pdf,.pdf" onChange={pickCv} disabled={busy} />
        {cv && <div className="row"><button type="button" className="btn d" onClick={() => remove("cv")} disabled={busy}>Remove uploaded resume</button></div>}
      </div>
    </div>
  );
}

/* ---------------- Media library ---------------- */

export function MediaPanel({ content, certificates, reloadAssets, setMsg }) {
  const [busy, setBusy] = useState(false);
  const [certSlug, setCertSlug] = useState("");
  const assets = content.assets || {};

  async function upload(kind, file) {
    setBusy(true); setMsg(null);
    try {
      const r = await adminFetch(`/api/asset/${kind}`, {
        method: "PUT",
        headers: { "Content-Type": file.type || "application/octet-stream", "x-filename": file.name },
        body: file,
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { await reloadAssets(); setMsg({ t: `Uploaded ${kind}.` }); }
      else setMsg({ e: true, t: j.error || "Upload failed." });
    } catch { setMsg({ e: true, t: "Upload failed. Check your connection." }); }
    setBusy(false);
  }
  async function remove(kind) {
    if (!confirm(`Delete ${kind}? Links to it will stop working.`)) return;
    setBusy(true);
    const r = await adminFetch(`/api/asset/${kind}`, { method: "DELETE" });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { await reloadAssets(); setMsg({ t: "Deleted." }); } else setMsg({ e: true, t: j.error || "Could not delete." });
    setBusy(false);
  }
  async function pickGeneric(e, prefix) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    if (f.size > 4.5 * 1024 * 1024) return setMsg({ e: true, t: "File is over 4.5 MB." });
    const base = slugify(f.name.replace(/\.[^.]+$/, "") || prefix);
    await upload(`${prefix}-${base}`, f);
  }
  async function pickCert(e) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    const slug = certSlug || (certificates || [])[0]?.slug || "certificate";
    await upload(`certificate-${slug}`, f);
  }

  const entries = Object.entries(assets).sort(([a], [b]) => a.localeCompare(b));
  return (
    <div>
      <p className="meta">
        Uploads are validated server-side by file content (magic bytes), not by name: images (JPG/PNG/WebP)
        and PDFs up to 4.5 MB. Certificate uploads are stored per certificate and linked from the
        Certificates tab by setting the record’s image/PDF path to <code>/api/asset/certificate-…</code>.
      </p>
      <div className="g2" style={{ marginTop: 14 }}>
        <div className="filebox">
          <h3>Certificate document</h3>
          <label htmlFor="cert-select">Certificate</label>
          <select id="cert-select" value={certSlug} onChange={(e) => setCertSlug(e.target.value)}>
            <option value="">First certificate (default)</option>
            {(certificates || []).map((cert) => <option key={cert.slug} value={cert.slug}>{cert.title}</option>)}
          </select>
          <label htmlFor="cert-file">Image or PDF</label>
          <input id="cert-file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={pickCert} disabled={busy} />
        </div>
        <div className="filebox">
          <h3>General media (article/project images)</h3>
          <label htmlFor="media-file">Image or PDF</label>
          <input id="media-file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => pickGeneric(e, "media")} disabled={busy} />
          <p className="meta" style={{ marginTop: 8 }}>Stored as <code>/api/asset/media-…</code> and referenced by URL in content fields.</p>
        </div>
      </div>
      <h3 style={{ margin: "18px 0 8px" }}>Stored assets</h3>
      {entries.length === 0 && <p className="meta">Nothing uploaded yet.</p>}
      <div className="rows">
        {entries.map(([kind, meta]) => (
          <div className="row-item" key={kind} style={{ gridTemplateColumns: "1fr auto" }}>
            <div>
              <b style={{ fontFamily: "var(--mono)", fontSize: 13 }}>{kind}</b>
              <div className="meta">
                {meta.type} · {meta.size ? `${(meta.size / 1024).toFixed(0)} KB · ` : ""}{meta.updated ? new Date(meta.updated).toLocaleString() : ""}
                {" · "}<a href={`/api/asset/${kind}`} target="_blank" rel="noreferrer">Open</a>
              </div>
            </div>
            <button type="button" className="btn d" disabled={busy} onClick={() => remove(kind)}>Delete</button>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Backups & revisions ---------------- */

export function BackupsPanel({ setMsg, reloadContent }) {
  const [data, setData] = useState({ backups: [], revisions: [] });
  const [busy, setBusy] = useState(false);
  const [label, setLabel] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/backups", { cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (r.ok) setData({ backups: j.backups || [], revisions: j.revisions || [] });
    else setMsg({ e: true, t: j.error || "Could not load backups." });
  }, [setMsg]);

  useEffect(() => { load(); }, [load]);

  async function act(body, okMsg) {
    setBusy(true); setMsg(null);
    const r = await adminFetch("/api/backups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) { setMsg({ t: okMsg }); await load(); }
    else setMsg({ e: true, t: j.error || "Backup operation failed." });
    return r.ok;
  }

  async function restore(id) {
    if (!confirm(`Restore ${id}? The current content is first saved as a new revision, so this is reversible.`)) return;
    if (await act({ action: "restore", id }, "Restored. Reloading content…")) await reloadContent();
  }
  async function remove(id) {
    if (!confirm(`Delete snapshot ${id}? This cannot be undone.`)) return;
    await act({ action: "delete", id }, "Snapshot deleted.");
  }

  const list = (items, title) => (
    <div>
      <h3 style={{ margin: "22px 0 8px" }}>{title} ({items.length})</h3>
      {items.length === 0 && <p className="meta">None yet.</p>}
      <div className="rows">
        {items.map((s) => (
          <div className="row-item" key={s.id} style={{ gridTemplateColumns: "1fr auto" }}>
            <div>
              <b style={{ fontFamily: "var(--mono)", fontSize: 12.5 }}>{s.id}</b>
              <div className="meta">{s.createdAt ? new Date(s.createdAt).toLocaleString() : ""}{s.label ? ` · ${s.label}` : ""}{s.schemaVersion ? ` · schema v${s.schemaVersion}` : ""}</div>
            </div>
            <span style={{ display: "flex", gap: 8 }}>
              <button type="button" className="btn" disabled={busy} onClick={() => restore(s.id)}>Restore</button>
              <button type="button" className="btn d" disabled={busy} onClick={() => remove(s.id)}>Delete</button>
            </span>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div>
      <p className="meta">
        Every Save automatically snapshots the previous document as a revision (last 20 kept).
        Create a named backup before imports or large edits. Restoring goes through the same validation as Save.
      </p>
      <div className="row">
        <input aria-label="Backup label" placeholder="Backup label (optional)" value={label} onChange={(e) => setLabel(e.target.value)} style={{ flex: "1 1 260px", width: "auto" }} />
        <button type="button" className="btn p" disabled={busy} onClick={async () => { if (await act({ label }, "Backup created.")) setLabel(""); }}>Create backup</button>
        <button type="button" className="btn" disabled={busy} onClick={load}>Refresh list</button>
      </div>
      {list(data.backups, "Named backups")}
      {list(data.revisions, "Automatic revisions (before each save)")}
    </div>
  );
}

export { ObjList };

/* ---------------- Course Studio panel ----------------
 * Teaching portfolio: studio courses with embedded presentation metadata.
 * Presentations come from Google Drive sync (metadata only — binaries
 * never enter the document) or manual Drive file IDs. Everything starts
 * hidden; the admin publishes explicitly. Persistence uses the regular
 * admin Save flow; visibility/download rules are enforced server-side. */

function blankStudioCourse() {
  return {
    title: "", slug: "", subtitle: "", description: "", academicYear: "", semester: "",
    level: "", institution: "", topics: [], driveFolderId: "", presentations: [],
    featured: false, visibility: "public",
  };
}

function parseManualDriveId(input) {
  const v = String(input || "").trim();
  const m = v.match(/\/(?:file\/d|folders)\/([A-Za-z0-9_-]{10,})/)
    || v.match(/[?&]id=([A-Za-z0-9_-]{10,})/)
    || v.match(/^([A-Za-z0-9_-]{10,})$/);
  return m ? m[1] : "";
}

function kindFromText(text) {
  const t = String(text || "").toLowerCase();
  if (t.includes(".pdf")) return "pdf";
  if (t.includes(".pptx") || t.includes(".ppt")) return "pptx";
  if (t.includes("presentation") || t.includes("slides")) return "slides";
  return "other";
}

export function StudioPanel({ items, onChange, setMsg, errors = [] }) {
  const courses = Array.isArray(items) ? items : [];
  const [sel, setSel] = useState(0);
  const [syncInput, setSyncInput] = useState("");
  const [manualInput, setManualInput] = useState("");
  const [busy, setBusy] = useState(false);
  const index = Math.min(sel, Math.max(0, courses.length - 1));
  const course = courses[index] || null;

  const errAt = (...path) => errors.find((i) => JSON.stringify(i.path) === JSON.stringify(path))?.message;
  const replaceCourse = (next) => onChange(courses.map((c, i) => (i === index ? next : c)));
  const patchCourse = (patch) => { if (course) replaceCourse({ ...course, ...patch }); };
  const patchPresentation = (id, patch) => {
    if (!course) return;
    replaceCourse({
      ...course,
      presentations: (course.presentations || []).map((p) => (p.id === id ? { ...p, ...patch } : p)),
    });
  };

  const addCourse = () => {
    onChange([...courses, blankStudioCourse()]);
    setSel(courses.length);
    setMsg("Studio course added. Fill it in, add presentations, then Save.");
  };

  const removeCourse = () => {
    if (!course || !window.confirm(`Delete studio course "${course.title || "this course"}" and its presentations?`)) return;
    onChange(courses.filter((_, i) => i !== index));
    setSel(0);
  };

  const syncFromDrive = async () => {
    const input = syncInput.trim() || course?.driveFolderId || "";
    if (!input) { setMsg("Paste a Drive folder or file URL/ID above, or set the course Drive folder first."); return; }
    setBusy(true);
    try {
      const res = await adminFetch("/api/drive/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input, presentations: course?.presentations || [] }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Drive sync failed.");
      patchCourse({ presentations: data.presentations });
      setMsg(`Drive sync: ${data.added} new, ${data.updated} updated. New presentations start hidden — review each one, then press Save.`);
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const addManual = () => {
    const fid = parseManualDriveId(manualInput);
    if (!fid) { setMsg("Paste a Google Drive file URL or file ID."); return; }
    if ((course.presentations || []).some((p) => p.driveFileId === fid)) {
      setMsg("That Drive file is already in this course.");
      return;
    }
    patchCourse({
      presentations: [...(course.presentations || []), {
        id: fid, title: "Untitled presentation", driveName: "", description: "",
        kind: kindFromText(manualInput), mimeType: "", driveFileId: fid, sizeBytes: null,
        modifiedTime: "", sharedPublicly: false, allowPreview: false, allowDownload: false,
        visibility: "hidden", source: "manual",
      }],
    });
    setManualInput("");
    setMsg("Presentation added as hidden. Set its title and publishing options below, then Save.");
  };

  const removePresentation = (id) => {
    if (!course) return;
    patchCourse({ presentations: (course.presentations || []).filter((p) => p.id !== id) });
  };

  return (
    <div>
      <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
        {courses.map((c, i) => (
          <button
            key={c.id || c.slug || i}
            type="button"
            className="btn"
            aria-pressed={i === index}
            onClick={() => setSel(i)}
            style={{ opacity: i === index ? 1 : 0.7 }}
          >
            {c.title || "Untitled course"} · {(c.presentations || []).length} file{(c.presentations || []).length === 1 ? "" : "s"}
          </button>
        ))}
        <button type="button" className="btn" onClick={addCourse}>Add studio course</button>
      </div>

      {!course ? (
        <p className="sub">No studio courses yet. Add one, then attach presentations from Google Drive — sync imports file metadata only, and every presentation starts hidden until you publish it.</p>
      ) : (
        <>
          <p className="sub">Course</p>
          <Field def={["title", "Course title"]} value={course.title || ""} onChange={(v) => patchCourse({ title: v })} error={errAt("studioCourses", index, "title")} />
          <div className="g2">
            <Field def={["slug", "Slug (URL: /course-studio/<slug>)", undefined, undefined, "Lowercase letters, digits and hyphens. Must be unique."]} value={course.slug || ""} onChange={(v) => patchCourse({ slug: v })} error={errAt("studioCourses", index, "slug")} />
            <Field def={["subtitle", "Subtitle (optional)"]} value={course.subtitle || ""} onChange={(v) => patchCourse({ subtitle: v })} />
          </div>
          <Field def={["description", "Description (optional)", "area"]} value={course.description || ""} onChange={(v) => patchCourse({ description: v })} />
          <div className="g2">
            <Field def={["academicYear", "Academic year (e.g. 2026–2027)"]} value={course.academicYear || ""} onChange={(v) => patchCourse({ academicYear: v })} />
            <Field def={["semester", "Semester"]} value={course.semester || ""} onChange={(v) => patchCourse({ semester: v })} />
            <Field def={["level", "Level / specialty"]} value={course.level || ""} onChange={(v) => patchCourse({ level: v })} />
            <Field def={["institution", "University"]} value={course.institution || ""} onChange={(v) => patchCourse({ institution: v })} />
          </div>
          <Field def={["topics", "Topics (comma separated)", "list"]} value={course.topics || []} onChange={(v) => patchCourse({ topics: v })} />
          <div className="g2">
            <Field def={["visibility", "Course visibility", "select", ["public", "hidden"]]} value={course.visibility || "public"} onChange={(v) => patchCourse({ visibility: v })} />
            <Field def={["featured", "Featured", "checkbox"]} value={Boolean(course.featured)} onChange={(v) => patchCourse({ featured: v })} />
          </div>
          <Field def={["driveFolderId", "Default Drive folder (optional)", undefined, undefined, "Folder URL or ID used when the sync box below is empty."]} value={course.driveFolderId || ""} onChange={(v) => patchCourse({ driveFolderId: v })} />
          {course.lecturingSlug ? <p className="meta">Auto-created draft linked to the lecturing course “{course.lecturingSlug}” — publish its presentations here when ready.</p> : null}

          <p className="sub">Presentations from Google Drive</p>
          <p className="field-help">
            Sync imports metadata (title, kind, size, sharing state) for PDF, Slides and PowerPoint files
            via the official Google Drive API. Binaries are never stored in the site data. New items start
            hidden with preview/download off — nothing becomes public until you set it below and Save. File names like 03-Von-Neumann-vs-Harvard-Architecture.pptx set the order (3) and title ("Von Neumann vs Harvard Architecture") automatically — titles you edit yourself are kept on re-sync.
          </p>
          <div className="g2">
            <Field def={["sync", "Drive folder or file URL / ID"]} value={syncInput} onChange={setSyncInput} />
            <div>
              <label aria-hidden="true">&nbsp;</label>
              <div className="row">
                <button type="button" className="btn" onClick={syncFromDrive} disabled={busy}>{busy ? "Syncing…" : "Sync from Drive"}</button>
              </div>
            </div>
          </div>

          <p className="sub">Add one file manually</p>
          <div className="g2">
            <Field def={["manual", "Drive file URL or ID"]} value={manualInput} onChange={setManualInput} />
            <div>
              <label aria-hidden="true">&nbsp;</label>
              <div className="row">
                <button type="button" className="btn" onClick={addManual}>Add file</button>
              </div>
            </div>
          </div>

          {(course.presentations || []).map((p, pi) => (
            <div key={p.id || pi} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: 14, marginTop: 12 }}>
              <Field def={["ptitle", "Presentation title", undefined, undefined, "Auto-filled from the file name at sync; edit freely — your wording is kept on re-sync."]} value={p.title || ""} onChange={(v) => patchPresentation(p.id, { title: v })} error={errAt("studioCourses", index, "presentations", pi, "title")} />
              <Field def={["pdesc", "Description (optional)", "area"]} value={p.description || ""} onChange={(v) => patchPresentation(p.id, { description: v })} />
              <div className="g2">
                <Field def={["pkind", "Kind", "select", ["pdf", "slides", "pptx", "other"]]} value={p.kind || "other"} onChange={(v) => patchPresentation(p.id, { kind: v })} />
                <Field def={["pvis", "Visibility", "select", ["hidden", "public"], undefined, "Hidden = never listed, previewable or downloadable."]} value={p.visibility || "hidden"} onChange={(v) => patchPresentation(p.id, { visibility: v })} />
              </div>
              <Field def={["porder", "Order (from filename at sync)", "number", undefined, "Numbered files list first in numeric order; blank = unnumbered, listed after them A-Z."]} value={p.order ?? ""} onChange={(v) => patchPresentation(p.id, { order: v === "" || v == null ? null : Number(v) })} />
              <Field def={["fid", "Drive file ID", undefined, undefined, "From the file's Drive URL: /file/d/<this-id>/… Sync fills this automatically."]} value={p.driveFileId || ""} onChange={(v) => patchPresentation(p.id, { driveFileId: v })} />
              <Field def={["prev", "Allow inline preview (needs the file shared in Drive as anyone-with-the-link)", "checkbox"]} value={Boolean(p.allowPreview)} onChange={(v) => patchPresentation(p.id, { allowPreview: v })} />
              <Field def={["dl", "Allow download (the site checks visibility on every request before serving)", "checkbox"]} value={Boolean(p.allowDownload)} onChange={(v) => patchPresentation(p.id, { allowDownload: v })} />
              <Field def={["shared", "In Drive this file is shared as anyone-with-the-link", "checkbox", undefined, "Sync reads this from Drive permissions. Set manually only if true — it enables the embedded preview."]} value={Boolean(p.sharedPublicly)} onChange={(v) => patchPresentation(p.id, { sharedPublicly: v })} />
              <p className="meta">
                {[
                  p.order != null ? `#${String(p.order).padStart(2, "0")}` : "",
                  p.source === "drive-sync" ? "Drive sync" : "Manual",
                  p.driveName && p.driveName !== p.title ? `Drive name: ${p.driveName}` : "",
                  p.sizeBytes ? `${Math.round(p.sizeBytes / 1024)} KB` : "",
                  p.modifiedTime ? `Modified ${String(p.modifiedTime).slice(0, 10)}` : "",
                ].filter(Boolean).join(" · ")}
              </p>
              <div className="row">
                <button type="button" className="btn" onClick={() => removePresentation(p.id)}>Remove presentation</button>
              </div>
            </div>
          ))}
          {!(course.presentations || []).length ? <p className="sub">No presentations yet — sync a Drive folder or add a file manually.</p> : null}

          <div className="row" style={{ marginTop: 16 }}>
            <button type="button" className="btn" onClick={removeCourse}>Delete this course</button>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------------- Site copy & labels (v3) ----------------
 * Every static-page string lives in content.site.copy / content.site.labels
 * and is rendered here generically: scalar fields become inputs, string
 * lists become list editors, nested groups recurse. Nothing about the
 * public pages' wording is hard-coded in the page components any more. */

function humanizeKey(key) {
  return String(key || "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/^./, (ch) => ch.toUpperCase());
}

function CopyFields({ prefix, values, setPath }) {
  const entries = Object.entries(values && typeof values === "object" ? values : {});
  const scalars = entries.filter(([, v]) => typeof v === "string" || typeof v === "number" || typeof v === "boolean");
  const lists = entries.filter(([, v]) => Array.isArray(v));
  const groups = entries.filter(([, v]) => v && typeof v === "object" && !Array.isArray(v));
  const isArea = (key, v) => typeof v === "string" && (v.length > 80 || /Template|Body|Text|Intro|Lede|Note|Caption|Success|Footnote|Placeholder|Message/.test(key));
  return (
    <>
      <div className="g2">
        {scalars.map(([key, v]) => (
          <div key={key} style={isArea(key, v) ? { gridColumn: "1 / -1" } : undefined}>
            <Field
              def={[key, humanizeKey(key), typeof v === "boolean" ? "checkbox" : isArea(key, v) ? "area" : "text"]}
              value={v}
              onChange={setPath([...prefix, key])}
            />
          </div>
        ))}
      </div>
      {lists.map(([key, v]) => (
        <div key={key}>
          <p className="sub" style={{ marginTop: 10 }}>{humanizeKey(key)}</p>
          <StringList items={Array.isArray(v) ? v : []} onChange={setPath([...prefix, key])} noun={humanizeKey(key).toLowerCase()} area />
        </div>
      ))}
      {groups.map(([key, v]) => (
        <div key={key}>
          <p className="sub" style={{ marginTop: 14 }}>{humanizeKey(key)}</p>
          <CopyFields prefix={[...prefix, key]} values={v} setPath={setPath} />
        </div>
      ))}
    </>
  );
}

export function SiteCopyPanel({ site, setPath }) {
  const copy = site?.copy || {};
  const labels = site?.labels || {};
  return (
    <div>
      <p className="meta">
        All static-page wording, templates and taxonomy labels. Template fields support placeholders such as{" "}
        <code>{"{publishedCount}"}</code>, <code>{"{count}"}</code>, <code>{"{year}"}</code>, <code>{"{name}"}</code> and{" "}
        <code>{"{courseCount}"}</code> — they are filled from your records at render time. Save to publish.
      </p>
      <details className="item">
        <summary>Site settings</summary>
        <div className="g2">
          <Field def={["teachingMenuLabel", "Teaching menu label"]} value={site?.teachingMenuLabel || ""} onChange={setPath(["site", "teachingMenuLabel"])} />
          <Field def={["githubProfileUrl", "GitHub profile URL (engineering page + homepage footnote)"]} value={site?.githubProfileUrl || ""} onChange={setPath(["site", "githubProfileUrl"])} />
          <Field def={["engineeringCategoryOrder", "Engineering category order (comma separated)", "list"]} value={site?.engineeringCategoryOrder || []} onChange={setPath(["site", "engineeringCategoryOrder"])} />
          <Field def={["blogCategoryOrder", "Blog category order (comma separated)", "list"]} value={site?.blogCategoryOrder || []} onChange={setPath(["site", "blogCategoryOrder"])} />
        </div>
      </details>
      {Object.entries(copy).map(([section, values]) => (
        <details className="item" key={section}>
          <summary>{humanizeKey(section)} — page copy</summary>
          <CopyFields prefix={["site", "copy", section]} values={values} setPath={setPath} />
        </details>
      ))}
      {Object.entries(labels).map(([group, values]) => (
        <details className="item" key={group}>
          <summary>{humanizeKey(group)} — labels</summary>
          <CopyFields prefix={["site", "labels", group]} values={values} setPath={setPath} />
        </details>
      ))}
    </div>
  );
}

/* ---------------- Bookings & enquiries (approvals) ---------------- */

function fmtSlot(b) {
  if (!b?.slotDate) return "";
  try {
    const instant = zonedTimeToUtc(b.slotDate, b.slotTime || "10:00", b.slotTimezone || "Africa/Algiers");
    return new Intl.DateTimeFormat("en-GB", {
      weekday: "short", day: "numeric", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit", timeZone: b.slotTimezone || "Africa/Algiers",
    }).format(instant);
  } catch { return `${b.slotDate} ${b.slotTime || ""}`; }
}

export function BookingsPanel({ setMsg }) {
  const [bookings, setBookings] = useState([]);
  const [calendarConfigured, setCalendarConfigured] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const r = await adminFetch("/api/bookings", { cache: "no-store" }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (r?.ok) {
      setBookings(Array.isArray(j.bookings) ? j.bookings : []);
      setCalendarConfigured(Boolean(j.calendarConfigured));
    } else if (setMsg) setMsg({ e: true, t: j.error || "Could not load booking requests." });
    setLoaded(true);
  }, [setMsg]);

  useEffect(() => { load(); }, [load]);

  async function act(id, action) {
    setBusyId(id);
    if (setMsg) setMsg(null);
    const r = await adminFetch("/api/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusyId("");
    if (r?.ok) {
      if (setMsg) setMsg({ t: action === "approve" ? "Approved — the requester is confirmed pending your email, and the call is on its way to your calendar." : "Request rejected — the slot is open again." });
      await load();
    } else if (setMsg) setMsg({ e: true, t: j.error || "That action failed." });
  }

  const pending = bookings.filter((b) => b.status === "new");
  const history = bookings.filter((b) => b.status !== "new");

  const card = (b) => (
    <div key={b.id} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "14px 16px", marginBottom: 12, background: "var(--surface)" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "baseline" }}>
        <b>{b.name}</b>
        <span className="meta">{b.ref}</span>
        <span className="meta" style={{ marginLeft: "auto" }}>
          {b.status === "new" ? "Waiting for approval" : b.status === "approved" ? "Approved" : "Rejected"}
        </span>
      </div>
      <p className="meta" style={{ marginTop: 6 }}>
        <a href={`mailto:${b.email}`}>{b.email}</a>
        {b.organisation ? ` · ${b.organisation}` : ""} · {b.serviceLabel || b.serviceKey}
        {" · "}{b.mode === "call" ? `Call${b.slotDate ? ` — ${fmtSlot(b)}` : ""}` : "Email reply (within a week)"}
      </p>
      {b.message && <p style={{ whiteSpace: "pre-wrap", margin: "8px 0 0" }}>{b.message}</p>}
      {b.mode === "call" && b.status === "approved" && (
        <p className="meta" style={{ marginTop: 8 }}>
          {b.calendarStatus === "synced" && b.calendarHtmlLink
            ? <>Added to your Google Calendar. <a href={b.calendarHtmlLink} target="_blank" rel="noopener noreferrer">Open the event ↗</a></>
            : b.calendarStatus === "sync-error"
              ? <>Calendar sync failed{b.calendarError ? ` (${b.calendarError})` : ""}. </>
              : <>Calendar API not configured — </>}
          {b.calendarStatus !== "synced" && b.calendarHtmlLink
            ? <a href={b.calendarHtmlLink} target="_blank" rel="noopener noreferrer">Open the event ↗</a>
            : b.calendarTemplateUrl
              ? <a href={b.calendarTemplateUrl} target="_blank" rel="noopener noreferrer">Add to Google Calendar ↗</a>
              : null}
        </p>
      )}
      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
        <button type="button" className="btn" disabled={busyId === b.id || b.status === "approved"} onClick={() => act(b.id, "approve")}>
          {b.mode === "call" ? "Approve & add to calendar" : "Mark replied"}
        </button>
        <button type="button" className="btn d" disabled={busyId === b.id || b.status === "rejected"} onClick={() => act(b.id, "reject")}>
          Reject
        </button>
        <span className="meta" style={{ marginLeft: "auto", alignSelf: "center" }}>
          {new Date(b.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
        </span>
      </div>
    </div>
  );

  return (
    <div>
      <p className="sub">Call requests &amp; email enquiries</p>
      <p style={{ color: "var(--muted)", maxWidth: "72ch" }}>
        Visitors pick a service and a reply method on the contact page. Call requests hold the
        chosen open date (publish dates under Site Content → Open Dates for Calls) until you act.
        Approving a call adds it to your main Google Calendar automatically when the Calendar API
        credentials are configured{calendarConfigured ? "" : " — until then, use the “Add to Google Calendar” link on the approved request"}.
      </p>
      {loaded && bookings.length === 0 && (
        <p style={{ color: "var(--muted)" }}>No requests yet. New enquiries and call requests from the contact page will appear here.</p>
      )}
      {pending.length > 0 && (
        <>
          <p className="sub" style={{ marginTop: 16 }}>Waiting for approval ({pending.length})</p>
          {pending.map(card)}
        </>
      )}
      {history.length > 0 && (
        <>
          <p className="sub" style={{ marginTop: 16 }}>History</p>
          {history.map(card)}
        </>
      )}
    </div>
  );
}
