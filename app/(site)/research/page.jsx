import { getPublicContent, safeUrl } from "../../../lib/content";
import { DiagramCaption } from "../../../components/Motif";
import { SectionHeading, PublicationItem, Tags } from "../../../components/Cards";
import { Crumbs } from "../../../components/PageBits";
import { collaborators, PUBLICATION_STATUS_LABELS, fillTemplate, pickLabel } from "../../../lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const c = await getPublicContent().catch(() => null);
  const copy = c?.site?.copy?.research || {};
  return {
    title: copy.seoTitle || "Research",
    description: copy.seoDescription || undefined,
    alternates: { canonical: "/research" },
  };
}

const dateKey = (p) => `${p.year || "0000"}-${String(p.month || "00").padStart(2, "0")}`;

export default async function ResearchPage() {
  const c = await getPublicContent();
  const p = c.profile || {};
  const ct = c.contact || {};
  const copy = c.site?.copy?.research || {};
  const common = c.site?.copy?.common || {};
  const labels = c.site?.labels || {};
  const questions = (c.researchQuestions || []).filter((q) => q?.visibility !== "hidden" && q?.question);
  const papers = [...(c.papers || [])].sort((a, b) => dateKey(b).localeCompare(dateKey(a)));
  const byStatus = new Map();
  for (const pub of papers) {
    const s = pub.status || "published";
    if (!byStatus.has(s)) byStatus.set(s, []);
    byStatus.get(s).push(pub);
  }
  const collabs = collaborators(papers, p.name);
  const scholar = (ct.links || []).find((l) => /scholar/i.test(l[0]));
  const rg = (ct.links || []).find((l) => /researchgate/i.test(l[0]));

  return (
    <div className="w">
      <div className="page-head">
        <Crumbs ariaLabel={common.breadcrumbLabel} items={[{ name: common.homeLabel || "Home", path: "/" }, { name: copy.title || "Research" }]} />
        <p className="annotation" style={{ marginBottom: 12 }}>{copy.eyebrow || "Research / 01"}</p>
        <h1>{copy.title || "Understanding how intelligent systems improve"}</h1>
        <p className="lede">{p.researchFocus}</p>
      </div>

      <section className="block">
        <div className="cols">
          <div>
            <SectionHeading index={copy.overviewIndex || "OVERVIEW"} title={copy.overviewTitle || "A coherent programme, not a list of topics"} />
            <p><b>{copy.focusLabel || "Focus."}</b> {p.researchFocus}</p>
            <p><b>{copy.areasLabel || "Areas."}</b> {p.researchAreas}</p>
            <p style={{ marginTop: 18 }}>{copy.interlockText || ""}</p>
            <dl className="spec" style={{ marginTop: 24 }}>
              <div className="spec-row"><dt>{copy.doctoralHomeLabel || "Doctoral home"}</dt><dd>{copy.doctoralHomeText || ""}</dd></div>
              <div className="spec-row"><dt>{copy.recordLabel || "Record"}</dt><dd>{fillTemplate(copy.recordTemplate || "", { count: papers.length })}</dd></div>
              <div className="spec-row"><dt>{copy.externalRecordLabel || "External record"}</dt><dd>
                {scholar && <a href={safeUrl(scholar[1])} target="_blank" rel="noopener noreferrer">{scholar[0]} ↗</a>}
                {scholar && rg ? " · " : ""}
                {rg && <a href={safeUrl(rg[1])} target="_blank" rel="noopener noreferrer">{rg[0]} ↗</a>}
              </dd></div>
            </dl>
          </div>
          <DiagramCaption caption={copy.diagramCaption || ""} />
        </div>
      </section>

      <section className="block">
        <SectionHeading index={copy.questionsIndex || "QUESTIONS"} title={copy.questionsTitle || "Research questions"} />
        <div className="rows">
          {questions.map((q, i) => (
            <div className="row-item" key={q.id || q.question}>
              <div className="meta">RQ-{String(i + 1).padStart(2, "0")}</div>
              <div>
                <h3 style={{ margin: 0 }}>{q.question}</h3>
                <p style={{ color: "var(--muted)", margin: "6px 0 0" }}>{q.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="block">
        <SectionHeading index={copy.themesIndex || "THEMES"} title={copy.themesTitle || "Research themes & projects"} />
        {(c.researchProjects || []).map((r) => (
          <article className="row-item" id={r.slug} key={r.slug} style={{ scrollMarginTop: 100 }}>
            <div>
              <span className="badge plain">{pickLabel(labels.researchProjectStatuses, r.status || "active", {}) || String(r.status || "active").replace(/-/g, " ")}</span>
              <div style={{ marginTop: 12 }}><Tags tags={r.themes} /></div>
            </div>
            <div>
              <h3>{r.title}</h3>
              <p style={{ color: "var(--muted)" }}>{r.description || r.summary}</p>
              {(r.relatedPublications || []).length > 0 && (
                <p className="meta">
                  {copy.relatedPublicationsLabel || "Related publications:"}{" "}
                  {r.relatedPublications.map((slug, i) => {
                    const pub = papers.find((x) => x.slug === slug);
                    return pub ? <span key={slug}>{i ? " · " : ""}<a href={`/publications/${slug}`}>{pub.title}</a></span> : null;
                  })}
                </p>
              )}
            </div>
          </article>
        ))}

        {(c.researchMap || []).length > 0 && (
          <>
            <h3 style={{ fontSize: "1.3rem", margin: "34px 0 12px" }}>{copy.researchMapHeading || "Research map"}</h3>
            <dl className="spec">
              <div className="spec-row"><dt>{p.researchRoot || "Intelligent agents"}</dt><dd>{copy.researchMapCentreNote || ""}</dd></div>
              {c.researchMap.map((m, i) => (
                <div className="spec-row" key={i}><dt>{m.label}</dt><dd>{m.note}</dd></div>
              ))}
            </dl>
          </>
        )}
      </section>

      <section className="block">
        <SectionHeading index={copy.publicationsIndex || "PUBLICATIONS"} title={copy.publicationsTitle || "Publications"} moreHref="/publications" moreLabel={copy.publicationsMoreLabel || "Publication records"} />
        {[...byStatus.entries()].map(([status, items]) => (
          <div key={status} style={{ marginBottom: 28 }}>
            <p className="sem">{pickLabel(labels.publicationStatuses, status, PUBLICATION_STATUS_LABELS)} ({items.length})</p>
            {items.map((x) => <PublicationItem key={x.slug} pub={x} labels={labels} />)}
          </div>
        ))}
      </section>

      <section className="block">
        <SectionHeading index={copy.trajectoryIndex || "TRAJECTORY"} title={copy.trajectoryTitle || "Research evolution"} />
        <ol className="tl">
          {(c.evolution || []).map((e, i) => (
            <li key={e.id || i}><span className="d">{e.date}</span><p>{e.text}</p></li>
          ))}
        </ol>
      </section>

      <section className="block" style={{ borderBottom: 0 }}>
        <SectionHeading index={copy.collaborationIndex || "COLLABORATION"} title={copy.collaborationTitle || "Collaborators & community"} />
        <div className="cols">
          <div>
            <p>{copy.collaboratorsIntro || ""}</p>
            <dl className="spec" style={{ marginTop: 18 }}>
              {collabs.map((co) => (
                <div className="spec-row" key={co.name}><dt>{co.name}</dt><dd>{fillTemplate(copy.collaboratorCountTemplate || "", { count: co.count, plural: co.count > 1 ? "s" : "" })}</dd></div>
              ))}
            </dl>
          </div>
          <div>
            <h3 style={{ fontSize: "1.25rem", marginBottom: 10 }}>{copy.openToHeading || "Open to"}</h3>
            <ul style={{ color: "var(--muted)", paddingLeft: 18, margin: 0 }}>
              {(copy.openToItems || []).map((item) => <li key={item}>{item}</li>)}
            </ul>
            <p style={{ marginTop: 18 }}>
              {copy.academicContactLabel || "Academic contact:"} <a href={`mailto:${ct.academicEmail}`}>{ct.academicEmail}</a>
            </p>
            <p className="meta">{copy.engineeringNotePrefix || ""} <a href="/engineering">{copy.engineeringLinkLabel || "Engineering"}</a>{copy.engineeringNoteSuffix || ""}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
