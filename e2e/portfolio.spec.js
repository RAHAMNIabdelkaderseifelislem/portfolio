import { test, expect } from "@playwright/test";
import { PUBLIC_THEME_VARIANTS } from "../lib/themes.js";

const PW = "e2e-admin-pass";

// 1x1 transparent PNG, for the certificate-upload test.
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
);

async function loginViaUi(page) {
  await page.goto("/admin");
  await page.getByLabel("Password").fill(PW);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Portfolio dashboard" })).toBeVisible();
}

async function apiAuthed(page) {
  const res = await page.context().request.post("/api/auth/login", { data: { password: PW } });
  expect(res.ok()).toBeTruthy();
}

async function getFullContent(page) {
  const res = await page.context().request.get("/api/content");
  return res.json();
}

async function putContent(page, content) {
  const res = await page.context().request.put("/api/content", {
    data: content,
    headers: { "x-admin-request": "1" },
  });
  const body = await res.text();
  expect(res.ok(), body).toBeTruthy();
}

test.describe("public site", () => {
  test("homepage establishes identity and both pathways", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Researching how intelligent systems improve");
    await expect(page.locator(".hero-portrait")).toBeVisible();
    await expect(page.getByRole("link", { name: /Explore research/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Explore engineering/i })).toBeVisible();
    // On mobile viewports the nav lives behind the Menu button.
    const researchLink = page.getByRole("link", { name: "Research", exact: true });
    if (!(await researchLink.isVisible())) {
      await page.getByRole("button", { name: "Menu" }).click();
    }
    await expect(researchLink).toBeVisible();
  });

  test("research page renders questions and publications", async ({ page }) => {
    await page.goto("/research");
    await expect(page.getByRole("heading", { name: "Research questions" })).toBeVisible();
    // The title legitimately appears twice (related-publications list + publication list).
    await expect(page.getByRole("link", { name: /Architectural Patterns for Self-Improving/ }).first()).toBeVisible();
  });

  test("engineering index and project detail render links from the record", async ({ page }) => {
    await page.goto("/engineering");
    await expect(page.getByRole("link", { name: /PaperSift/ }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /NeuroForge/ }).first()).toBeVisible();
    await page.getByRole("link", { name: /rahmani-portfolio \(this site\)/i }).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("rahmani-portfolio");
    await expect(page.locator("#main").getByRole("link", { name: /GitHub/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Live deployment/i })).toBeVisible();
  });

  test("publication detail carries citation tools", async ({ page }) => {
    await page.goto("/publications");
    await page.getByRole("link", { name: /Architectural Patterns for Self-Improving/ }).click();
    await expect(page.getByRole("heading", { name: /Architectural Patterns/ })).toBeVisible();
    await expect(page.getByText("Cite this work")).toBeVisible();
    await expect(page.getByText("10.1007/s42979-026-05333-6").first()).toBeVisible();
  });

  test("blog index and published article render", async ({ page }) => {
    await page.goto("/blog");
    await page.getByRole("link", { name: /Research asks what agents can become/i }).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Research asks what agents can become");
    await expect(page.getByText("The loop I actually work in")).toBeVisible();
  });

  test("credentials page features ISO/IEC 42001", async ({ page }) => {
    await page.goto("/credentials");
    await expect(page.getByText("ISO/IEC 42001 Lead Implementer Certificate, PECB").first()).toBeVisible();
  });

  test("lecturing page shows the preserved record", async ({ page }) => {
    await page.goto("/lecturing");
    await expect(page.getByText("Applications of Deep Learning in Finance")).toBeVisible();
    await expect(page.getByText("Computer Architectures")).toBeVisible();
  });

