import { notFound } from "next/navigation";
import { getPublicContent, safeUrl, fmtDate } from "../../../../lib/content";
import { Crumbs } from "../../../../components/PageBits";
import { Tags } from "../../../../components/Cards";
import { CopyButton } from "../../../../components/Client";
import { PUBLICATION_STATUS_LABELS, citationText, bibtexText, doiUrl, authorList } from "../../../../lib/format";
import { publicationJsonLd, breadcrumbJsonLd, jsonLdScript } from "../../../../lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const c = await getPublicContent().catch(() => null);
  const pub = (c?.papers || []).find((x) => x.slug === slug);
  if (!pub) return { title: "Publication not found", robots: { index: false, follow: false } };
  const description = pub.abstract || `${authorList(pub).join(", ")} — ${[pub.venue, pub.type, pub.year].filter(Boolean).join(" · ")}`;
  return {
    title: pub.title,
    description,
    alternates: { canonical: `/publications/${slug}` },
    openGraph: { type: "article", title: pub.title, description, url: `/publications/${slug}` },
    twitter: { card: "summary", title: pub.title, description },
  };
}

export default async function PublicationPage({ params }) {
  const { slug } = await params;
  const c = await getPublicContent();
  const pub = (c.papers || []).find((x) => x.slug === slug);
  if (!pub) notFound();

  const doi = doiUrl(pub.doi);
  const publisherUrl = safeUrl(pub.url) !== "#" ? pub.url : doi;
  const relatedProject = pub.relatedResearchProject
    ? (c.researchProjects || []).find((r) => r.slug === pub.relatedResearchProject)
    : (c.researchProjects || []).find((r) => (r.relatedPublications || []).includes(slug));
  const statusLabel = PUBLICATION_STATUS_LABELS[pub.status] || pub.status || "Published";

  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      publicationJsonLd(pub),
      breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Publications", path: "/publications" }, { name: pub.title }], true),
    ],
  };

  const metaRows = [
    ["Status", statusLabel],
    ["Type", pub.type],
    ["Venue", pub.venue],
    ["Publisher", pub.publisher],
    ["Date", fmtDate(pub.year, pub.month)],
    ["Pages", pub.pages],
    ["ISBN", pub.isbn],
    ["Authors", authorList(pub).join(", ")],
  ].filter(([, v]) => v);

  return (
    <div className="w">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(ld) }} />
      <div className="page-head reading">
        <Crumbs items={[{ name: "Home", path: "/" }, { name: "Publications", path: "/publications" }, { name: "Publication" }]} />
        <p style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
          <span className={`badge${pub.status && pub.status !== "published" ? " blue" : ""}`}>{statusLabel}</span>
          {pub.featured && <span className="badge amber">Featured</span>}
        </p>
        <h1 style={{ fontSize: "clamp(1.8rem,3.6vw,2.6rem)" }}>{pub.title}</h1>
        <p className="meta" style={{ marginTop: 14 }}>
          {authorList(pub).join(", ")}
          <br />
          {[pub.venue, pub.type, fmtDate(pub.year, pub.month)].filter(Boolean).join(" · ")}
        </p>
        <div className="hero-actions">
          {publisherUrl && <a className="btn primary small" href={safeUrl(publisherUrl)} target="_blank" rel="noopener noreferrer">Publisher page ↗</a>}
          {doi && <a className="btn small" href={doi} target="_blank" rel="noopener noreferrer">DOI: {String(pub.doi).replace(/^https?:\/\/doi\.org\//i, "")}</a>}
          {safeUrl(pub.pdfUrl) !== "#" && <a className="btn small" href={safeUrl(pub.pdfUrl)} target="_blank" rel="noopener noreferrer">PDF ↗</a>}
        </div>
      </div>

      <div className="reading" style={{ paddingBottom: 16 }}>
        <h2 style={{ fontSize: "1.4rem", margin: "10px 0 12px" }}>Abstract</h2>
        {pub.abstract ? (
          <p style={{ color: "var(--muted)" }}>{pub.abstract}</p>
        ) : (
          <p style={{ color: "var(--muted)" }}>
            No abstract is stored with this record. The publisher page{doi ? " (linked via the DOI above)" : ""} carries the
            version of record and its abstract where the publisher provides one.
          </p>
        )}

        <dl className="spec" style={{ marginTop: 28 }}>
          {metaRows.map(([k, v]) => (
            <div className="spec-row" key={k}><dt>{k}</dt><dd>{String(v)}</dd></div>
          ))}
        </dl>
        <div style={{ marginTop: 10 }}><Tags tags={pub.tags} /></div>

        <h2 style={{ fontSize: "1.4rem", margin: "36px 0 4px" }}>Cite this work</h2>
        <p className="meta">Plain citation</p>
        <div className="cite-box">{citationText(pub)}</div>
        <CopyButton text={citationText(pub)} label="Copy citation" />
        <p className="meta" style={{ marginTop: 20 }}>BibTeX</p>
        <div className="cite-box">{bibtexText(pub)}</div>
        <CopyButton text={bibtexText(pub)} label="Copy BibTeX" />

        {relatedProject && (
          <p style={{ marginTop: 30 }}>
            Part of the research project <a href={`/research#${relatedProject.slug}`}>{relatedProject.title}</a>.
          </p>
        )}
        <p style={{ marginTop: 18 }}><a href="/publications">← All publications</a></p>
      </div>
    </div>
  );
}
