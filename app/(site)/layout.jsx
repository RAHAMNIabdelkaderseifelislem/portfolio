import { getPublicContent } from "../../lib/content";
import { SiteHeader } from "../../components/SiteChrome";
import { StarMark } from "../../components/Motif";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }) {
  let content = null;
  try { content = await getPublicContent(); } catch { content = null; }
  const p = content?.profile || {};
  const ct = content?.contact || {};
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <SiteHeader shortName={p.shortName} />
      <main id="main">{children}</main>
      <footer className="site">
        <div className="w footer-grid">
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <StarMark />
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{p.name || "AbdElKader Seif El Islem Rahmani"}</div>
              <div className="meta">AI Researcher &amp; Engineer · University of Naama – Salhi Ahmed</div>
            </div>
          </div>
          <nav aria-label="Footer" style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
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
