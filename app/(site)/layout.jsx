import { getPublicContent } from "../../lib/content";
import { SiteHeader } from "../../components/SiteChrome";
import { BrandLockup } from "../../components/Brand";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }) {
  let content = null;
  try { content = await getPublicContent(); } catch { content = null; }
  const p = content?.profile || {};
  const ct = content?.contact || {};
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader shortName={p.shortName} defaultTheme={p.defaultTheme} />
      <main id="main">{children}</main>
      <footer className="site">
        <div className="w footer-grid">
          <div>
            <BrandLockup />
            <div className="meta" style={{ marginTop: 8 }}>AI Researcher, Engineer &amp; Advisor · University of Naama – Salhi Ahmed</div>
          </div>
          <nav aria-label="Footer" style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
            <a href="/publications" className="meta" style={{ textDecoration: "none" }}>Publications</a>
            <a href="/services" className="meta" style={{ textDecoration: "none" }}>Services</a>
            <a href="/lecturing" className="meta" style={{ textDecoration: "none" }}>Lecturing</a>
            <a href="/course-studio" className="meta" style={{ textDecoration: "none" }}>Course Studio</a>
            {(ct.links || []).map((l) => (
              <a key={l[0]} href={l[1]} target="_blank" rel="noopener noreferrer" className="meta" style={{ textDecoration: "none" }}>{l[0]} ↗</a>
            ))}
            <a href="/rss.xml" className="meta" style={{ textDecoration: "none" }}>RSS</a>
          </nav>
          <p className="fine" style={{ flexBasis: "100%" }}>
            © {new Date().getFullYear()} {p.name || "AbdElKader Seif El Islem Rahmani"}. This site is the canonical portfolio;
            Google Scholar, ResearchGate, LinkedIn and GitHub hold the deeper records.
          </p>
        </div>
      </footer>
    </>
  );
}