test("capture homepage screenshots in all twelve theme variants", async ({ page }, testInfo) => {
    await page.goto("/");
    await expect(page.locator(".hero-portrait")).toBeVisible();
    for (const v of PUBLIC_THEME_VARIANTS) {
      await page.evaluate(({ choice, themeId, scheme }) => {
        localStorage.setItem("portfolio-theme", choice);
        document.documentElement.setAttribute("data-theme", themeId);
        document.documentElement.setAttribute("data-scheme", scheme);
      }, v);
      await page.waitForTimeout(150);
      const shotPath = testInfo.outputDir + `/homepage-${v.choice.replace(":", "-")}.png`;
      await page.screenshot({ path: shotPath });
      await testInfo.attach(`homepage-${v.choice}`, { path: shotPath, contentType: "image/png" });
    }
  });

  test("theme selector switches instantly, persists across reload, and offers System", async ({ page }) => {
    await page.goto("/");
    const menuBtn = page.getByRole("button", { name: "Menu", exact: true });
    if (await menuBtn.isVisible()) await menuBtn.click();
    const picker = page.getByRole("button", { name: /Theme:/ });
    await expect(picker).toBeVisible();
    await picker.click();
    // The mode control offers Light / Dark / System alongside the colorways.
    await expect(page.getByRole("radio", { name: "Light", exact: true })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Dark", exact: true })).toBeVisible();
    await expect(page.getByRole("radio", { name: "System", exact: true })).toBeVisible();
    // Choosing a colorway keeps the current mode (Dark by default here).
    await page.getByRole("menuitemradio", { name: /Forest Intelligence/ }).click();
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "forest-intelligence");
    await expect(html).toHaveAttribute("data-scheme", "dark");
    await expect(html).toHaveAttribute("data-theme-choice", "forest-intelligence:dark");
    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "forest-intelligence");
    await expect(html).toHaveAttribute("data-scheme", "dark");
    if (await menuBtn.isVisible()) await menuBtn.click();
    await expect(page.getByRole("button", { name: /Theme: Forest Intelligence/ })).toBeVisible();
    // Switching mode flips the variant of the same colorway, no reload.
    await page.getByRole("button", { name: /Theme:/ }).click();
    await page.getByRole("radio", { name: "Light", exact: true }).click();
    await expect(html).toHaveAttribute("data-theme", "forest-intelligence");
    await expect(html).toHaveAttribute("data-scheme", "light");
    await expect(html).toHaveAttribute("data-theme-choice", "forest-intelligence:light");
    // System mode follows the OS preference within the chosen colorway.
    await page.getByRole("radio", { name: "System", exact: true }).click();
    await expect(html).toHaveAttribute("data-theme-choice", "forest-intelligence:system");
    await expect(html).toHaveAttribute("data-theme", "forest-intelligence");
    await expect(html).toHaveAttribute("data-scheme", /light|dark/);
  });

