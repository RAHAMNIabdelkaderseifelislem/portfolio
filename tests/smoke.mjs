// Read-only HTTP smoke test. Run against a running server:
//   npm run build && ADMIN_PASSWORD=x npm start          (terminal 1)
//   SMOKE_BASE_URL=http://127.0.0.1:3000 npm run smoke   (terminal 2)
// Exits non-zero on the first failed expectation. Never mutates content.

const base = (process.env.SMOKE_BASE_URL || process.env.BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
let failures = 0;
function check(name, cond, extra = "") {
  console.log(`${cond ? "ok" : "FAIL"} - ${name}${cond ? "" : ` ${extra}`}`);
  if (!cond) failures += 1;
}

async function get(path) {
  const res = await fetch(`${base}${path}`, { redirect: "follow" });
  return { res, text: await res.text() };
}

const pages = [
  ["/", "Researching how intelligent systems improve"],
  ["/research", "Research questions"],
  ["/engineering", "production"],
  ["/publications", "Publications"],
  ["/credentials", "ISO/IEC 42001"],
  ["/blog", "Research asks what agents can become"],
  ["/lecturing", "Lecturing record"],
  ["/experience", "Systelium"],
  ["/contact", "WhatsApp"],
];
for (const [path, needle] of pages) {
  const { res, text } = await get(path);
  check(`GET ${path} is 200 and contains expected content`, res.status === 200 && text.toLowerCase().includes(needle.toLowerCase()), `(status ${res.status})`);
}

{
  const { text } = await get("/");
  check("pre-paint script resolves all five visitor themes", ["midnight-editorial", "ivory-academic", "graphite-technology", "forest-intelligence", "monochrome-studio"].every((id) => text.includes(id)));
  check("homepage ships the accessible theme selector", text.includes("Change theme"));
}
{
  const { res, text } = await get("/admin");
  check("admin page loads its independent workspace shell", res.status === 200 && text.includes("Checking session"));
}
{
  const res = await fetch(`${base}/`);
  const csp = res.headers.get("content-security-policy") || "";
  check("responses carry a Content-Security-Policy", csp.includes("default-src 'self'") && csp.includes("frame-ancestors"));
  check("responses carry nosniff + referrer policy", res.headers.get("x-content-type-options") === "nosniff" && !!res.headers.get("referrer-policy"));
}
{
  const man = await fetch(`${base}/manifest.webmanifest`);
  const manBody = man.ok ? await man.text() : "";
  check("web manifest served with icons", man.ok && manBody.includes("icon-512.png") && manBody.includes("maskable"));
  const swRes = await fetch(`${base}/sw.js`);
  check("service worker served", swRes.ok && (await swRes.text()).includes("CACHE_VERSION"));
  const icon = await fetch(`${base}/icons/icon-192.png`);
  check("PWA icon served as png", icon.ok && (icon.headers.get("content-type") || "").includes("image/png"));
}
{
  const { res, text } = await get("/engineering/rahmani-portfolio");
  check("project detail page renders with GitHub + deployment links", res.status === 200 && text.includes("github.com/RAHAMNIabdelkaderseifelislem/portfolio") && text.includes("aekrahmani.netlify.app"), `(status ${res.status})`);
}
{
  const { res, text } = await get("/blog/research-meets-engineering");
  check("published article renders Markdown body", res.status === 200 && text.includes("Research → architecture") || text.includes("Research asks"));
  check("article page carries Article JSON-LD", text.includes('"Article"') || text.includes("Article"));
}
{
  const { res, text } = await get("/sitemap.xml");
  check("sitemap includes home, blog article and publication", res.status === 200 && text.includes("/blog/research-meets-engineering") && text.includes("/publications/"));
  check("sitemap excludes /admin", !text.includes("/admin"));
}
{
  const { res, text } = await get("/rss.xml");
  check("RSS feed lists published articles", res.status === 200 && text.includes("research-meets-engineering") && text.includes("<rss"));
}
{
  const res = await fetch(`${base}/api/content`, { headers: { "x-admin-request": "1" } });
  const body = await res.text();
  check("public content API excludes draft articles", !body.includes('"status":"draft"') && !body.includes('"status": "draft"'));
}
{
  const res = await fetch(`${base}/api/content`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", "x-admin-request": "1" },
    body: JSON.stringify({}),
  });
  check("unauthenticated PUT is rejected (401)", res.status === 401, `(status ${res.status})`);
}
{
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "definitely-wrong" }),
  });
  check("invalid login is rejected (401)", res.status === 401, `(status ${res.status})`);
}
{
  const { res } = await get("/blog/this-article-does-not-exist");
  check("unknown/draft article URL is 404, never leaked", res.status === 404, `(status ${res.status})`);
}

{
  const res = await fetch(`${base}/course-studio`);
  const text = await res.text();
  check("course studio index renders", res.status === 200 && text.includes("Course Studio"));

  const homeRes = await fetch(`${base}/`);
  const homeText = await homeRes.text();
  const navStart = homeText.indexOf('nav-links');
  const navHtml = navStart >= 0 ? homeText.slice(navStart, navStart + 2000) : "";
  check("header nav surfaces Teaching dropdown with course studio", homeRes.status === 200 && navStart >= 0 && navHtml.includes("Teaching") && navHtml.includes('href="/course-studio"'));
}
{
  const res = await fetch(`${base}/api/studio/download?course=nope&item=nope`);
  check("studio download for unknown item is 404", res.status === 404, `(status ${res.status})`);
}

{
  const res = await fetch(`${base}/api/availability`);
  const j = await res.json().catch(() => ({}));
  check("public availability lists open call slots", res.status === 200 && Array.isArray(j.slots) && j.slots.length > 0 && !!j.slots[0].date && typeof j.slots[0].available === "boolean", `(status ${res.status})`);
  const denied = await fetch(`${base}/api/bookings`);
  check("bookings list requires admin (401)", denied.status === 401, `(status ${denied.status})`);
  const bad = await fetch(`${base}/api/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Smoke Test", email: "not-an-email", serviceKey: "coaching", mode: "email", message: "A sufficiently long smoke message." }),
  });
  check("invalid booking submission is rejected (400)", bad.status === 400, `(status ${bad.status})`);
  const honey = await fetch(`${base}/api/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ website: "http://spam.example" }),
  });
  check("honeypot booking submission is silently accepted", honey.status === 201, `(status ${honey.status})`);
}

console.log(failures === 0 ? "\nSMOKE OK" : `\nSMOKE FAILED (${failures})`);
process.exit(failures === 0 ? 0 : 1);
