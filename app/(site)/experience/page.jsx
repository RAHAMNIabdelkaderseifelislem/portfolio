import { getPublicContent, safeUrl } from "../../../lib/content";
import { sortExperienceDesc, fillTemplate } from "../../../lib/format";
import { SectionHeading, Tags } from "../../../components/Cards";
import { Crumbs } from "../../../components/PageBits";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const c = await getPublicContent().catch(() => null);
  const copy = c?.site?.copy?.experience || {};
  return {
    title: copy.seoTitle || "Experience",
    description: copy.seoDescription || undefined,
    alternates: { canonical: "/experience" },
  };
}

export default async function ExperiencePage() {
  const c = await getPublicContent();
  const copy = c.site?.copy?.experience || {};
  const common = c.site?.copy?.common || {};
  return (
    <div className="w">
      <div className="page-head">
        <Crumbs ariaLabel={common.breadcrumbLabel} items={[{ name: common.homeLabel || "Home", path: "/" }, { name: copy.title || "Experience" }]} />
        <p className="annotation" style={{ marginBottom: 12, color: "var(--accent2)" }}>{copy.eyebrow || "Experience / 03"}</p>
        <h1>{copy.title || "Experience"}</h1>
        <p className="lede">{copy.lede || ""}</p>
      </div>

      <section className="block">
        <div className="rows">
          {sortExperienceDesc(c.experience).map((e, i) => (
            <article className="row-item" key={e.id || i}>
              <div>
                <h3>{e.org}</h3>
                <div className="meta">{e.role}<br />{e.period}</div>
                {e.employmentType && <div className="meta" style={{ marginTop: 6 }}>{e.employmentType}</div>}
                {e.organizationUrl && safeUrl(e.organizationUrl) !== "#" && (
                  <p style={{ marginTop: 10 }}><a href={safeUrl(e.organizationUrl)} target="_blank" rel="noopener noreferrer">{copy.organisationLinkLabel || "Organisation"} ↗</a></p>
                )}
                {(e.technologies || []).length > 0 && <div style={{ marginTop: 8 }}><Tags tags={e.technologies} /></div>}
              </div>
              <div>
                {e.description && <p style={{ color: "var(--muted)" }}>{e.description}</p>}
                {(e.lines || []).map((l, j) => (
                  <p key={j} style={{ margin: "0 0 8px" }}><b>{l[0]}.</b> {l[1]}</p>
                ))}
                {e.footnote && <p className="meta">{e.footnote}</p>}
                {(e.relatedProjects || []).length > 0 && (
                  <p className="meta" style={{ marginTop: 8 }}>
                    {copy.relatedProjectsLabel || "Related projects:"} {e.relatedProjects.map((slug, j) => {
                      const proj = (c.projects || []).find((x) => x.slug === slug);
                      return proj ? <span key={slug}>{j ? " · " : ""}<a href={`/engineering/${slug}`}>{proj.name}</a></span> : null;
                    })}
                  </p>
                )}
              </div>
            </article>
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

      <section className="block" style={{ borderBottom: 0 }}>
        <SectionHeading index={copy.alongsideIndex || "ALONGSIDE"} title={copy.alongsideTitle || "Alongside the engineering"} />
        <div className="cols">
          <div>
            <h3 style={{ fontSize: "1.25rem", marginBottom: 8 }}>{copy.researchHeading || "Research"}</h3>
            <p style={{ color: "var(--muted)" }}>
              {copy.researchBodyPrefix || ""} <a href="/research">{copy.researchLinkLabel || "Research programme"} →</a>
            </p>
          </div>
          <div>
            <h3 style={{ fontSize: "1.25rem", marginBottom: 8 }}>{copy.lecturingHeading || "Lecturing"}</h3>
            <p style={{ color: "var(--muted)" }}>
              {fillTemplate(copy.lecturingBodyTemplate || "", { courseCount: c.courses?.length || 0 })}{" "}
              <a href="/lecturing">{copy.lecturingLinkLabel || "Lecturing record"} →</a>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
