import { getPublicContent } from "../../../lib/content";
import { sortExperienceDesc } from "../../../lib/format";
import { SectionHeading, Tags } from "../../../components/Cards";
import { Crumbs } from "../../../components/PageBits";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Experience",
  description:
    "Professional experience: Lead AI Engineer (Systelium), Deep Learning Engineer (AgriTechly) and independent AI consulting — problems, systems and measured results.",
  alternates: { canonical: "/experience" },
};

export default async function ExperiencePage() {
  const c = await getPublicContent();
  return (
    <div className="w">
      <div className="page-head">
        <Crumbs items={[{ name: "Home", path: "/" }, { name: "Experience" }]} />
        <p className="annotation" style={{ marginBottom: 12, color: "var(--accent2)" }}>Experience / 03</p>
        <h1>Experience</h1>
        <p className="lede">
          Employment, freelance platform ownership and independent consulting — kept distinct, with the
          metrics attached to the engagements that produced them.
        </p>
      </div>

      <section className="block">
        <div className="rows">
          {sortExperienceDesc(c.experience).map((e, i) => (
            <article className="row-item" key={e.id || i}>
              <div>
                <h3>{e.org}</h3>
                <div className="meta">{e.role}<br />{e.period}</div>
                {e.employmentType && <div className="meta" style={{ marginTop: 6 }}>{e.employmentType}</div>}
                {e.organizationUrl && (
                  <p style={{ marginTop: 10 }}><a href={e.organizationUrl} target="_blank" rel="noopener noreferrer">Organisation ↗</a></p>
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
                    Related projects: {e.relatedProjects.map((slug, j) => {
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
        <SectionHeading index="CAPABILITIES" title="Capabilities, as practised" />
        <dl className="spec">
          {(c.capabilities || []).map((r, i) => (
            <div className="spec-row" key={i}><dt>{r[0]}</dt><dd>{r[1]}</dd></div>
          ))}
        </dl>
      </section>

      <section className="block" style={{ borderBottom: 0 }}>
        <SectionHeading index="ALONGSIDE" title="Alongside the engineering" />
        <div className="cols">
          <div>
            <h3 style={{ fontSize: "1.25rem", marginBottom: 8 }}>Research</h3>
            <p style={{ color: "var(--muted)" }}>
              PhD researcher in Artificial Intelligence at the University of Naama – Salhi Ahmed, working on
              generative methods for autonomous, self-improving agents. <a href="/research">Research programme →</a>
            </p>
          </div>
          <div>
            <h3 style={{ fontSize: "1.25rem", marginBottom: 8 }}>Lecturing</h3>
            <p style={{ color: "var(--muted)" }}>
              University lecturer at Naama and Saida — {c.courses?.length || 0} assignments recorded for 2025–2027, plus
              technical mentoring and training. <a href="/lecturing">Lecturing record →</a>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
