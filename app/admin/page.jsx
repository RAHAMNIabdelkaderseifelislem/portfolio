"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Field, TupleList, ObjList } from "../../components/admin/fields";
import { BLANK, FIELDS, TITLE } from "../../components/admin/defs";
import { BlogPanel, FilesPanel, MediaPanel, BackupsPanel } from "../../components/admin/panels";

/* ---------- admin workspace (server-session authenticated) ----------
   The password is sent once to POST /api/auth/login; afterwards the browser
   holds only an HttpOnly session cookie. No credential is stored client-side. */

const TABS = [
  ["overview", "Overview"], ["profile", "Profile"], ["stats", "Statistics"],
  ["papers", "Publications"], ["researchProjects", "Research Projects"],
  ["projects", "Engineering Projects"], ["experience", "Experience"],
  ["certificates", "Certifications"], ["blog", "Blog"], ["courses", "Lecturing"],
  ["skills", "Skills"], ["timeline", "Timeline"], ["contact", "Contact"],
  ["cv", "CV & Documents"], ["media", "Media Library"], ["seo", "SEO"],
  ["backups", "Backups & Revisions"], ["raw", "Advanced JSON"],
];
const DRAFT = "adm-draft";
const strip = (c) => { const { assets, ...rest } = c || {}; return rest; };
const adminFetch = (url, init = {}) =>
  fetch(url, { ...init, headers: { "x-admin-request": "1", ...(init.headers || {}) } });

