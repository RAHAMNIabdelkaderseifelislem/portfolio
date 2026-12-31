import { getPublicContent, safeUrl } from "../../../lib/content";
import { DiagramCaption } from "../../../components/Motif";
import { SectionHeading, PublicationItem, Tags } from "../../../components/Cards";
import { Crumbs } from "../../../components/PageBits";
import { collaborators, PUBLICATION_STATUS_LABELS } from "../../../lib/format";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Research",
  description:
    "PhD research on generative AI methods for autonomous, self-improving agents: retention, adaptation, catastrophic forgetting and evaluation — publications, themes and collaborations.",
  alternates: { canonical: "/research" },
};

const QUESTIONS = [
  ["What changes when an agent improves?", "Self-improvement is often asserted and rarely isolated. The programme decomposes it into mechanisms — stochastic variation, selection, retention — and asks which component actually changed."],
  ["What is retained, and what is forgotten?", "Continual learning fails quietly: new behaviour overwrites old competence. Retention is treated as an explicit architectural component with measurable costs, not as a default."],
  ["How should agents adapt when the world will not sit still?", "In non-stationary, multi-agent settings, fixed strategies decay. Monitoring-based adaptation (MIND-META) makes strategy follow observed collaboration health."],
  ["How would we know any of this is true?", "Evaluation is part of the architecture: boundary-condition analysis, whole-system protocols, and privacy as a design constraint rather than an afterthought."],
];

const dateKey = (p) => `${p.year || "0000"}-${String(p.month || "00").padStart(2, "0")}`;

export default async function ResearchPage() {
  const c = await getPublicContent();
  const p = c.profile || {};
  const ct = c.contact || {};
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
        <Crumbs items={[{ name: "Home", path: "/" }, { name: "Research" }]} />
        <p className="annotation" style={{ marginBottom: 12 }}>Research / 01</p>
        <h1>Understanding how intelligent systems improve</h1>
        <p className="lede">{p.researchFocus}</p>
      </div>

      <section className="block">
        <div className="cols">
          <div>
            <SectionHeading index="OVERVIEW" title="A coherent programme, not a list of topics" />
            <p><b>Focus.</b> {p.researchFocus}</p>
            <p><b>Areas.</b> {p.researchAreas}</p>
            <p style={{ marginTop: 18 }}>
              The interests interlock: <b>generative AI</b> supplies the candidate behaviours;
              <b> cognitive architectures and memory</b> decide what persists; <b>continual learning</b> is
              where persistence is tested (and where catastrophic forgetting wins if nobody is watching);
              <b> meta-reflection</b> monitors the whole arrangement; and <b>reliability and evaluation</b>
              are how any of it earns belief. Autonomous and semi-autonomous systems are the setting in
              which these questions stop being academic.
            </p>
            <dl className="spec" style={{ marginTop: 24 }}>
              <div className="spec-row"><dt>Doctoral home</dt><dd>University of Naama – Salhi Ahmed — PhD, Computer Science (Artificial Intelligence)</dd></div>
              <div className="spec-row"><dt>Record</dt><dd>{papers.length} publications: journal article, book chapter and conference papers (2025–2026)</dd></div>
              <div className="spec-row"><dt>External record</dt><dd>
                {scholar && <a href={safeUrl(scholar[1])} target="_blank" rel="noopener noreferrer">Google Scholar ↗</a>}
                {scholar && rg ? " · " : ""}
                {rg && <a href={safeUrl(rg[1])} target="_blank" rel="noopener noreferrer">ResearchGate ↗</a>}
              </dd></div>
            </dl>
          </div>
          <DiagramCaption />
        </div>
      </section>

      <section className="block">
        <SectionHeading index="QUESTIONS" title="Research questions" />
        <div className="rows">
          {QUESTIONS.map(([q, body], i) => (
            <div className="row-item" key={q}>
              <div className="meta">RQ-{String(i + 1).padStart(2, "0")}</div>
              <div>
                <h3 style={{ margin: 0 }}>{q}</h3>
                <p style={{ color: "var(--muted)", margin: "6px 0 0" }}>{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="block">
        <SectionHeading index="THEMES" title="Research themes & projects" />
        {(c.researchProjects || []).map((r) => (
          <article className="row-item" id={r.slug} key={r.slug} style={{ scrollMarginTop: 100 }}>
            <div>
              <span className="badge plain">{(r.status || "active").replace(/-/g, " ")}</span>
              <div style={{ marginTop: 12 }}><Tags tags={r.themes} /></div>
            </div>
            <div>
              <h3>{r.title}</h3>
              <p style={{ color: "var(--muted)" }}>{r.description || r.summary}</p>
              {(r.relatedPublications || []).length > 0 && (
                <p className="meta">
                  Related publications:{" "}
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
            <h3 style={{ fontSize: "1.3rem", margin: "34px 0 12px" }}>Research map</h3>
            <dl className="spec">
              <div className="spec-row"><dt>{p.researchRoot || "Intelligent agents"}</dt><dd>The centre every thread below feeds into — or fails against.</dd></div>
              {c.researchMap.map((m, i) => (
                <div className="spec-row" key={i}><dt>{m.label}</dt><dd>{m.note}</dd></div>
              ))}
            </dl>
          </>
        )}
      </section>

      <section className="block">
        <SectionHeading index="PUBLICATIONS" title="Publications" moreHref="/publications" moreLabel="Publication records" />
        {[...byStatus.entries()].map(([status, items]) => (
          <div key={status} style={{ marginBottom: 28 }}>
            <p className="sem">{PUBLICATION_STATUS_LABELS[status] || status} ({items.length})</p>
            {items.map((x) => <PublicationItem key={x.slug} pub={x} />)}
          </div>
        ))}
      </section>

      <section className="block">
        <SectionHeading index="TRAJECTORY" title="Research evolution" />
        <ol className="tl">
          {(c.evolution || []).map((e, i) => (
            <li key={e.id || i}><span className="d">{e.date}</span><p>{e.text}</p></li>
          ))}
        </ol>
      </section>

      <section className="block" style={{ borderBottom: 0 }}>
        <SectionHeading index="COLLABORATION" title="Collaborators & community" />
        <div className="cols">
          <div>
            <p>
              Co-authors across the publication record — the local research community at the University of
              Naama – Salhi Ahmed, the University of Saida, and national conferences (NCMAI’26, NCIIT’26) where
              much of this work was first presented and challenged.
            </p>
            <dl className="spec" style={{ marginTop: 18 }}>
              {collabs.map((co) => (
                <div className="spec-row" key={co.name}><dt>{co.name}</dt><dd>{co.count} co-authored publication{co.count > 1 ? "s" : ""}</dd></div>
              ))}
            </dl>
          </div>
          <div>
            <h3 style={{ fontSize: "1.25rem", marginBottom: 10 }}>Open to</h3>
            <ul style={{ color: "var(--muted)", paddingLeft: 18, margin: 0 }}>
              <li>Research collaboration on adaptive and self-improving agents</li>
              <li>Reviewing and programme committees in AI and intelligent systems</li>
              <li>Supervision discussions and academic exchanges</li>
            </ul>
            <p style={{ marginTop: 18 }}>
              Academic contact: <a href={`mailto:${ct.academicEmail}`}>{ct.academicEmail}</a>
            </p>
            <p className="meta">Experimental and implementation work is documented under <a href="/engineering">Engineering</a>, in its research-implementation category.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
