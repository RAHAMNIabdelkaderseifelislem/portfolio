import { getPublicContent, safeUrl } from "../../lib/content";
import { fillTemplate } from "../../lib/format";
import { SiteHeader } from "../../components/SiteChrome";
import { BrandLockup } from "../../components/Brand";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }) {
  let content = null;
  try { content = await getPublicContent(); } catch { content = null; }
  const p = content?.profile || {};
  const ct = content?.contact || {};
  const site = content?.site || {};
  const headerCopy = site.copy?.header || {};
  const footerCopy = site.copy?.footer || {};
  const navigationItems = (content?.navigationItems || []).filter((n) => n?.visibility !== "hidden");
  const footerLinks = navigationItems.filter((n) => n.group === "footer");
  const wordmark = String(p.name || "").trim().split(/\s+/).filter(Boolean).pop()?.toUpperCase() || "RAHMANI";
  const copyright = fillTemplate(footerCopy.copyrightTemplate || "", {
    year: new Date().getFullYear(),
    name: p.name || "",
  });
  return (
    <>
      <a className="skip-link" href="#main">{headerCopy.skipLink || "Skip to main content"}</a>
      <SiteHeader
        shortName={p.shortName}
        defaultTheme={p.defaultTheme}
        navigationItems={navigationItems}
        teachingLabel={site.teachingMenuLabel || "Teaching"}
        profileName={p.name}
        headerCopy={headerCopy}
      />
      <main id="main">{children}</main>
      <footer className="site">
        <div className="w footer-grid">
          <div>
            <BrandLockup wordmark={wordmark} sub={p.name} />
            {footerCopy.tagline && <div className="meta" style={{ marginTop: 8 }}>{footerCopy.tagline}</div>}
          </div>
          <nav aria-label={footerCopy.ariaLabel || "Footer"} style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
            {footerLinks.map((n) => (
              <a key={n.id || n.href} href={n.href} className="meta" style={{ textDecoration: "none" }}>{n.label}</a>
            ))}
            {(ct.links || []).map((l) => (
              <a key={l[0]} href={safeUrl(l[1])} target="_blank" rel="noopener noreferrer" className="meta" style={{ textDecoration: "none" }}>{l[0]} ↗</a>
            ))}
          </nav>
          {copyright && (
            <p className="fine" style={{ flexBasis: "100%" }}>{copyright}</p>
          )}
        </div>
      </footer>
    </>
  );
}