export default function Admin() {
  const [checking, setChecking] = useState(true);
  const [authed, setAuthed] = useState(false);
  const [password, setPassword] = useState("");
  const [c, setC] = useState(null);
  const [tab, setTab] = useState("overview");
  const [msg, setMsg] = useState(null);
  const [raw, setRaw] = useState("");
  const [dirty, setDirty] = useState(false);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;

  const loadContent = useCallback(async () => {
    const r = await fetch("/api/content", { cache: "no-store" });
    if (!r.ok) throw new Error("Could not load content.");
    const data = await r.json();
    if (Array.isArray(data.capabilities)) data.skills = data.capabilities;
    if (!data.seo || typeof data.seo !== "object") data.seo = {};
    setC(data);
    return data;
  }, []);

  // Session check on mount: the HttpOnly cookie decides, never stored JS state.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const s = await (await fetch("/api/auth/session", { cache: "no-store" })).json().catch(() => ({ ok: false }));
        if (s.ok && alive) {
          await loadContent();
          try { const d = localStorage.getItem(DRAFT); if (d) setDraft(JSON.parse(d)); } catch { /* ignore */ }
          setAuthed(true);
        }
      } catch { /* stay logged out */ }
      if (alive) setChecking(false);
    })();
    const warn = (e) => { if (dirtyRef.current) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => { alive = false; window.removeEventListener("beforeunload", warn); };
  }, [loadContent]);

  // Keep unsaved work in this browser so a refresh or crash never loses it.
  useEffect(() => { if (dirty && c) { try { localStorage.setItem(DRAFT, JSON.stringify(strip(c))); } catch { /* quota */ } } }, [dirty, c]);

  async function login() {
    setMsg(null);
    try {
      const r = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg({ e: true, t: j.error || "Login failed." }); return; }
      setPassword("");
      await loadContent();
      try { const d = localStorage.getItem(DRAFT); if (d) setDraft(JSON.parse(d)); } catch { /* ignore */ }
      setAuthed(true);
      setMsg({ t: "Signed in." });
    } catch { setMsg({ e: true, t: "Could not reach the server. Is the site deployed?" }); }
  }

  async function logout() {
    if (dirty && !confirm("You have unsaved changes. Sign out anyway? (They remain as a local draft.)")) return;
    await adminFetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    localStorage.removeItem(DRAFT);
    setAuthed(false); setC(null); setDirty(false); setDraft(null);
  }

  const set = (k) => (v) => { setC((p) => ({ ...p, [k]: v })); setDirty(true); };
  const setIn = (k, sub) => (v) => { setC((p) => ({ ...p, [k]: { ...(p[k] || {}), [sub]: v } })); setDirty(true); };

  async function save(obj = c) {
    setSaving(true); setMsg(null);
    try {
      const r = await adminFetch("/api/content", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(strip(obj)) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setDirty(false);
        try { localStorage.removeItem(DRAFT); } catch { /* ignore */ }
        setMsg({ t: "Saved. The public site reflects the change on next load." });
        await loadContent().catch(() => null);
      } else if (j.errors?.length) setMsg({ e: true, t: `Could not save — ${j.errors.join(" ")}` });
      else setMsg({ e: true, t: j.error || "Save failed." });
    } catch { setMsg({ e: true, t: "Save failed. Check your connection." }); }
    setSaving(false);
  }

  function exportJson() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(strip(c), null, 2)], { type: "application/json" }));
    a.download = "content.json"; a.click();
    URL.revokeObjectURL(a.href);
  }
  function applyRaw(parsed) {
    setC((p) => ({ ...parsed, assets: p.assets, seo: parsed.seo || p.seo || {} }));
    setDirty(true);
    setMsg({ t: "Applied. Press Save to publish (validation runs on save)." });
  }
  async function importFile(e) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    try { applyRaw(JSON.parse(await f.text())); }
    catch { setMsg({ e: true, t: "That file is not valid JSON." }); }
  }
  function syncStats() {
    const next = (c.stats || []).map((s) =>
      /paper|publication/i.test(s.label) ? { ...s, value: String((c.papers || []).length) }
      : /lecturing|teaching|course/i.test(s.label) ? { ...s, value: String((c.courses || []).length) }
      : s);
    set("stats")(next);
    setMsg({ t: "Updated the publication and lecturing counts from your lists. Press Save to publish." });
  }
  async function reloadAssets() {
    const data = await loadContent().catch(() => null);
    if (data) setC((prev) => ({ ...prev, assets: data.assets }));
  }

  if (checking) return <div className="login-wrap"><p className="meta">Checking session…</p></div>;

  if (!authed) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <p className="annotation" style={{ marginBottom: 10 }}>Admin workspace</p>
          <h1 style={{ fontSize: "1.7rem" }}>Sign in</h1>
          <p className="mute" style={{ fontSize: 15, marginTop: 8 }}>
            Server-side authentication: your password is checked on the server and exchanged for an
            HttpOnly session cookie. Nothing credential-bearing is stored in this browser.
          </p>
          <label htmlFor="pw">Password</label>
          <input
            id="pw" type="password" value={password} autoComplete="current-password" autoFocus
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && password && login()}
          />
          <div className="row">
            <button type="button" className="btn p" onClick={login} disabled={!password}>Sign in</button>
          </div>
          {msg && <div className={`msg ${msg.e ? "e" : "s"}`} role="alert">{msg.t}</div>}
          <p className="kbd-hint">Requires ADMIN_PASSWORD on the server. Maps to /api/auth/login.</p>
        </div>
      </div>
    );
  }

  const cv = c.cv || {};
  const ct = c.contact || {};
  const pr = c.profile || {};
  const seo = c.seo || {};
  const counts = [
    ["papers", (c.papers || []).length, "Publications"],
    ["projects", (c.projects || []).length, "Engineering projects"],
    ["articles", (c.articles || []).length, "Articles (incl. drafts)"],
    ["researchProjects", (c.researchProjects || []).length, "Research projects"],
    ["courses", (c.courses || []).length, "Lecturing assignments"],
    ["experience", (c.experience || []).length, "Experience records"],
    ["certificates", (c.certificates || []).length, "Certificates"],
    ["skills", (c.capabilities || []).length, "Skill areas"],
    ["timeline", (c.evolution || []).length, "Timeline entries"],
    ["stats", (c.stats || []).length, "Statistics"],
  ];

  const objList = (kind, noun) => (
    <ObjList kind={kind} noun={noun} items={c[kind] || []} onChange={set(kind)} blank={BLANK[kind]} fields={FIELDS[kind]} titleOf={TITLE[kind]} />
  );

  return (
    <div className="ad">
      <p className="annotation" style={{ marginBottom: 8 }}>Admin workspace</p>
      <h1>Portfolio dashboard</h1>
      <p className="mute" style={{ marginTop: 6 }}>
        Edit anything, then press Save. <a href="/" target="_blank" rel="noreferrer">Open site ↗</a>
        {dirty ? <span style={{ color: "var(--annotation-text)" }}> · unsaved changes</span> : " · all saved"}
      </p>
      {draft && (
        <div className="msg">
          Unsaved edits from an earlier session were found in this browser.{" "}
          <button type="button" className="btn" onClick={() => { setC((p) => ({ ...draft, assets: p.assets })); setDirty(true); setDraft(null); }}>Restore</button>{" "}
          <button type="button" className="btn d" onClick={() => { localStorage.removeItem(DRAFT); setDraft(null); }}>Discard</button>
        </div>
      )}
      <div className="tabs" role="tablist" aria-label="Admin sections">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => { setTab(k); if (k === "raw") setRaw(JSON.stringify(strip(c), null, 2)); }}>{l}</button>
        ))}
      </div>
      {msg && <div className={`msg ${msg.e ? "e" : "s"}`} role="alert">{msg.t}</div>}

      {tab === "overview" && (
        <div>
          <p className="mute">What is on the site right now. Click a card to edit it. New publication, project, article or certificate? Open its tab, add it, press Save.</p>
          <div className="grid" style={{ marginTop: 14 }}>{counts.map(([k, n, l]) => (<button key={l} type="button" className="ovc" onClick={() => setTab(k)}><b>{n}</b>{l}</button>))}</div>
          <p className="meta" style={{ marginTop: 18 }}>
            Security: HttpOnly server session · drafts are never public · every Save snapshots a revision
            (Backups &amp; Revisions tab) · schema v{c.schemaVersion || 2}.
          </p>
        </div>
      )}

      {tab === "profile" && (
        <div>
          <div className="g2">
            <Field def={["n", "Full name"]} value={pr.name} onChange={setIn("profile", "name")} />
            <Field def={["s", "Short name (navigation bar)"]} value={pr.shortName} onChange={setIn("profile", "shortName")} />
          </div>
          <Field def={["k", "Line above the headline"]} value={pr.kicker} onChange={setIn("profile", "kicker")} />
          <Field def={["h", "Headline", "area"]} value={pr.headline} onChange={setIn("profile", "headline")} />
          <Field def={["i", "Intro", "area"]} value={pr.intro} onChange={setIn("profile", "intro")} />
          <Field def={["rf", "Research focus", "area"]} value={pr.researchFocus} onChange={setIn("profile", "researchFocus")} />
          <Field def={["ra", "Research areas", "area"]} value={pr.researchAreas} onChange={setIn("profile", "researchAreas")} />
          <Field def={["p", "About paragraphs", "strings", { noun: "paragraph", area: true }]} value={pr.aboutParagraphs} onChange={setIn("profile", "aboutParagraphs")} />
        </div>
      )}

      {tab === "stats" && (
        <div>
          <div className="row"><button type="button" className="btn" onClick={syncStats}>Set publication and lecturing counts from my lists</button></div>
          {objList("stats", "stat")}
        </div>
      )}

      {tab === "papers" && (
        <div>
          <p className="meta">Status is Honest by record: published / accepted / in-press / preprint / submitted / in-progress. Slugs must be unique. “Hidden” removes a record from every public page and the sitemap.</p>
          {objList("papers", "publication")}
        </div>
      )}

      {tab === "researchProjects" && objList("researchProjects", "research project")}

      {tab === "projects" && (
        <div>
          <p className="meta">
            Public <b>open-source</b> projects need a GitHub URL <i>and</i> a deployment URL to save — or an
            explicit non-deployed exception reason. Never invent links; confidential work stays describable
            by architecture and results alone.
          </p>
          {objList("projects", "project")}
        </div>
      )}

      {tab === "experience" && objList("experience", "experience record")}
      {tab === "certificates" && objList("certificates", "certificate")}
      {tab === "blog" && <BlogPanel items={c.articles || []} onChange={set("articles")} />}
      {tab === "courses" && objList("courses", "course")}

      {tab === "skills" && (
        <div>
          <TupleList items={c.capabilities || []} onChange={set("capabilities")} labels={["Area", "Skills (comma separated text)"]} noun="skill area" />
        </div>
      )}

      {tab === "timeline" && (
        <div>
          <Field def={["r", "Center of the research map"]} value={pr.researchRoot} onChange={setIn("profile", "researchRoot")} />
          <p className="sub">Research map</p>
          {objList("researchMap", "map entry")}
          <p className="sub">Research evolution (timeline)</p>
          {objList("evolution", "timeline entry")}
        </div>
      )}

      {tab === "contact" && (
        <div>
          <div className="g2">
            <Field def={["a", "Academic email"]} value={ct.academicEmail} onChange={setIn("contact", "academicEmail")} />
            <Field def={["p", "Professional email"]} value={ct.professionalEmail} onChange={setIn("contact", "professionalEmail")} />
            <Field def={["w", "WhatsApp number (digits, with country code)"]} value={ct.whatsapp} onChange={setIn("contact", "whatsapp")} />
          </div>
          <p className="sub">Profile links</p>
          <TupleList items={ct.links || []} onChange={setIn("contact", "links")} labels={["Name", "URL (https://…)", "Short description"]} noun="link" />
          <p className="sub">WhatsApp buttons (complementary professional activities)</p>
          <TupleList items={ct.services || []} onChange={setIn("contact", "services")} labels={["Button text", "Phrase in the message (…interested in your service: X)"]} noun="button" area={false} />
        </div>
      )}

      {tab === "cv" && (
        <div>
          <Field def={["h", "CV headline"]} value={cv.headline} onChange={setIn("cv", "headline")} />
          <Field def={["e", "Experience lines", "strings", { noun: "line" }]} value={cv.experience} onChange={setIn("cv", "experience")} />
          <Field def={["d", "Education", "strings", { noun: "degree" }]} value={cv.education} onChange={setIn("cv", "education")} />
          <Field def={["c", "Certifications & achievements (legacy list)", "strings", { noun: "certification" }]} value={cv.certifications} onChange={setIn("cv", "certifications")} />
          <Field def={["f", "Fallback PDF file name in public/ (only used if no resume is uploaded)"]} value={cv.file} onChange={setIn("cv", "file")} />
          <p className="sub">Photo &amp; resume uploads</p>
          <FilesPanel content={c} reloadAssets={reloadAssets} setMsg={setMsg} />
        </div>
      )}

      {tab === "media" && <MediaPanel content={c} certificates={c.certificates || []} reloadAssets={reloadAssets} setMsg={setMsg} />}

      {tab === "seo" && (
        <div>
          <p className="meta">
            Canonical domain is fixed to <b>https://aekrahmani.netlify.app</b> (override with NEXT_PUBLIC_SITE_URL).
            Per-page titles, Open Graph, JSON-LD, sitemap and RSS are generated from these records; drafts and
            hidden items are excluded everywhere. The fields below override the homepage title/description only.
          </p>
          <Field def={["t", "Homepage title (optional override)"]} value={seo.title} onChange={setIn("seo", "title")} />
          <Field def={["d", "Homepage meta description (optional override)", "area"]} value={seo.description} onChange={setIn("seo", "description")} />
          <dl className="spec" style={{ marginTop: 20 }}>
            <div className="spec-row"><dt>Sitemap</dt><dd>/sitemap.xml — static pages + published articles, visible publications and projects</dd></div>
            <div className="spec-row"><dt>Robots</dt><dd>/robots.txt — /admin and /api/ disallowed; drafts noindex + 404</dd></div>
            <div className="spec-row"><dt>RSS</dt><dd>/rss.xml — published articles only</dd></div>
            <div className="spec-row"><dt>Structured data</dt><dd>Person, ScholarlyArticle, Article, BreadcrumbList, SoftwareApplication</dd></div>
          </dl>
        </div>
      )}

      {tab === "backups" && <BackupsPanel setMsg={setMsg} reloadContent={async () => { await loadContent(); setDirty(false); }} />}

      {tab === "raw" && (
        <div>
          <p className="mute">Advanced: the whole site as JSON (schema v2). Apply validates on Save; Import reads a file.</p>
          <textarea style={{ minHeight: 420, fontFamily: "var(--mono)", fontSize: 13 }} value={raw} onChange={(e) => setRaw(e.target.value)} aria-label="Raw JSON" />
          <div className="row">
            <button type="button" className="btn" onClick={() => { try { applyRaw(JSON.parse(raw)); } catch { setMsg({ e: true, t: "That is not valid JSON." }); } }}>Apply JSON</button>
            <label htmlFor="import-json" className="btn" style={{ display: "inline-block", textTransform: "uppercase" }}>Import JSON file</label>
            <input id="import-json" type="file" accept="application/json,.json" onChange={importFile} className="sr-only" />
          </div>
        </div>
      )}

      <div className="bar">
        <button type="button" className="btn p" onClick={() => save()} disabled={saving}>{saving ? "Saving…" : `Save${dirty ? " *" : ""}`}</button>
        <button type="button" className="btn" onClick={exportJson}>Export JSON</button>
        <button
          type="button" className="btn d"
          onClick={async () => {
            if (!confirm("Discard all admin edits and return to the built-in data (data/content.json)? A revision snapshot is NOT created by reset — export first if unsure.")) return;
            const r = await adminFetch("/api/content", { method: "DELETE" });
            if (r.ok) { await loadContent(); setDirty(false); localStorage.removeItem(DRAFT); setMsg({ t: "Reset to built-in data." }); }
            else setMsg({ e: true, t: (await r.json().catch(() => ({}))).error || "Reset failed." });
          }}
        >
          Reset to built-in
        </button>
        <button type="button" className="btn" onClick={logout}>Sign out</button>
        <span className="kbd-hint">{dirty ? "Unsaved changes — a draft copy is kept in this browser." : "All changes saved."}</span>
      </div>
    </div>
  );
}
