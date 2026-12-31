import { getPublicContent } from "../../../lib/content";
import { SectionHeading, ProjectCard, Tags } from "../../../components/Cards";
import { Crumbs } from "../../../components/PageBits";
import { PROJECT_CATEGORY_LABELS } from "../../../lib/format";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Engineering",
  description:
    "Production AI engineering: LLM applications, agentic systems, RAG, FastAPI backends on PostgreSQL, Docker and CI/CD — case studies, open-source and research implementations.",
  alternates: { canonical: "/engineering" },
};

const LOOP = [
  ["Research", "The question worth answering, stated precisely enough to be wrong."],
  ["Architecture", "Components, boundaries and failure modes before code."],
  ["Implementation", "Typed, tested, reviewable — FastAPI, PostgreSQL, Docker."],
  ["Experiment", "Measured against a baseline, not against hope."],
  ["Deployment", "CI/CD, observability, rollback that is boring on purpose."],
  ["Improvement", "Production evidence feeds the next research question."],
];

export default async function EngineeringPage() {
  const c = await getPublicContent();
  const projects = c.projects || [];
  const categories = [...new Set(projects.map((x) => x.category || "independent"))];
  const ordered = ["production", "prototype", "open-source", "research-implementation", "independent", "private"].filter((x) => categories.includes(x));

  return (
    <div className="w">
      <div className="page-head">
        <Crumbs items={[{ name: "Home", path: "/" }, { name: "Engineering" }]} />
        <p className="annotation" style={{ marginBottom: 12, color: "var(--accent2)" }}>Engineering / 02</p>
        <h1>Building systems that survive production</h1>
        <p className="lede">
          Research asks what agents can become; engineering finds out what survives contact with production.
          This page is the evidence: production platforms, personal and open-source projects, and research
          implementations — with architecture and results stated plainly and code linked where it is public.
        </p>
        <div className="chip-row" aria-label="Project categories">
          {ordered.map((cat) => (
            <a key={cat} className="chip" href={`#cat-${cat}`}>
              {PROJECT_CATEGORY_LABELS[cat] || cat} ({projects.filter((x) => (x.category || "independent") === cat).length})
            </a>
          ))}
          <a className="chip" href="https://github.com/RAHAMNIabdelkaderseifelislem/" target="_blank" rel="noopener noreferrer">GitHub profile ↗</a>
        </div>
      </div>

      <section className="block">
        <SectionHeading index="LOOP" title="Research → production, deliberately" />
        <div className="steps">
          {LOOP.map(([t, body], i) => (
            <div className="step" key={t}>
              <span className="n">{String(i + 1).padStart(2, "0")}</span>
              <b>{t}</b>
              <span>{body}</span>
            </div>
          ))}
        </div>
        <p className="meta" style={{ marginTop: 14 }}>
          Context for the figures on this site: 70+ production releases and 99.9% uptime describe the Systelium
          platform engagement; 30+ backend endpoints are part of that same production record.
        </p>
      </section>

      <section className="block">
        <SectionHeading index="PRODUCTION" title="Production engineering experience" />
        <div className="rows">
          {(c.experience || []).map((e, i) => (
            <div className="row-item" key={e.id || i}>
              <div>
                <h3>{e.org}</h3>
                <div className="meta">{e.role}<br />{e.period}</div>
                {(e.technologies || []).length > 0 && <div style={{ marginTop: 8 }}><Tags tags={e.technologies} /></div>}
              </div>
              <div>
                {(e.lines || []).map((l, j) => (
                  <p key={j} style={{ margin: "0 0 8px" }}><b>{l[0]}.</b> {l[1]}</p>
                ))}
                {e.footnote && <p className="meta">{e.footnote}</p>}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="block">
        <SectionHeading index="CAPABILITIES" title="Capabilities, as practised" />
        <dl className="spec">
          {(c.capabilities || []).map((r, i) => (
            <div className="spec-row" key={i}><dt>{r[0]}</dt><dd>{r[1]}</dd></div>
          ))}
        </dl>
      </section>

      {ordered.map((cat) => (
        <section className="block" id={`cat-${cat}`} key={cat} style={{ scrollMarginTop: 84, ...(cat === ordered[ordered.length - 1] ? { borderBottom: 0 } : {}) }}>
          <SectionHeading index={PROJECT_CATEGORY_LABELS[cat] || cat} title={`${PROJECT_CATEGORY_LABELS[cat] || cat} projects`} />
          <div className="card-grid">
            {projects.filter((x) => (x.category || "independent") === cat).map((x) => <ProjectCard key={x.slug} project={x} />)}
          </div>
          {cat === "production" && (
            <p className="meta" style={{ marginTop: 14 }}>
              Confidential client work is described by architecture and outcomes, never by internals — private
              projects stay private.
            </p>
          )}
        </section>
      ))}
    </div>
  );
}
