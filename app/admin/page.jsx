"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Field, TupleList, ObjList } from "../../components/admin/fields";
import { BLANK, FIELDS, TITLE } from "../../components/admin/defs";
import { BlogPanel, FilesPanel, MediaPanel, BackupsPanel, StudioPanel, SiteCopyPanel, BookingsPanel } from "../../components/admin/panels";
import { RahmaniMark } from "../../components/Brand";
import { PUBLIC_THEME_VARIANTS, normalizeThemeChoice } from "../../lib/themes";
import "./admin.css"; // admin-only styles (kept out of the public CSS bundle)

/* ---------- admin workspace (server-session authenticated) ----------
   The password is sent once to POST /api/auth/login; afterwards the browser
   holds only an HttpOnly session cookie. No credential is stored client-side.

   Layout: grouped sidebar (collapsible, mobile drawer) + topbar + content
   column. The shell carries its own admin token set with an optional admin
   light/dark mode, so the public visitor theme never restyles this tool. */

const NAV_GROUPS = [
  ["Dashboard", [["overview", "Overview"], ["stats", "Statistics"]]],
  ["Content", [
    ["profile", "Profile"], ["papers", "Publications"], ["researchProjects", "Research Projects"],
    ["projects", "Engineering Projects"], ["experience", "Experience"], ["certificates", "Certifications"],
    ["blog", "Blog"], ["courses", "Lecturing"], ["studio", "Course Studio"], ["skills", "Skills"], ["timeline", "Timeline"], ["contact", "Contact"],
  ]],
  ["Site Content", [["navigation", "Navigation & Footer"], ["services", "Services, Steps & Testimonials"], ["availability", "Open Dates for Calls"], ["sitecopy", "Page Copy & Labels"]]],
  ["Bookings", [["bookings", "Requests & Approvals"]]],
  ["Configuration", [["cv", "CV & Documents"], ["media", "Media Library"], ["seo", "SEO"], ["appearance", "Appearance"]]],
  ["System", [["backups", "Backups & Revisions"], ["raw", "Advanced JSON"], ["security", "Security / Session"]]],
];
const SECTION_META = {
  overview: ["Overview", "What is on the site right now, computed from the records themselves. Click a card or a recent item to edit it."],
  stats: ["Statistics", "The numbers shown in the homepage statistics strip. Publication and lecturing counts can be synced from your lists."],
  profile: ["Profile", "Identity, headline and the paragraphs behind the homepage."],
  papers: ["Publications", "Status is honest by record: published / accepted / in-press / preprint / submitted / in-progress. Slugs must be unique. “Hidden” removes a record from every public page and the sitemap."],
  researchProjects: ["Research Projects", "The research programme entries shown on the Research page."],
  projects: ["Engineering Projects", "Public open-source projects need a GitHub URL and a deployment URL to save — or an explicit non-deployed exception reason. Never invent links; confidential work stays describable by architecture and results alone."],
  experience: ["Experience", "Roles and engagements, in display order (use the ↑ ↓ buttons to reorder)."],
  certificates: ["Certifications", "Credentials, with per-certificate media managed in Media Library."],
  blog: ["Blog", "Articles. Drafts are never public; publishing requires a title, content and a publication date (enforced at Save)."],
  courses: ["Lecturing", "University lecturing assignments, grouped by year and semester on the public page."],
  studio: ["Course Studio", "Personal teaching portfolio: studio courses and their presentations (PDF / Slides / PowerPoint). Sync metadata from Google Drive or add files by ID; presentations start hidden and nothing is public until you set it. Preview/download rules are enforced server-side."],
  skills: ["Skills", "Capability areas with their skill lists."],
  timeline: ["Timeline", "The research map centre and the research-evolution timeline."],
  contact: ["Contact", "Public contact addresses, profile links, WhatsApp buttons, inquiry types and the optional booking link."],
  navigation: ["Navigation & Footer", "Header, Teaching dropdown, footer and /services evidence links — plus the homepage pathway cards. Reorder with ↑ ↓."],
  services: ["Services, Steps & Testimonials", "The /services tracks, how-engagements-start steps, and proof quotes shown on the homepage and /services. Testimonials render only when at least one is visible."],
  availability: ["Open Dates for Calls", "The dates and times visitors can pick when booking a call on the contact page. Blank services = open for every service; past dates drop out automatically. Publish changes with the main Save button."],
  bookings: ["Requests & Approvals", "Enquiries and call requests from the contact page. Approving a call adds it to your Google Calendar (automatically once the Calendar API env vars are set, otherwise via the one-click link); rejecting frees the slot."],
  sitecopy: ["Page Copy & Labels", "Every static-page string, template and taxonomy label (home, research, engineering, experience, credentials, blog, publications, course studio, lecturing, services, contact, header/footer)."],
  cv: ["CV & Documents", "CV text blocks plus the uploaded portrait and résumé PDF."],
  media: ["Media Library", "Uploaded images and PDFs, validated server-side by content, never by file name."],
  seo: ["SEO", "Search and sharing behaviour is generated from these records; the fields below override the homepage title/description only."],
  appearance: ["Appearance", "The five public themes. Choose the default for first-time visitors; returning visitors keep the theme they picked themselves. This panel does not change the admin appearance."],
  backups: ["Backups & Revisions", "Named snapshots plus the automatic revision taken before every save."],
  raw: ["Advanced JSON", "The whole site as JSON (schema v4). Apply validates on Save; Import reads a file."],
  security: ["Security / Session", "How this workspace is authenticated and what the server currently holds."],
};
const DRAFT = "adm-draft";
const ADMIN_MODE_KEY = "admin-appearance";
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
  const [issues, setIssues] = useState([]);
  const [raw, setRaw] = useState("");
  const [dirty, setDirty] = useState(false);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [closedGroups, setClosedGroups] = useState({});
  const [adminMode, setAdminMode] = useState("dark");
  useEffect(() => {
    try {
      const m = localStorage.getItem(ADMIN_MODE_KEY);
      if (m === "light" || m === "dark") setAdminMode(m);
    } catch { /* default dark */ }
  }, []);
  const [sessionInfo, setSessionInfo] = useState(null);
  const [activity, setActivity] = useState(null);
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;

  const toggleAdminMode = () => {
    setAdminMode((m) => {
      const next = m === "dark" ? "light" : "dark";
      try { localStorage.setItem(ADMIN_MODE_KEY, next); } catch { /* ignore */ }
      return next;
    });
  };

  const loadContent = useCallback(async () => {
    const r = await fetch("/api/content", { cache: "no-store" });
    if (!r.ok) throw new Error("Could not load content.");
    const data = await r.json();
    if (Array.isArray(data.capabilities)) data.skills = data.capabilities;
    if (!data.seo || typeof data.seo !== "object") data.seo = {};
    if (!data.site || typeof data.site !== "object") data.site = { copy: {}, labels: {} };
    setC(data);
    return data;
  }, []);

  const loadSessionInfo = useCallback(async () => {
    try {
      const s = await (await fetch("/api/auth/session", { cache: "no-store" })).json();
      setSessionInfo(s);
    } catch { setSessionInfo(null); }
  }, []);

  const loadActivity = useCallback(async () => {
    try {
      const r = await fetch("/api/backups", { cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        const all = [...(j.backups || []), ...(j.revisions || [])]
          .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
          .slice(0, 4);
        setActivity(all);
      }
    } catch { /* activity panel simply stays empty */ }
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
          loadSessionInfo();
        }
      } catch { /* stay logged out */ }
      if (alive) setChecking(false);
    })();
    const warn = (e) => { if (dirtyRef.current) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => { alive = false; window.removeEventListener("beforeunload", warn); };
  }, [loadContent, loadSessionInfo]);

  useEffect(() => { if (authed && tab === "overview") loadActivity(); }, [authed, tab, loadActivity]);
  useEffect(() => { if (authed && tab === "security") loadSessionInfo(); }, [authed, tab, loadSessionInfo]);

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
      loadSessionInfo();
      setMsg({ t: "Signed in." });
    } catch { setMsg({ e: true, t: "Could not reach the server. Is the site deployed?" }); }
  }

  async function logout() {
    if (dirty && !confirm("You have unsaved changes. Sign out anyway? (They remain as a local draft.)")) return;
    await adminFetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    localStorage.removeItem(DRAFT);
    setAuthed(false); setC(null); setDirty(false); setDraft(null); setIssues([]);
  }

  const set = (k) => (v) => { setC((p) => ({ ...p, [k]: v })); setDirty(true); };
  const setIn = (k, sub) => (v) => { setC((p) => ({ ...p, [k]: { ...(p[k] || {}), [sub]: v } })); setDirty(true); };
  // Deep setter for nested admin-managed settings (site.copy.*, site.labels.*).
  const setDeep = (obj, path, value) => {
    if (!path.length) return value;
    const [head, ...rest] = path;
    const base = obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {};
    return { ...base, [head]: setDeep(base[head], rest, value) };
  };
  const setPath = (path) => (v) => { setC((p) => setDeep(p || {}, path, v)); setDirty(true); };

  async function save(obj = c) {
    setSaving(true); setMsg(null);
    try {
      const r = await adminFetch("/api/content", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(strip(obj)) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setDirty(false);
        setIssues([]);
        try { localStorage.removeItem(DRAFT); } catch { /* ignore */ }
        setMsg({ t: "Saved. The public site reflects the change on next load." });
        await loadContent().catch(() => null);
      } else if (j.issues?.length) {
        setIssues(j.issues);
        setMsg({ e: true, t: `Could not save — ${j.issues.length} problem${j.issues.length === 1 ? "" : "s"} to fix (shown next to the fields).` });
      } else if (j.errors?.length) setMsg({ e: true, t: `Could not save — ${j.errors.join(" ")}` });
      else setMsg({ e: true, t: j.error || "Save failed." });
    } catch { setMsg({ e: true, t: "Save failed. Check your connection." }); }
    setSaving(false);
  }

  async function discardChanges() {
    if (!dirty) return;
    if (!confirm("Discard all unsaved edits and reload the saved content? A local draft copy also exists — it will be removed.")) return;
    try { localStorage.removeItem(DRAFT); } catch { /* ignore */ }
    setDraft(null);
    setIssues([]);
    await loadContent().catch(() => null);
    setDirty(false);
    setMsg({ t: "Unsaved edits discarded. Showing the saved content." });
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

  function goTab(k) {
    setTab(k);
    setSidebarOpen(false);
    if (k === "raw") setRaw(JSON.stringify(strip(c), null, 2));
  }

  // Field-level validation errors from the last failed save.
  const colIssues = (kind) => (issues || [])
    .filter((i) => i.path?.[0] === kind && typeof i.path[1] === "number")
    .map((i) => ({ index: i.path[1], field: String(i.path[2] || ""), message: i.message }));
  const ferr = (obj, field) => (issues || []).find((i) => i.path?.[0] === obj && i.path?.[1] === field)?.message;

  const shellProps = { className: "ad-shell", "data-admin-mode": adminMode, suppressHydrationWarning: true };

  if (checking) {
    return (
      <div {...shellProps}>
        <div className="ad-login"><p className="meta" role="status">Checking session…</p></div>
      </div>
    );
  }

  if (!authed) {
    return (
      <div {...shellProps}>
        <div className="ad-login">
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
                <button type="button" className="btn" onClick={toggleAdminMode} aria-pressed={adminMode === "light"}>
                  Admin appearance: {adminMode === "dark" ? "Dark" : "Light"}
                </button>
              </div>
              {msg && <div className={`msg ${msg.e ? "e" : "s"}`} role="alert">{msg.t}</div>}
              <p className="kbd-hint">Requires ADMIN_PASSWORD on the server. Maps to /api/auth/login.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const cv = c.cv || {};
  const ct = c.contact || {};
  const pr = c.profile || {};
  const seo = c.seo || {};
  const coll = (k) => (Array.isArray(c[k]) ? c[k] : []);
  const publishedPapers = coll("papers").filter((p) => !p.status || p.status === "published").length;
  const draftArticles = coll("articles").filter((a) => (a.status || "draft") === "draft");
  const statCards = [
    ["papers", coll("papers").length, "Publications", `${publishedPapers} published`],
    ["researchProjects", coll("researchProjects").length, "Research projects", "Research programme"],
    ["projects", coll("projects").length, "Engineering projects", `${coll("projects").filter((p) => p.category === "open-source").length} open source`],
    ["blog", coll("articles").length, "Articles", `${coll("articles").length - draftArticles.length} published · ${draftArticles.length} draft${draftArticles.length === 1 ? "" : "s"}`],
    ["courses", coll("courses").length, "Lecturing assignments", `${new Set(coll("courses").map((x) => x.institution).filter(Boolean)).size} institutions`],
    ["certificates", coll("certificates").length, "Certifications", "Credentials on record"],
    ["experience", coll("experience").length, "Experience records", "Roles & engagements"],
    ["skills", coll("capabilities").length, "Skill areas", "Capability groups"],
  ];
  const recentPool = [
    ...coll("papers").map((x) => ({ tab: "papers", label: x.title || x.slug, when: x.updatedAt || x.createdAt })),
    ...coll("projects").map((x) => ({ tab: "projects", label: x.name || x.slug, when: x.updatedAt || x.createdAt })),
    ...coll("articles").map((x) => ({ tab: "blog", label: x.title || x.slug, when: x.updatedAt || x.createdAt })),
    ...coll("researchProjects").map((x) => ({ tab: "researchProjects", label: x.title || x.slug, when: x.updatedAt || x.createdAt })),
    ...coll("certificates").map((x) => ({ tab: "certificates", label: x.title || x.slug, when: x.updatedAt || x.createdAt })),
    ...coll("experience").map((x) => ({ tab: "experience", label: x.role ? `${x.role} — ${x.org || ""}` : x.org, when: x.updatedAt || x.createdAt })),
    ...coll("courses").map((x) => ({ tab: "courses", label: x.title || x.slug, when: x.updatedAt || x.createdAt })),
  ].filter((x) => x.label && x.when && !Number.isNaN(Date.parse(x.when)))
    .sort((a, b) => Date.parse(b.when) - Date.parse(a.when)).slice(0, 6);
  const attention = [
    ...draftArticles.map((a) => ({ tab: "blog", text: `Draft article: “${a.title || "(untitled)"}” is not public yet.` })),
    ...coll("papers").filter((p) => p.status && p.status !== "published").slice(0, 3)
      .map((p) => ({ tab: "papers", text: `Publication not yet published: “${p.title || p.slug}” (${p.status}).` })),
    ...coll("projects").filter((p) => p.category === "open-source" && (p.visibility ?? "public") === "public" && !String(p.nonDeployedException || "").trim() && (!p.githubUrl || !p.deploymentUrl))
      .map((p) => ({ tab: "projects", text: `Open-source project missing links: “${p.name || p.slug}”.` })),
  ];
  const hiddenCount = ["papers", "projects", "articles", "certificates", "researchProjects", "courses", "experience", "navigationItems", "serviceTracks", "testimonials", "inquiryTypes", "engagementSteps", "researchQuestions", "engineeringSteps", "speakingTopics", "pathwayCards", "availabilitySlots"]
    .reduce((n, k) => n + coll(k).filter((x) => x.visibility === "hidden").length, 0);
  if (hiddenCount > 0) attention.push({ tab: "overview", text: `${hiddenCount} hidden record${hiddenCount === 1 ? "" : "s"} excluded from the public site.` });
  const completeness = [
    ["Full name", Boolean(pr.name)],
    ["Headline", Boolean(pr.headline)],
    ["Intro statement", Boolean(pr.intro)],
    ["Research areas", Boolean(pr.researchAreas)],
    ["About paragraphs", (pr.aboutParagraphs || []).length > 0],
    ["Portrait (uploaded or bundled)", Boolean(c.assets?.photo)],
    ["Contact email", Boolean(ct.academicEmail || ct.professionalEmail)],
    ["At least one publication", coll("papers").length > 0],
    ["At least one project", coll("projects").length > 0],
  ];
  const completenessPct = Math.round((completeness.filter(([, ok]) => ok).length / completeness.length) * 100);
  const defaultChoice = normalizeThemeChoice(pr.defaultTheme);

  const projectOptions = (c.projects || []).map((x) => ({ slug: x.slug, label: x.name || x.slug, sub: [x.category, x.visibility === "hidden" ? "hidden" : ""].filter(Boolean).join(" · ") }));
  const paperOptions = (c.papers || []).map((x) => ({ slug: x.slug, label: x.title || x.slug, sub: [x.year, x.status, x.visibility === "hidden" ? "hidden" : ""].filter(Boolean).join(" · ") }));
  const objList = (kind, noun) => (
    <ObjList kind={kind} noun={noun} items={c[kind] || []} onChange={set(kind)} blank={BLANK[kind]} fields={FIELDS[kind]} titleOf={TITLE[kind]} errors={colIssues(kind)} linkOptions={{ relatedProjects: projectOptions, relatedPublications: paperOptions }} />
  );

  const setDefaultTheme = (choice) => {
    setIn("profile", "defaultTheme")(choice);
    const v = PUBLIC_THEME_VARIANTS.find((x) => x.choice === choice);
    setMsg({ t: `${v?.name || choice} will be the default theme for first-time visitors once you press Save. Visitors with their own saved choice keep theirs, and the admin appearance is unaffected.` });
  };

  const [metaTitle, metaDesc] = SECTION_META[tab] || ["Admin", ""];

  return (
    <div {...shellProps}>
      <div className="ad-layout">
        {sidebarOpen && <button type="button" className="ad-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
        <aside className={`ad-sidebar${sidebarOpen ? " open" : ""}`} id="ad-sidebar" aria-label="Admin navigation">
          <div className="ad-side-brand">
            <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <RahmaniMark variant="plain" decorative className="mark" />
              <span className="ad-side-title">ADMIN</span>
            </span>
            <span className="ad-side-sub">RAHMANI portfolio<br />content workspace</span>
          </div>
          {NAV_GROUPS.map(([group, items]) => {
            const closed = Boolean(closedGroups[group]);
            return (
              <div className="ad-nav-group" key={group}>
                <button
                  type="button"
                  className="ad-nav-group-head"
                  aria-expanded={!closed}
                  onClick={() => setClosedGroups((p) => ({ ...p, [group]: !p[group] }))}
                >
                  <span>{group}</span>
                  <span aria-hidden="true">{closed ? "▸" : "▾"}</span>
                </button>
                {!closed && (
                  <div className="ad-nav-items">
                    {items.map(([k, l]) => (
                      <button
                        key={k}
                        type="button"
                        className="ad-nav-item"
                        aria-current={tab === k ? "page" : undefined}
                        onClick={() => goTab(k)}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </aside>

        <div className="ad-main">
          <header className="ad-topbar">
            <button
              type="button"
              className="ad-menu-btn"
              aria-expanded={sidebarOpen}
              aria-controls="ad-sidebar"
              onClick={() => setSidebarOpen((v) => !v)}
            >
              {sidebarOpen ? "Close menu" : "Menu"}
            </button>
            <div>
              <h1>Portfolio dashboard</h1>
              <p className="meta" style={{ margin: 0 }}>Edit anything, then press Save. <a href="/" target="_blank" rel="noreferrer">Open site ↗</a></p>
            </div>
            <span className="spacer" />
            <span className={`ad-save-state${dirty ? " dirty" : ""}`} role="status">
              <span className="dot" aria-hidden="true" />
              {saving ? "Saving…" : dirty ? "Unsaved changes" : "All saved"}
            </span>
            <button type="button" className="btn" onClick={toggleAdminMode} aria-pressed={adminMode === "light"}>
              Admin: {adminMode === "dark" ? "Dark" : "Light"}
            </button>
            <button type="button" className="btn" onClick={logout}>Sign out</button>
          </header>

          <main className="ad-content" id="ad-content">
            {draft && (
              <div className="msg" role="status">
                Unsaved edits from an earlier session were found in this browser.{" "}
                <button type="button" className="btn" onClick={() => { setC((p) => ({ ...draft, assets: p.assets })); setDirty(true); setDraft(null); }}>Restore draft</button>{" "}
                <button type="button" className="btn d" onClick={() => { localStorage.removeItem(DRAFT); setDraft(null); }}>Discard draft</button>
              </div>
            )}
            {msg && <div className={`msg ${msg.e ? "e" : "s"}`} role="alert">{msg.t}</div>}

            <section className="ad-panel" aria-label={metaTitle}>
              <div className="ad-section-head">
                <h2>{metaTitle}</h2>
                {metaDesc && <p>{metaDesc}</p>}
              </div>

              {tab === "overview" && (
                <div>
                  <div className="ov-grid">
                    {statCards.map(([k, n, l, sub]) => (
                      <button key={k} type="button" className="ov-card" onClick={() => goTab(k)}>
                        <b>{n}</b>
                        <span className="ov-label">{l}</span>
                        <span className="ov-sub">{sub}</span>
                      </button>
                    ))}
                  </div>

                  <div className="ov-cols" style={{ marginTop: 22 }}>
                    <div>
                      <h3 className="ov-h">Recently modified</h3>
                      {recentPool.length === 0 ? (
                        <p className="ov-empty">No dated records yet — timestamps appear here as content is saved.</p>
                      ) : (
                        <ul className="ov-list">
                          {recentPool.map((x, i) => (
                            <li key={i}>
                              <button type="button" className="btn" style={{ justifyContent: "flex-start", textAlign: "left" }} onClick={() => goTab(x.tab)}>{x.label}</button>
                              <span className="meta">{new Date(x.when).toLocaleDateString()}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                      <h3 className="ov-h" style={{ marginTop: 22 }}>Drafts &amp; attention needed</h3>
                      {attention.length === 0 ? (
                        <p className="ov-empty">Nothing needs attention: no draft articles, and every public record is publication-ready.</p>
                      ) : (
                        <ul className="ov-list">
                          {attention.map((x, i) => (
                            <li key={i}>
                              <span>{x.text}</span>
                              {x.tab && x.tab !== "overview" && (
                                <button type="button" className="btn" onClick={() => goTab(x.tab)}>Review</button>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div>
                      <h3 className="ov-h">Quick actions</h3>
                      <div className="quick-actions" style={{ marginTop: 10 }}>
                        <button type="button" className="btn p" onClick={() => goTab("papers")}>Add a publication</button>
                        <button type="button" className="btn p" onClick={() => goTab("projects")}>Add a project</button>
                        <button type="button" className="btn p" onClick={() => goTab("blog")}>New article</button>
                        <button type="button" className="btn" onClick={() => goTab("backups")}>Create a backup</button>
                        <a className="btn" href="/" target="_blank" rel="noreferrer">View public site ↗</a>
                      </div>
                      <h3 className="ov-h" style={{ marginTop: 24 }}>Profile completeness — {completenessPct}%</h3>
                      <div className="progress" role="progressbar" aria-valuenow={completenessPct} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completeness">
                        <i style={{ width: `${completenessPct}%` }} />
                      </div>
                      <ul className="checklist">
                        {completeness.map(([label, ok]) => (
                          <li key={label}>
                            <span className={ok ? "done" : "missing"}>{ok ? "Done" : "Missing"}</span> — {label}
                          </li>
                        ))}
                      </ul>
                      <h3 className="ov-h" style={{ marginTop: 24 }}>Recent snapshots</h3>
                      {activity && activity.length > 0 ? (
                        <ul className="ov-list">
                          {activity.map((s) => (
                            <li key={s.id}>
                              <span>{s.label ? `“${s.label}”` : "Automatic revision"}</span>
                              <span className="meta">{s.createdAt ? new Date(s.createdAt).toLocaleString() : ""}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="ov-empty">No snapshots recorded in this deployment yet. Every Save automatically stores a revision you can restore from Backups &amp; Revisions.</p>
                      )}
                    </div>
                  </div>
                  <p className="meta" style={{ marginTop: 18 }}>
                    Security: HttpOnly server session · drafts are never public · every Save snapshots a revision
                    (Backups &amp; Revisions) · schema v{c.schemaVersion || 3}.
                  </p>
                </div>
              )}

              {tab === "profile" && (
                <div>
                  <div className="g2">
                    <Field def={["n", "Full name", undefined, undefined, "The full professional name, used in the footer, CV and structured data."]} value={pr.name} onChange={setIn("profile", "name")} error={ferr("profile", "name")} />
                    <Field def={["s", "Short name (navigation bar)"]} value={pr.shortName} onChange={setIn("profile", "shortName")} error={ferr("profile", "shortName")} />
                  </div>
                  <Field def={["k", "Line above the headline"]} value={pr.kicker} onChange={setIn("profile", "kicker")} error={ferr("profile", "kicker")} />
                  <Field def={["h", "Headline", "area", undefined, "The large hero title. Keep it factual — it is also used in search results."]} value={pr.headline} onChange={setIn("profile", "headline")} error={ferr("profile", "headline")} />
                  <Field def={["i", "Intro", "area", undefined, "One or two sentences under the headline."]} value={pr.intro} onChange={setIn("profile", "intro")} error={ferr("profile", "intro")} />
                  <Field def={["rf", "Research focus", "area"]} value={pr.researchFocus} onChange={setIn("profile", "researchFocus")} error={ferr("profile", "researchFocus")} />
                  <Field def={["ra", "Research areas", "area"]} value={pr.researchAreas} onChange={setIn("profile", "researchAreas")} error={ferr("profile", "researchAreas")} />
                  <Field def={["p", "About paragraphs", "strings", { noun: "paragraph", area: true }]} value={pr.aboutParagraphs} onChange={setIn("profile", "aboutParagraphs")} error={ferr("profile", "aboutParagraphs")} />
                  <div className="g2">
                    <Field def={["jt", "Job title (structured data + hero caption role)", undefined, undefined, "Shown in search/scholar records and the portrait caption template."]} value={pr.jobTitle} onChange={setIn("profile", "jobTitle")} error={ferr("profile", "jobTitle")} />
                    <Field def={["ex", "Expertise (knowsAbout, comma separated)", "list"]} value={pr.expertise || []} onChange={setIn("profile", "expertise")} error={ferr("profile", "expertise")} />
                  </div>
                  <Field def={["ps", "Homepage Position summary", "area"]} value={pr.positionSummary} onChange={setIn("profile", "positionSummary")} error={ferr("profile", "positionSummary")} />
                  <Field def={["as", "Homepage Also summary", "area"]} value={pr.alsoSummary} onChange={setIn("profile", "alsoSummary")} error={ferr("profile", "alsoSummary")} />
                  <p className="sub">Affiliations (structured data)</p>
                  <TupleList items={pr.affiliations || []} onChange={setIn("profile", "affiliations")} labels={["Organisation", "Schema type (Organization / CollegeOrUniversity)"]} noun="affiliation" />
                </div>
              )}

              {tab === "stats" && (
                <div>
                  <div className="row"><button type="button" className="btn" onClick={syncStats}>Set publication and lecturing counts from my lists</button></div>
                  {objList("stats", "stat")}
                </div>
              )}

              {tab === "papers" && objList("papers", "publication")}
              {tab === "researchProjects" && (
                <div>
                  {objList("researchProjects", "research project")}
                  <p className="sub" style={{ marginTop: 20 }}>Research questions (Research page)</p>
                  {objList("researchQuestions", "research question")}
                </div>
              )}
              {tab === "projects" && (
                <div>
                  {objList("projects", "project")}
                  <p className="sub" style={{ marginTop: 20 }}>Engineering loop steps (Engineering page)</p>
                  {objList("engineeringSteps", "engineering step")}
                </div>
              )}
              {tab === "experience" && objList("experience", "experience record")}
              {tab === "certificates" && objList("certificates", "certificate")}
              {tab === "blog" && <BlogPanel items={c.articles || []} onChange={set("articles")} errors={colIssues("articles")} setMsg={setMsg} projects={c.projects || []} papers={c.papers || []} />}
              {tab === "courses" && (
                <div>
                  {objList("courses", "course")}
                  <p className="sub" style={{ marginTop: 20 }}>Speaking &amp; workshop topics (Lecturing page kit)</p>
                  {objList("speakingTopics", "speaking topic")}
                </div>
              )}
              {tab === "studio" && <StudioPanel items={c.studioCourses || []} onChange={set("studioCourses")} errors={colIssues("studioCourses")} setMsg={setMsg} />}
              {tab === "navigation" && (
                <div>
                  <p className="sub">Navigation &amp; footer links</p>
                  {objList("navigationItems", "navigation item")}
                  <p className="sub" style={{ marginTop: 20 }}>Homepage pathway cards</p>
                  {objList("pathwayCards", "pathway card")}
                </div>
              )}
              {tab === "services" && (
                <div>
                  <p className="sub">Service tracks (/services)</p>
                  {objList("serviceTracks", "service track")}
                  <p className="sub" style={{ marginTop: 20 }}>How engagements start (steps)</p>
                  {objList("engagementSteps", "engagement step")}
                  <p className="sub" style={{ marginTop: 20 }}>Testimonials (homepage + /services — hidden while empty)</p>
                  {objList("testimonials", "testimonial")}
                </div>
              )}
              {tab === "availability" && (
                <div>
                  <p className="sub">Open dates for call bookings (/contact)</p>
                  <p style={{ color: "var(--muted)", maxWidth: "72ch" }}>
                    Visitors choosing “Book a call” pick from these slots. A slot is held as soon as a
                    visitor requests it and frees again if you reject the request in Bookings. Leave
                    “Applies to services” blank for slots open to every service, or list inquiry-type
                    keys (see Contact) to restrict a slot — e.g. coaching only.
                  </p>
                  {objList("availabilitySlots", "open slot")}
                </div>
              )}
              {tab === "bookings" && (
                <div>
                  <BookingsPanel setMsg={setMsg} />
                </div>
              )}
              {tab === "sitecopy" && (
                <div>
                  <SiteCopyPanel site={c.site || {}} setPath={setPath} />
                </div>
              )}

              {tab === "skills" && (
                <div>
                  <TupleList items={c.capabilities || []} onChange={set("capabilities")} labels={["Area", "Skills (comma separated text)"]} noun="skill area" />
                </div>
              )}

              {tab === "timeline" && (
                <div>
                  <Field def={["r", "Center of the research map"]} value={pr.researchRoot} onChange={setIn("profile", "researchRoot")} error={ferr("profile", "researchRoot")} />
                  <p className="sub">Research map</p>
                  {objList("researchMap", "map entry")}
                  <p className="sub">Research evolution (timeline)</p>
                  {objList("evolution", "timeline entry")}
                </div>
              )}

              {tab === "contact" && (
                <div>
                  <div className="g2">
                    <Field def={["a", "Academic email"]} value={ct.academicEmail} onChange={setIn("contact", "academicEmail")} error={ferr("contact", "academicEmail")} />
                    <Field def={["p", "Professional email"]} value={ct.professionalEmail} onChange={setIn("contact", "professionalEmail")} error={ferr("contact", "professionalEmail")} />
                    <Field def={["w", "WhatsApp number (digits, with country code)", undefined, undefined, "Example: 213668704202 — digits only, no plus sign or spaces."]} value={ct.whatsapp} onChange={setIn("contact", "whatsapp")} error={ferr("contact", "whatsapp")} />
                  </div>
                  <p className="sub">Profile links</p>
                  <TupleList items={ct.links || []} onChange={setIn("contact", "links")} labels={["Name", "URL (https://…)", "Short description"]} noun="link" />
                  <div className="g2">
                    <Field def={["bu", "Booking URL (Cal.com / Calendly — optional)", undefined, undefined, "When set, a Book a call button appears on /contact and /services. Leave blank to hide it."]} value={ct.bookingUrl} onChange={setIn("contact", "bookingUrl")} error={ferr("contact", "bookingUrl")} />
                    <Field def={["bl", "Booking button label"]} value={ct.bookingLabel} onChange={setIn("contact", "bookingLabel")} error={ferr("contact", "bookingLabel")} />
                  </div>
                  <p className="sub">Inquiry types (contact form dropdown)</p>
                  {objList("inquiryTypes", "inquiry type")}
                  <p className="sub">WhatsApp buttons (complementary professional activities)</p>
                  <TupleList items={ct.services || []} onChange={setIn("contact", "services")} labels={["Button text", "Phrase in the message (…interested in your service: X)"]} noun="button" area={false} />
                </div>
              )}

              {tab === "cv" && (
                <div>
                  <Field def={["h", "CV headline"]} value={cv.headline} onChange={setIn("cv", "headline")} error={ferr("cv", "headline")} />
                  <Field def={["e", "Experience lines", "strings", { noun: "line" }]} value={cv.experience} onChange={setIn("cv", "experience")} />
                  <Field def={["d", "Education", "strings", { noun: "degree" }]} value={cv.education} onChange={setIn("cv", "education")} />
                  <Field def={["c", "Certifications & achievements (legacy list)", "strings", { noun: "certification" }]} value={cv.certifications} onChange={setIn("cv", "certifications")} />
                  <Field def={["f", "Fallback PDF file name in public/ (only used if no resume is uploaded)"]} value={cv.file} onChange={setIn("cv", "file")} error={ferr("cv", "file")} />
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
                  <div className="g2">
                    <Field def={["sn", "Site name (title suffix / publisher)"]} value={seo.siteName} onChange={setIn("seo", "siteName")} error={ferr("seo", "siteName")} />
                    <Field def={["tt", "Title template (%s = page title)"]} value={seo.titleTemplate} onChange={setIn("seo", "titleTemplate")} error={ferr("seo", "titleTemplate")} />
                  </div>
                  <Field def={["dt", "Default title (all pages)"]} value={seo.defaultTitle} onChange={setIn("seo", "defaultTitle")} error={ferr("seo", "defaultTitle")} />
                  <Field def={["dd", "Default meta description (all pages)", "area"]} value={seo.defaultDescription} onChange={setIn("seo", "defaultDescription")} error={ferr("seo", "defaultDescription")} />
                  <Field def={["ht", "Homepage title"]} value={seo.homeTitle || seo.title} onChange={setIn("seo", "homeTitle")} error={ferr("seo", "homeTitle")} />
                  <Field def={["hd", "Homepage meta description", "area"]} value={seo.homeDescription || seo.description} onChange={setIn("seo", "homeDescription")} error={ferr("seo", "homeDescription")} />
                  <div className="g2">
                    <Field def={["ogt", "Open Graph title"]} value={seo.ogTitle} onChange={setIn("seo", "ogTitle")} error={ferr("seo", "ogTitle")} />
                    <Field def={["ogd", "Open Graph description", "area"]} value={seo.ogDescription} onChange={setIn("seo", "ogDescription")} error={ferr("seo", "ogDescription")} />
                    <Field def={["twt", "Twitter title"]} value={seo.twitterTitle} onChange={setIn("seo", "twitterTitle")} error={ferr("seo", "twitterTitle")} />
                    <Field def={["twd", "Twitter description", "area"]} value={seo.twitterDescription} onChange={setIn("seo", "twitterDescription")} error={ferr("seo", "twitterDescription")} />
                    <Field def={["rsst", "RSS channel title"]} value={seo.rssTitle} onChange={setIn("seo", "rssTitle")} error={ferr("seo", "rssTitle")} />
                    <Field def={["rssd", "RSS channel description", "area"]} value={seo.rssDescription} onChange={setIn("seo", "rssDescription")} error={ferr("seo", "rssDescription")} />
                  </div>
                  <dl className="spec" style={{ marginTop: 20 }}>
                    <div className="spec-row"><dt>Sitemap</dt><dd>/sitemap.xml — static pages + published articles, visible publications and projects</dd></div>
                    <div className="spec-row"><dt>Robots</dt><dd>/robots.txt — /admin and /api/ disallowed; drafts noindex + 404</dd></div>
                    <div className="spec-row"><dt>RSS</dt><dd>/rss.xml — published articles only</dd></div>
                    <div className="spec-row"><dt>Structured data</dt><dd>Person, ScholarlyArticle, Article, BreadcrumbList, SoftwareApplication</dd></div>
                  </dl>
                </div>
              )}

              {tab === "appearance" && (
                <div>
                  <div className="appearance-grid">
                    {PUBLIC_THEME_VARIANTS.map((th) => {
                      const isDefault = th.choice === defaultChoice;
                      return (
                        <article key={th.choice} className={`theme-card${isDefault ? " is-default" : ""}`}>
                          <div className="theme-card-preview" data-public-theme={th.themeId} data-public-scheme={th.scheme} aria-label={`Preview of ${th.name}`}>
                            <div className="tp-row">
                              <span className="tp-name">Research preview</span>
                              <span className="tp-aa" aria-hidden="true">Aa</span>
                            </div>
                            <div className="tp-card">
                              <div className="tp-line" style={{ width: "74%" }} />
                              <div className="tp-line" style={{ width: "52%" }} />
                              <div className="tp-actions">
                                <span className="tp-btn">Primary button</span>
                                <span className="tp-chip">Secondary accent</span>
                              </div>
                            </div>
                          </div>
                          <div className="theme-card-body">
                            <h3>{th.name} {isDefault && <span className="default-badge">Site default</span>}</h3>
                            <p>{th.description}</p>
                            <p className="theme-hexes">
                              bg {th.swatches.bg} · surface {th.swatches.surface} · text {th.swatches.text} · accent {th.swatches.accent} · accent2 {th.swatches.accent2} · {th.scheme}
                            </p>
                            <div className="row" style={{ margin: "4px 0 0" }}>
                              <button type="button" className="btn p" disabled={isDefault} onClick={() => setDefaultTheme(th.choice)}>
                                {isDefault ? "Current site default" : "Set as site default"}
                              </button>
                              <a className="btn" href="/" target="_blank" rel="noreferrer">Preview public site ↗</a>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                  <p className="meta" style={{ marginTop: 16 }}>
                    How it works: the default below themes first-time visitors only. A returning visitor&apos;s own
                    choice (saved in their browser, or “System”) always wins and is never overwritten by this setting.
                    Changing the default takes effect after you press Save. The admin workspace keeps its own
                    appearance (top-right toggle) regardless of public themes.
                  </p>
                </div>
              )}

              {tab === "backups" && <BackupsPanel setMsg={setMsg} reloadContent={async () => { await loadContent(); setDirty(false); }} />}

              {tab === "raw" && (
                <div>
                  <textarea style={{ minHeight: 420, fontFamily: "var(--mono)", fontSize: 13 }} value={raw} onChange={(e) => setRaw(e.target.value)} aria-label="Raw JSON" />
                  <div className="row">
                    <button type="button" className="btn" onClick={() => { try { applyRaw(JSON.parse(raw)); } catch { setMsg({ e: true, t: "That is not valid JSON." }); } }}>Apply JSON</button>
                    <label htmlFor="import-json" className="btn" style={{ display: "inline-flex" }}>Import JSON file</label>
                    <input id="import-json" type="file" accept="application/json,.json" onChange={importFile} className="sr-only" />
                  </div>
                </div>
              )}

              {tab === "security" && (
                <div>
                  <dl className="spec">
                    <div className="spec-row"><dt>Authentication</dt><dd>Server-side: the password is verified by POST /api/auth/login and exchanged for a signed, expiring HttpOnly session cookie. No credential is stored in this browser.</dd></div>
                    <div className="spec-row"><dt>This session</dt><dd>
                      {sessionInfo?.ok
                        ? <>Signed in. Session expires {sessionInfo.expiresAt ? new Date(sessionInfo.expiresAt).toLocaleString() : "at the server-configured time"}.</>
                        : "Session state could not be confirmed right now — the workspace above stays protected server-side."}
                    </dd></div>
                    <div className="spec-row"><dt>Unsaved changes</dt><dd>{dirty ? "You have unsaved edits (a draft copy is kept in this browser, and closing the tab warns you)." : "None — everything shown is saved."}</dd></div>
                    <div className="spec-row"><dt>Content schema</dt><dd>v{c.schemaVersion || 3} · {coll("papers").length} publications · {coll("projects").length} projects · {coll("articles").length} articles</dd></div>
                    <div className="spec-row"><dt>Storage</dt><dd>Server-side document store (Netlify Blobs in production, in-memory during local development). Every save first snapshots the previous document as a revision.</dd></div>
                    <div className="spec-row"><dt>Admin appearance</dt><dd>Your own {adminMode} workspace appearance (top-right toggle) — independent of the public visitor themes.</dd></div>
                  </dl>
                  <div className="row">
                    <button
                      type="button"
                      className="btn"
                      onClick={async () => {
                        const r = await adminFetch("/api/backups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ label: "manual backup (Security panel)" }) });
                        setMsg(r.ok ? { t: "Backup created. Find it under Backups & Revisions." } : { e: true, t: (await r.json().catch(() => ({}))).error || "Backup failed." });
                      }}
                    >
                      Create backup now
                    </button>
                    <button type="button" className="btn d" onClick={logout}>End this session</button>
                  </div>
                </div>
              )}
            </section>

            <div className="ad-savebar">
              <button type="button" className="btn p" onClick={() => save()} disabled={saving || !dirty}>{saving ? "Saving…" : dirty ? "Save changes *" : "Saved"}</button>
              <button type="button" className="btn" onClick={discardChanges} disabled={!dirty || saving}>Discard changes</button>
              <button type="button" className="btn" onClick={exportJson}>Export JSON</button>
              <button
                type="button"
                className="btn d"
                onClick={async () => {
                  if (!confirm("Discard all admin edits and return to the built-in data (data/content.json)? A revision snapshot is NOT created by reset — export first if unsure.")) return;
                  const r = await adminFetch("/api/content", { method: "DELETE" });
                  if (r.ok) { await loadContent(); setDirty(false); setIssues([]); localStorage.removeItem(DRAFT); setMsg({ t: "Reset to built-in data." }); }
                  else setMsg({ e: true, t: (await r.json().catch(() => ({}))).error || "Reset failed." });
                }}
              >
                Reset to built-in
              </button>
              <span className="kbd-hint">{dirty ? "Unsaved changes — a draft copy is kept in this browser." : "All changes saved."}</span>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