test("no horizontal scrolling at this viewport", async ({ page }) => {
    await page.goto("/");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe("admin + publishing flows", () => {
  test("invalid login is rejected with a message", async ({ page }) => {
    await page.goto("/admin");
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Wrong password")).toBeVisible();
  });

  test("admin login, persistence across refresh, and logout revocation", async ({ page }) => {
    await loginViaUi(page);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Portfolio dashboard" })).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    // The revoked cookie must no longer authenticate anything.
    const session = await (await page.context().request.get("/api/auth/session")).json();
    expect(session.ok).toBe(false);
    const put = await page.context().request.put("/api/content", {
      data: {},
      headers: { "x-admin-request": "1" },
    });
    expect(put.status()).toBe(401);
  });

  test("draft article is invisible, then publishing makes it visible", async ({ page }) => {
    await apiAuthed(page);
    const content = await getFullContent(page);
    const draft = {
      id: "e2e-draft-article", slug: "e2e-draft-article", title: "E2E draft article",
      excerpt: "Secret draft", content: "# Draft heading\n\nUnpublished body.", coverImage: "",
      category: "research-notes", tags: ["e2e"], author: "E2E", publishedAt: "2026-12-24", updatedAt: "2026-12-24",
      status: "draft", featured: false, visibility: "public", seoTitle: "", seoDescription: "",
      references: "", relatedProjects: [], relatedPublications: [], readingTime: 1,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    content.articles = [draft, ...(content.articles || []).filter((a) => a.slug !== draft.slug)];
    await putContent(page, content);

    let res = await page.goto("/blog/e2e-draft-article");
    expect(res.status()).toBe(404);
    const sitemap = await (await page.context().request.get("/sitemap.xml")).text();
    expect(sitemap).not.toContain("e2e-draft-article");

    // Publish it.
    const again = await getFullContent(page);
    const target = again.articles.find((a) => a.slug === "e2e-draft-article");
    target.status = "published";
    await putContent(page, again);

    res = await page.goto("/blog/e2e-draft-article");
    expect(res.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("E2E draft article");
  });

  test("project creation, detail page, and persistence after refresh", async ({ page }) => {
    await apiAuthed(page);
    const content = await getFullContent(page);
    const project = {
      id: "e2e-project", slug: "e2e-project", name: "E2E Test Project",
      description: "Created by the Playwright suite.", problem: "", motivation: "",
      role: "Tester", contributions: "", architecture: "", technologies: ["Playwright"],
      results: "", screenshots: [], diagrams: [], githubUrl: "", deploymentUrl: "", docsUrl: "",
      status: "active", category: "independent", tags: ["e2e"], featured: false,
      visibility: "public", nonDeployedException: "", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    content.projects = [project, ...(content.projects || []).filter((p) => p.slug !== project.slug)];
    await putContent(page, content);

    const res = await page.goto("/engineering/e2e-project");
    expect(res.status()).toBe(200);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("E2E Test Project");
  });

  test("publication editing persists (status change is visible publicly)", async ({ page }) => {
    await apiAuthed(page);
    const content = await getFullContent(page);
    const first = content.papers[0];
    const original = first.status;
    first.status = "accepted";
    await putContent(page, content);
    const pub = await (await page.context().request.get("/api/content")).json();
    expect(pub.papers.find((p) => p.slug === first.slug).status).toBe("accepted");
    // restore
    const again = await getFullContent(page);
    again.papers.find((p) => p.slug === first.slug).status = original;
    await putContent(page, again);
  });

  test("certificate asset upload validates content and is retrievable", async ({ page }) => {
    await apiAuthed(page);
    const up = await page.context().request.put("/api/asset/certificate-e2e-test", {
      data: PNG_1X1,
      headers: { "Content-Type": "image/png", "x-admin-request": "1", "x-filename": "cert.png" },
    });
    expect(up.ok()).toBeTruthy();
    const got = await page.context().request.get("/api/asset/certificate-e2e-test");
    expect(got.status()).toBe(200);
    expect(got.headers()["content-type"]).toContain("image/png");
    // Spoofed content is rejected.
    const bad = await page.context().request.put("/api/asset/certificate-e2e-test", {
      data: Buffer.from("<html>not an image</html>"),
      headers: { "Content-Type": "image/png", "x-admin-request": "1" },
    });
    expect(bad.status()).toBe(400);
  });

  test("backup creation and revision listing work", async ({ page }) => {
    await apiAuthed(page);
    const created = await page.context().request.post("/api/backups", {
      data: { label: "e2e backup" },
      headers: { "x-admin-request": "1" },
    });
    expect(created.ok()).toBeTruthy();
    const list = await (await page.context().request.get("/api/backups")).json();
    expect(list.backups.some((b) => b.label === "e2e backup")).toBeTruthy();
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Portfolio dashboard" })).toBeVisible();
    const navMenuBtn = page.getByRole("button", { name: "Menu", exact: true });
    if (await navMenuBtn.isVisible()) await navMenuBtn.click();
    await page.getByRole("button", { name: "Backups & Revisions" }).click();
    await expect(page.getByText("e2e backup").first()).toBeVisible();
  });

  test("admin sidebar navigation, overview grid, and Appearance defaults work", async ({ page }) => {
    await loginViaUi(page);
    const openNav = async () => {
      const m = page.getByRole("button", { name: "Menu", exact: true });
      if (await m.isVisible()) await m.click();
    };
    // Overview renders computed statistic cards.
    await expect(page.locator(".ov-card", { hasText: "Publications" })).toBeVisible();
    await expect(page.getByText("Profile completeness")).toBeVisible();
    // Sidebar navigation switches sections.
    await openNav();
    await page.getByRole("button", { name: "Profile", exact: true }).click();
    await expect(page.getByLabel("Full name")).toBeVisible();
    await openNav();
    await page.getByRole("button", { name: "Appearance", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Appearance" })).toBeVisible();
    for (const name of ["Midnight Editorial", "Ivory Academic", "Graphite Technology", "Forest Intelligence", "Monochrome Studio", "Classic Zellij"]) {
      await expect(page.getByRole("heading", { name: new RegExp(name) }).first()).toBeVisible();
    }
    // Setting a new site default marks the card and enables Save.
    await page.getByRole("button", { name: "Set as site default" }).first().click();
    await expect(page.getByText("will be the default theme for first-time visitors")).toBeVisible();
    await page.getByRole("button", { name: /Save changes/ }).click();
    const outcome = page.locator(".msg").first();
    await expect(outcome).toBeVisible();
    const outcomeText = ((await outcome.innerText()) || "").trim();
    const fieldErrors = await page.locator(".field-error").allInnerTexts().catch(() => []);
    expect(outcomeText.startsWith("Saved."), `Save outcome: ${outcomeText} | field errors: ${fieldErrors.join(" | ") || "none"}`).toBeTruthy();
    // Restore the shipped default through the API so other tests see factory content.
    const content = await getFullContent(page);
    content.profile.defaultTheme = "midnight-editorial";
    await putContent(page, content);
  });

  test("admin appearance is independent of the public visitor theme", async ({ page }) => {
    await page.goto("/admin");
    await page.evaluate(() => localStorage.setItem("portfolio-theme", "ivory-academic"));
    await loginViaUi(page);
    await expect(page.locator(".ad-shell")).toBeVisible();
    // Admin keeps its own dark mode even though the visitor theme is light Ivory.
    await expect(page.locator(".ad-shell")).toHaveAttribute("data-admin-mode", "dark");
    const menuBtn = page.getByRole("button", { name: "Menu", exact: true });
    if (await menuBtn.isVisible()) await menuBtn.click();
    await page.getByRole("button", { name: "Security / Session", exact: true }).click();
    await expect(page.getByText("Authentication")).toBeVisible();
    // Toggling admin mode is a local preference only.
    await page.getByRole("button", { name: /Admin: Dark/ }).click();
    await expect(page.locator(".ad-shell")).toHaveAttribute("data-admin-mode", "light");
    await page.reload();
    await expect(page.locator(".ad-shell")).toHaveAttribute("data-admin-mode", "light");
  });

  test("blog related-record picker links projects and publications by search", async ({ page }) => {
    await loginViaUi(page);
    const menuBtn = page.getByRole("button", { name: "Menu", exact: true });
    if (await menuBtn.isVisible()) await menuBtn.click();
    await page.getByRole("button", { name: "Blog", exact: true }).click();
    await page.getByRole("button", { name: /New article/ }).click();
    const fresh = page.locator("details.item").first();
    await fresh.locator("summary").click();
    await fresh.getByLabel("Title", { exact: true }).fill("E2E picker test article");
    await fresh.getByLabel(/Slug \(URL\)/).fill("e2e-picker-test-article");
    // Projects: search narrows the dropdown; Enter picks the first match.
    const projectSearch = fresh.getByPlaceholder("Search projects…");
    await projectSearch.fill("PaperSift");
    await expect(fresh.locator(".slug-option", { hasText: "PaperSift" })).toBeVisible();
    await projectSearch.press("Enter");
    await expect(fresh.locator(".chip", { hasText: "PaperSift" })).toBeVisible();
    // Publications: same flow against the publications list.
    const paperSearch = fresh.getByPlaceholder("Search publications…");
    await paperSearch.fill("Architectural Patterns");
    await expect(fresh.locator(".slug-option", { hasText: "Architectural Patterns" }).first()).toBeVisible();
    await paperSearch.press("Enter");
    await expect(fresh.locator(".chip", { hasText: "Architectural Patterns" })).toBeVisible();
    await page.getByRole("button", { name: /Save changes/ }).click();
    const outcome = page.locator(".msg").first();
    await expect(outcome).toBeVisible();
    const outcomeText = ((await outcome.innerText()) || "").trim();
    expect(outcomeText.startsWith("Saved."), `Save outcome: ${outcomeText}`).toBeTruthy();
    const content = await getFullContent(page);
    const art = (content.articles || []).find((a) => a.slug === "e2e-picker-test-article");
    expect(art, "picker article should be saved").toBeTruthy();
    expect(art.relatedProjects).toContain("papersift");
    expect(art.relatedPublications.length).toBeGreaterThan(0);
    // Cleanup.
    const clean = await getFullContent(page);
    clean.articles = (clean.articles || []).filter((a) => a.slug !== "e2e-picker-test-article");
    await putContent(page, clean);
  });

  test("blog cover image and inline image upload directly from the editor", async ({ page }) => {
    await loginViaUi(page);
    const menuBtn = page.getByRole("button", { name: "Menu", exact: true });
    if (await menuBtn.isVisible()) await menuBtn.click();
    await page.getByRole("button", { name: "Blog", exact: true }).click();
    await page.getByRole("button", { name: /New article/ }).click();
    // A new article needs a title + slug before it can save (existing editor rule).
    const fresh = page.locator("details.item").first();
    await fresh.locator("summary").click(); // expand the collapsed editor first
    await fresh.getByLabel("Title", { exact: true }).fill("E2E upload test article");
    await fresh.getByLabel(/Slug \(URL\)/).fill("e2e-upload-test-article");
    // Cover upload: file goes straight to the site's asset store, no external link.
    await page.locator("input[data-upload='cover']").first().setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: PNG_1X1 });
    await expect(page.getByText(/Cover image uploaded/)).toBeVisible();
    // Inline insert: Markdown image lands in the content at the cursor.
    await page.locator("input[data-upload='insert']").first().setInputFiles({ name: "diagram.png", mimeType: "image/png", buffer: PNG_1X1 });
    await expect(page.getByText(/Image inserted into the article content/)).toBeVisible();
    // Persist through the UI save bar.
    await page.getByRole("button", { name: /Save changes/ }).click();
    const outcome = page.locator(".msg").first();
    await expect(outcome).toBeVisible();
    const outcomeText = ((await outcome.innerText()) || "").trim();
    expect(outcomeText.startsWith("Saved."), `Save outcome: ${outcomeText}`).toBeTruthy();
    const content = await getFullContent(page);
    const art = (content.articles || []).find((a) => (a.coverImage || "").includes("/api/asset/media-"));
    expect(art, "uploaded cover image should be saved on the article").toBeTruthy();
    expect(art.content).toContain("![");
    // Cleanup: remove the throwaway draft created by this test.
    const clean = await getFullContent(page);
    clean.articles = (clean.articles || []).filter((a) => !(a.slug === art.slug && (a.coverImage || "").includes("/api/asset/media-")));
    await putContent(page, clean);
  });
});

test.describe("course studio", () => {
  test("public pages sanitize presentations and download endpoint enforces rules", async ({ page }) => {
    await apiAuthed(page);
    const content = await getFullContent(page);
    const fid = "e2efakedrivefile1"; // slug-safe: migration normalizes record ids to slugs
    content.studioCourses = [{
      title: "E2E Studio Course", slug: "e2e-studio-course", subtitle: "", description: "Studio test course.",
      academicYear: "2026-2027", semester: "1st semester", level: "", institution: "", topics: ["AI"],
      featured: false, visibility: "public",
      presentations: [
        { id: fid, title: "Public Deck", driveName: "Public Deck", description: "", kind: "slides", mimeType: "application/vnd.google-apps.presentation", driveFileId: fid, sizeBytes: 2048, modifiedTime: "2026-01-01T00:00:00.000Z", sharedPublicly: true, allowPreview: true, allowDownload: true, visibility: "public", source: "manual" },
        { id: "hidden-deck", title: "Secret Deck", driveName: "Secret Deck", description: "", kind: "pdf", mimeType: "application/pdf", driveFileId: "secretFileId12345", sizeBytes: 1024, modifiedTime: "", sharedPublicly: true, allowPreview: true, allowDownload: true, visibility: "hidden", source: "manual" },
        { id: "nodl-deck", title: "No Download Deck", driveName: "No Download Deck", description: "", kind: "pdf", mimeType: "application/pdf", driveFileId: "noDlFileId123456", sizeBytes: 1024, modifiedTime: "", sharedPublicly: false, allowPreview: true, allowDownload: false, visibility: "public", source: "manual" },
      ],
    }];
    // A lecturing course carrying a Drive materials link: saving it
    // auto-creates a linked hidden studio draft (slug taken from its title).
    content.courses = [
      ...(content.courses || []).filter((x) => x.slug !== "e2e-lecturing-course"),
      {
        id: "e2e-lecturing-course", slug: "e2e-lecturing-course", title: "E2E Lecturing Course",
        year: "2026-2027", semester: "1st semester", level: "Master 1", institution: "University of Naama",
        department: "", scope: "Full module", parts: ["Course"], status: "assigned", note: "",
        topics: [], visibility: "public",
        materialsUrl: "https://drive.google.com/drive/folders/e2efolder1234567890",
      },
    ];
    await putContent(page, content);

    await page.goto("/course-studio/e2e-studio-course");
    await expect(page.getByRole("heading", { name: "E2E Studio Course" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Public Deck/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Secret Deck/ })).toHaveCount(0);
    const html = await page.content();
    expect(html).not.toContain("secretFileId12345");
    expect(html).not.toContain("noDlFileId123456");

    const okRes = await page.context().request.get("/api/studio/download?course=e2e-studio-course&item=" + fid, { maxRedirects: 0 });
    expect(okRes.status()).toBe(302);
    expect(okRes.headers().location).toContain("uc?export=download&id=" + fid);

    const deniedRes = await page.context().request.get("/api/studio/download?course=e2e-studio-course&item=nodl-deck");
    expect(deniedRes.status()).toBe(404);

    const hiddenRes = await page.context().request.get("/api/studio/download?course=e2e-studio-course&item=hidden-deck");
    expect(hiddenRes.status()).toBe(404);

    // Preview-purpose requests obey the same server-side rules.
    const previewDenied = await page.context().request.get("/api/studio/download?course=e2e-studio-course&item=nodl-deck&purpose=preview");
    expect(previewDenied.status()).toBe(404);
    const previewHidden = await page.context().request.get("/api/studio/download?course=e2e-studio-course&item=hidden-deck&purpose=preview");
    expect(previewHidden.status()).toBe(404);

    await page.goto("/course-studio");
    await expect(page.getByRole("link", { name: /E2E Studio Course/ })).toBeVisible();

    // Lecturing button: a linked studio draft exists (auto-created by the
    // bridge on save), so the button must lead to the studio course page —
    // never straight to Drive — and that page itself handles the
    // not-yet-published state without exposing any file data.
    await page.goto("/lecturing");
    await expect(page.locator('a[href="/course-studio/e2e-lecturing-course"]')).toBeVisible();
    await expect(page.locator('a[href*="e2efolder1234567890"]')).toHaveCount(0);

    await page.goto("/course-studio/e2e-lecturing-course");
    await expect(page.getByRole("heading", { name: "Course materials" })).toBeVisible();
    await expect(page.getByText(/not been published yet/i)).toBeVisible();
    const draftHtml = await page.content();
    expect(draftHtml).not.toContain("e2efolder1234567890");

    const missingRes = await page.context().request.get("/course-studio/does-not-exist");
    expect(missingRes.status()).toBe(404);

    // Course Studio is surfaced via the Teaching dropdown in the main navigation.
    await expect(page.locator('.nav-links a[href="/course-studio"]')).toHaveCount(1);
  });
});

test.describe("drive sync endpoint", () => {
  test("rejects unauthenticated, invalid and unconfigured requests cleanly (never 500)", async ({ page }) => {
    const anon = await page.context().request.post("/api/drive/sync", {
      data: { input: "x", presentations: [] },
      headers: { "x-admin-request": "1" },
    });
    expect(anon.status()).toBe(401);

    await apiAuthed(page);
    const bad = await page.context().request.post("/api/drive/sync", {
      data: { input: "not a drive link", presentations: [] },
      headers: { "x-admin-request": "1" },
    });
    expect(bad.status()).toBe(400);

    // No GOOGLE_DRIVE_* env in CI: a well-formed request gets the designed
    // 503 with a JSON error — regression test for the status-object bug
    // that turned this into a bare 500.
    const unconfigured = await page.context().request.post("/api/drive/sync", {
      data: { input: "https://drive.google.com/drive/folders/1AbCdefGhijKlmnop", presentations: [] },
      headers: { "x-admin-request": "1" },
    });
    expect(unconfigured.status()).toBe(503);
    expect((await unconfigured.json()).error).toContain("not configured");
  });
});
