import { getPublicContent, safeUrl } from "../../../lib/content";
import { SectionHeading, ProjectCard, Tags } from "../../../components/Cards";
import { Crumbs } from "../../../components/PageBits";
import { PROJECT_CATEGORY_LABELS, fillTemplate, pickLabel } from "../../../lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const c = await getPublicContent().catch(() => null);
  const copy = c?.site?.copy?.engineering || {};
  return {
    title: copy.seoTitle || "Engineering",
    description: copy.seoDescription || undefined,
    alternates: { canonical: "/engineering" },
  };
}

export default async function EngineeringPage() {
  const c = await getPublicContent();
  const copy = c.site?.copy?.engineering || {};
  const common = c.site?.copy?.common || {};
  const labels = c.site?.labels || {};
  const projects = c.projects || [];
  const categories = [...new Set(projects.map((x) => x.category || "independent"))];
  const ordered = (c.site?.engineeringCategoryOrder?.length ? c.site.engineeringCategoryOrder : ["production", "prototype", "open-source", "research-implementation", "independent", "private"])
    .filter((x) => categories.includes(x));
  const categoryLabel = (cat) => pickLabel(labels.projectCategories, cat, PROJECT_CATEGORY_LABELS);
  const steps = (c.engineeringSteps || []).filter((t) => t?.visibility !== "hidden" && t?.title);
  const githubUrl = c.site?.githubProfileUrl && safeUrl(c.site.githubProfileUrl) !== "#" ? c.site.githubProfileUrl : "";

  return (
    <div className="w">
      <div className="page-head">
        <Crumbs ariaLabel={common.breadcrumbLabel} items={[{ name: common.homeLabel || "Home", path: "/" }, { name: copy.title || "Engineering" }]} />
        <p className="annotation" style={{ marginBottom: 12, color: "var(--accent2)" }}>{copy.eyebrow || "Engineering / 02"}</p>
        <h1>{copy.title || "Building systems that survive production"}</h1>
        <p className="lede">{copy.lede || ""}</p>
        <div className="chip-row" aria-label={copy.categoriesAriaLabel || "Project categories"}>
          {ordered.map((cat) => (
            <a key={cat} className="chip" href={`#cat-${cat}`}>
              {categoryLabel(cat)} ({projects.filter((x) => (x.category || "independent") === cat).length})
            </a>
          ))}
          {githubUrl && <a className="chip" href={githubUrl} target="_blank" rel="noopener noreferrer">{copy.githubProfileLabel || "GitHub profile"} ↗</a>}
        </div>
      </div>

      <section className="block">
        <SectionHeading index={copy.loopIndex || "LOOP"} title={copy.loopTitle || "Research → production, deliberately"} />
        <div className="steps">
          {steps.map((step, i) => (
            <div className="step" key={step.id || step.title}>
              <span className="n">{String(i + 1).padStart(2, "0")}</span>
              <b>{step.title}</b>
              <span>{step.body}</span>
            </div>
          ))}
        </div>
        {copy.loopNote && <p className="meta" style={{ marginTop: 14 }}>{copy.loopNote}</p>}
      </section>

      <section className="block">
        <SectionHeading index={copy.productionIndex || "PRODUCTION"} title={copy.productionTitle || "Production engineering experience"} />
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
        <SectionHeading index={copy.capabilitiesIndex || "CAPABILITIES"} title={copy.capabilitiesTitle || "Capabilities, as practised"} />
        <dl className="spec">
          {(c.capabilities || []).map((r, i) => (
            <div className="spec-row" key={i}><dt>{r[0]}</dt><dd>{r[1]}</dd></div>
          ))}
        </dl>
      </section>

      {ordered.map((cat) => (
        <section className="block" id={`cat-${cat}`} key={cat} style={{ scrollMarginTop: 84, ...(cat === ordered[ordered.length - 1] ? { borderBottom: 0 } : {}) }}>
          <SectionHeading
            index={categoryLabel(cat)}
            title={fillTemplate(copy.categoryTitleTemplate || "{category} projects", { category: categoryLabel(cat) })}
          />
          <div className="card-grid">
            {projects.filter((x) => (x.category || "independent") === cat).map((x) => <ProjectCard key={x.slug} project={x} labels={labels} />)}
          </div>
          {cat === "production" && copy.productionNote && (
            <p className="meta" style={{ marginTop: 14 }}>{copy.productionNote}</p>
          )}
        </section>
      ))}
    </div>
  );
}
