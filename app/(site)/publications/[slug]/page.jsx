import { notFound } from "next/navigation";
import { getPublicContent, safeUrl, fmtDate } from "../../../../lib/content";
import { Crumbs } from "../../../../components/PageBits";
import { Tags } from "../../../../components/Cards";
import { CopyButton } from "../../../../components/Client";
import { PUBLICATION_STATUS_LABELS, citationText, bibtexText, doiUrl, authorList, fillTemplate, pickLabel } from "../../../../lib/format";
import { publicationJsonLd, breadcrumbJsonLd, jsonLdScript } from "../../../../lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const c = await getPublicContent().catch(() => null);
  const pub = (c?.papers || []).find((x) => x.slug === slug);
  if (!pub) return { title: c?.site?.copy?.publicationDetail?.notFoundTitle || "Publication not found", robots: { index: false, follow: false } };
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
  const relatedArticles = (c.articles || []).filter((a) => (a.relatedPublications || []).includes(slug));
  const copy = c.site?.copy?.publicationDetail || {};
  const common = c.site?.copy?.common || {};
  const labels = c.site?.labels || {};
  const statusLabel = pickLabel(labels.publicationStatuses, pub.status || "published", PUBLICATION_STATUS_LABELS);

  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      publicationJsonLd(pub),
      breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Publications", path: "/publications" }, { name: pub.title }], true),
    ],
  };

  const metaRows = [
    [copy.statusLabel || "Status", statusLabel],
    [copy.typeLabel || "Type", pub.type],
    [copy.venueLabel || "Venue", pub.venue],
    [copy.publisherMetaLabel || "Publisher", pub.publisher],
    [copy.dateLabel || "Date", fmtDate(pub.year, pub.month)],
    [copy.pagesLabel || "Pages", pub.pages],
    [copy.isbnLabel || "ISBN", pub.isbn],
  ].filter(([, v]) => v);

  const themes = (pub.tags || []).filter(Boolean);
  const takeaway = String(pub.takeaway || "").trim() || (relatedProject?.summary
    ? fillTemplate(copy.takeawayTemplateProject || "", { projectTitle: relatedProject.title, projectSummary: relatedProject.summary })
    : themes.length
      ? fillTemplate(copy.takeawayTemplateThemes || "", { themes: themes.join(", ") })
      : copy.takeawayTemplateDefault || "");

  return (
    <div className="w">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(ld) }} />
      <div className="page-head">
        <Crumbs ariaLabel={common.breadcrumbLabel} items={[{ name: common.homeLabel || "Home", path: "/" }, { name: c.site?.copy?.publications?.title || "Publications", path: "/publications" }, { name: "Publication" }]} />
      </div>

      <div className="pub-layout">
        <div>
          <p style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
            <span className={`badge${pub.status && pub.status !== "published" ? " blue" : ""}`}>{statusLabel}</span>
            {pub.featured && <span className="badge amber">{copy.featuredLabel || common.featuredLabel || "Featured"}</span>}
          </p>
          <h1 style={{ fontSize: "clamp(1.8rem,3.6vw,2.6rem)" }}>{pub.title}</h1>
          <p className="meta" style={{ marginTop: 14 }}>
            {authorList(pub).join(", ")}
            <br />
            {[pub.venue, pub.type, fmtDate(pub.year, pub.month)].filter(Boolean).join(" · ")}
          </p>
          <div className="hero-actions">
            {publisherUrl && <a className="btn primary small" href={safeUrl(publisherUrl)} target="_blank" rel="noopener noreferrer">{copy.publisherLabel || "Publisher page"} ↗</a>}
            {doi && <a className="btn small" href={doi} target="_blank" rel="noopener noreferrer">{copy.doiLabel || "DOI"}: {String(pub.doi).replace(/^https?:\/\/doi\.org\//i, "")}</a>}
            {safeUrl(pub.pdfUrl) !== "#" && <a className="btn small" href={safeUrl(pub.pdfUrl)} target="_blank" rel="noopener noreferrer">{copy.pdfLabel || "PDF"} ↗</a>}
          </div>

          <h2 style={{ fontSize: "1.4rem", margin: "10px 0 12px" }}>{copy.abstractTitle || "Abstract"}</h2>
          {pub.abstract ? (
            <p style={{ color: "var(--muted)" }}>{pub.abstract}</p>
          ) : (
            <p style={{ color: "var(--muted)" }}>
              {fillTemplate(copy.abstractFallbackTemplate || "", { doiNote: doi ? copy.doiNote || "" : "" })}</p>
          )}

          <div className="takeaway">
            <p className="annotation" style={{ margin: "0 0 10px" }}>{copy.takeawayTitle || "Why it matters in practice"}</p>
            <p style={{ margin: 0, color: "var(--muted)" }}>{takeaway}</p>
            <p className="meta" style={{ marginTop: 12 }}>
              <a href={relatedProject ? `/research#${relatedProject.slug}` : "/research"}>{copy.researchProgrammeLabel || "Research programme"} →</a>
            </p>
          </div>

          <div style={{ marginTop: 24 }}><Tags tags={pub.tags} /></div>
          <p style={{ marginTop: 28 }}><a href="/publications">← {copy.allPublicationsLabel || "All publications"}</a></p>
        </div>

        <aside className="pub-aside" aria-label="Publication record and citation">
          <p className="annotation" style={{ margin: "0 0 6px" }}>{copy.recordTitle || "Record"}</p>
          <dl className="spec">
            {metaRows.map(([k, v]) => (
              <div className="spec-row" key={k}><dt>{k}</dt><dd>{String(v)}</dd></div>
            ))}
          </dl>
          {doi && (
            <p className="meta" style={{ marginTop: 14 }}>
              {copy.doiLabel || "DOI"} <a href={doi} target="_blank" rel="noopener noreferrer">{String(pub.doi).replace(/^https?:\/\/doi\.org\//i, "")} ↗</a>
            </p>
          )}

          <p className="annotation" style={{ margin: "26px 0 4px" }}>{copy.citeTitle || "Cite this work"}</p>
          <p className="meta">{copy.apaLabel || "APA citation"}</p>
          <div className="cite-box" style={{ marginBottom: 10 }}>{citationText(pub)}</div>
          <CopyButton text={citationText(pub)} label={copy.copyCitationLabel || "Copy citation"} />
          <p className="meta" style={{ marginTop: 20 }}>{copy.bibtexLabel || "BibTeX"}</p>
          <div className="cite-box" style={{ marginBottom: 10 }}>{bibtexText(pub)}</div>
          <CopyButton text={bibtexText(pub)} label={copy.copyBibtexLabel || "Copy BibTeX"} />

          {(relatedProject || relatedArticles.length > 0) && (
            <>
              <p className="annotation" style={{ margin: "26px 0 10px" }}>{copy.relatedTitle || "Related"}</p>
              {relatedProject && (
                <p className="meta" style={{ marginTop: 0 }}>
                  {copy.researchProjectLabel || "Research project:"} <a href={`/research#${relatedProject.slug}`}>{relatedProject.title} →</a>
                </p>
              )}
              {relatedArticles.length > 0 && (
                <p className="meta">
                  {copy.blogLabel || "From the blog:"}{" "}
                  {relatedArticles.map((a, i) => (
                    <span key={a.slug}>{i ? " · " : ""}<a href={`/blog/${a.slug}`}>{a.title}</a></span>
                  ))}
                </p>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
