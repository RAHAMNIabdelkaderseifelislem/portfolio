import { getPublicContent, safeUrl } from "../../lib/content";
import { SectionHeading, PublicationItem, ProjectCard, ArticleCard, Tags } from "../../components/Cards";
import { Portrait } from "../../components/Client";
import { photoSrc, cvHref } from "../../components/PageBits";
import { personJsonLd, publicationJsonLd, jsonLdScript } from "../../lib/seo";
import { fmtDate } from "../../lib/content";
import { sortExperienceDesc, fillTemplate, pickLabel } from "../../lib/format";
import { Testimonials } from "../../components/Testimonials";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const c = await getPublicContent().catch(() => null);
  const seo = c?.seo || {};
  return {
    title: { absolute: seo.homeTitle || seo.title || "" },
    description: seo.homeDescription || seo.description || c?.profile?.intro || undefined,
    alternates: { canonical: "/" },
  };
}

const dateKey = (p) => `${p.year || "0000"}-${String(p.month || "00").padStart(2, "0")}`;

export default async function Home() {
  const c = await getPublicContent();
  const p = c.profile || {};
  const ct = c.contact || {};
  const papers = [...(c.papers || [])].sort((a, b) => dateKey(b).localeCompare(dateKey(a)));
  const featuredPapers = papers.filter((x) => x.featured);
  const shownPapers = (featuredPapers.length ? featuredPapers : papers).slice(0, 3);
  const projects = (c.projects || []).filter((x) => x.featured);
  const articles = [...(c.articles || [])].sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt))).slice(0, 3);
  const featuredCerts = (c.certificates || []).filter((x) => x.featured);
  // Section 06 must never render the same credential twice (featured card +
  // plain CV list): drop CV-list entries already shown as featured cards.
  const featuredCertTitles = new Set(featuredCerts.map((x) => String(x.title || "").trim().toLowerCase()));
  const extraCertList = (c.cv?.certifications || [])
    .filter((t) => !featuredCertTitles.has(String(t).trim().toLowerCase()))
    .slice(0, 3);
  const copy = c.site?.copy?.home || {};
  const commonCopy = c.site?.copy?.common || {};
  const labels = c.site?.labels || {};
  const hasTestimonials = (c.testimonials || []).some((t) => t?.quote && t.visibility !== "hidden");
  const upcomingCourses = (c.courses || []).filter((x) => x.status === "assigned" || x.status === "pending").slice(0, 3);
  // Counting rules (content-accuracy audit): paper counts follow publication
  // status, lecturing counts follow the course records, and the university
  // count is the number of distinct institutions in those records — never a
  // hand-typed number that can drift from the underlying data.
  const publishedCount = papers.filter((x) => !x.status || x.status === "published").length;
  const lecturingCount = (c.courses || []).length;
  const institutionCount = new Set((c.courses || []).map((x) => x.institution).filter(Boolean)).size;
  const statValue = (s) => {
    const label = String(s.label || "");
    if (/paper|publication/i.test(label)) return String(publishedCount);
    if (/universit/i.test(label)) return String(institutionCount);
    if (/lectur|teaching|course/i.test(label)) return String(lecturingCount);
    return s.value;
  };

  const ld = {
    "@context": "https://schema.org",
    "@graph": [personJsonLd(c), ...shownPapers.map(publicationJsonLd)],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(ld) }} />
      <div className="w">
        {/* ---- hero ---- */}
        <div className="hero fade-in">
          <div className="hero-intro">
            <p className="hero-name">{p.name}</p>
            <h1 className="display">{p.headline}</h1>
            <p className="hero-lede">{p.intro}</p>
          </div>
          <figure className="hero-portrait-wrap hero-portrait">
            <Portrait alt={`Portrait of ${p.name}`} src={photoSrc(c)} eager />
            <figcaption>{fillTemplate(copy.captionTemplate || "{name} — {role}", { name: p.name, role: p.jobTitle || p.kicker || "" })}</figcaption>
          </figure>
          <div className="hero-actions-wrap">
            <div className="hero-actions" style={{ marginTop: 0 }}>
              <a className="btn primary" href="/research">{copy.heroResearchLabel || "Explore research"}</a>
              <a className="btn" href="/engineering">{copy.heroEngineeringLabel || "Explore engineering"}</a>
              <a className="btn" href="/services">{copy.heroServicesLabel || "Work with me"}</a>
              <a className="btn quiet" href="/contact">{copy.heroContactLabel || "Contact"}</a>
            </div>
            <p className="hero-links">
              {(ct.links || []).map((l, i) => (
                <span key={l[0]}>{i ? " · " : ""}<a href={safeUrl(l[1])} target="_blank" rel="noopener noreferrer">{l[0]} ↗</a></span>
              ))}
            </p>
          </div>
        </div>

        {c.stats?.length > 0 && (
          <div className="stats" role="list" aria-label={copy.statsAriaLabel || "Selected figures"}>
            {c.stats.filter((s) => s.visibility !== "hidden").slice(0, 4).map((s, i) => (
              <div key={s.id || i} role="listitem"><b>{statValue(s)}</b><span>{s.label}</span></div>
            ))}
          </div>
        )}

        {/* ---- two pathways (admin-managed pathway cards) ---- */}
        <section className="block" style={{ borderBottom: 0, paddingTop: 40 }}>
          <h2 className="sr-only">{copy.pathwaysHeading || "Research and engineering pathways"}</h2>
          <p className="annotation" style={{ marginBottom: 14 }}>{copy.pathwaysEyebrow || "Two disciplines, one practice"}</p>
          <div className="pathways">
            {(c.pathwayCards || []).filter((card) => card.visibility !== "hidden").map((card) => (
              <a className={`pathway${card.theme === "accent" ? " eng" : ""}`} key={card.id || card.href} href={card.href}>
                <span className="annotation" style={card.theme === "accent" ? { color: "var(--accent2)" } : undefined}>{card.eyebrow}</span>
                <h3>{card.title}</h3>
                <p>{fillTemplate(card.body || "", { publishedCount, count: publishedCount, plural: publishedCount === 1 ? "" : "s" })}</p>
                <span className="go">{card.ctaLabel} →</span>
              </a>
            ))}
          </div>
        </section>
      </div>

      {/* ---- identity ---- */}
      <section className="block" id="about">
        <div className="w">
          <SectionHeading index={copy.identityIndex || "01 — IDENTITY"} title={copy.identityTitle || "Researcher, engineer, lecturer"} />
          <div className="cols">
            <div>
              {(p.aboutParagraphs || []).slice(0, 3).map((t, i) => <p key={i}>{t}</p>)}
              <p style={{ marginTop: 18 }}>
                <a href="/research">{copy.identityResearchLinkLabel || "The research programme"} →</a>
                {" · "}
                <a href="/experience">{copy.identityExperienceLinkLabel || "Experience in full"} →</a>
              </p>
            </div>
            <dl className="spec">
              <div className="spec-row"><dt>{copy.positionLabel || "Position"}</dt><dd>{p.positionSummary}</dd></div>
              <div className="spec-row"><dt>{copy.researchLabel || "Research"}</dt><dd>{p.researchAreas}</dd></div>
              <div className="spec-row"><dt>{copy.alsoLabel || "Also"}</dt><dd>{p.alsoSummary}</dd></div>
            </dl>
          </div>
        </div>
      </section>

      {/* ---- selected research ---- */}
      <section className="block">
        <div className="w">
          <SectionHeading index={copy.researchIndex || "02 — RESEARCH"} title={copy.researchTitle || "Selected research contributions"} moreHref="/research" moreLabel={copy.researchMoreLabel || "Research programme"} />
          <div className="card-grid" style={{ border: 0, gap: 0 }}>
            {(c.researchProjects || []).filter((r) => r.featured).map((r) => (
              <a className="card" key={r.slug} href={`/research#${r.slug}`}>
                <span className="meta">{copy.researchProjectLabel || "Research project"}{(r.status ? ` · ${pickLabel(labels.researchProjectStatuses, r.status, {}) || r.status.replace(/-/g, " ")}` : "")}</span>
                <h3>{r.title}</h3>
                <p>{r.summary}</p>
                <div className="card-foot"><Tags tags={r.themes} /></div>
              </a>
            ))}
          </div>
          {(c.evolution || []).length > 0 && (
            <ol className="tl" style={{ marginTop: 36 }}>
              {c.evolution.map((e, i) => (
                <li key={e.id || i}><span className="d">{e.date}</span><p>{e.text}</p></li>
              ))}
            </ol>
          )}
        </div>
      </section>

      {/* ---- featured publications ---- */}
      <section className="block">
        <div className="w">
          <SectionHeading index={copy.publicationsIndex || "03 — PUBLICATIONS"} title={copy.publicationsTitle || "Featured publications"} moreHref="/publications" moreLabel={copy.publicationsMoreLabel || "All publications"} />
          {shownPapers.map((x) => <PublicationItem key={x.slug} pub={x} labels={labels} />)}
          <p className="meta" style={{ marginTop: 16 }}>
            {fillTemplate(copy.publicationsFootnoteTemplate || "", { count: papers.length })}
          </p>
        </div>
      </section>

      {/* ---- featured engineering ---- */}
      {projects.length > 0 && (
        <section className="block">
          <div className="w">
            <SectionHeading index={copy.engineeringIndex || "04 — ENGINEERING"} title={copy.engineeringTitle || "Featured engineering work"} moreHref="/engineering" moreLabel={copy.engineeringMoreLabel || "All engineering"} />
            <div className="card-grid">
              {projects.map((x) => <ProjectCard key={x.slug} project={x} labels={labels} />)}
            </div>
            {(() => {
              const personal = (c.projects || []).filter((x) => x.category === "open-source" || x.category === "independent");
              if (!personal.length) return null;
              return (
                <div style={{ marginTop: 30 }}>
                  <p className="annotation" style={{ marginBottom: 6 }}>{copy.personalProjectsHeading || "Open source & personal projects"}</p>
                  <div className="rows">
                    {personal.slice(0, 6).map((x) => (
                      <div className="row-item" key={x.slug} style={{ padding: "12px 0" }}>
                        <h3 style={{ margin: 0, fontSize: "1.05rem" }}><a href={`/engineering/${x.slug}`}>{x.name}</a></h3>
                        <p className="meta" style={{ margin: 0 }}>
                          {x.category === "open-source" ? (copy.openSourceLabel || "Open source") : (copy.personalProjectLabel || "Personal project")}
                          {x.githubUrl ? <> · <a href={safeUrl(x.githubUrl)} target="_blank" rel="noopener noreferrer">{copy.githubLinkLabel || "GitHub"} ↗</a></> : ""}
                          {x.deploymentUrl ? <> · <a href={safeUrl(x.deploymentUrl)} target="_blank" rel="noopener noreferrer">{copy.liveLinkLabel || "Live"} ↗</a></> : ""}
                        </p>
                      </div>
                    ))}
                  </div>
                  <p className="meta" style={{ marginTop: 10 }}>
                    {copy.fullListPrefix || "Full list with case studies on the"} <a href="/engineering#cat-open-source">{copy.fullListLinkLabel || "engineering page"}</a> ·{" "}
                    {c.site?.githubProfileUrl && <a href={safeUrl(c.site.githubProfileUrl)} target="_blank" rel="noopener noreferrer">{copy.githubAllLinkLabel || "All repositories on GitHub"} ↗</a>}
                  </p>
                </div>
              );
            })()}
          </div>
        </section>
      )}

      {/* ---- experience preview ---- */}
      <section className="block">
        <div className="w">
          <SectionHeading index={copy.experienceIndex || "05 — EXPERIENCE"} title={copy.experienceTitle || "Professional experience"} moreHref="/experience" moreLabel={copy.experienceMoreLabel || "Full experience"} />
          <div className="rows">
            {sortExperienceDesc(c.experience).map((e, i) => (
              <div className="row-item" key={e.id || i}>
                <div>
                  <h3>{e.org}</h3>
                  <div className="meta">{e.role}<br />{e.period}</div>
                </div>
                <p style={{ color: "var(--muted)", margin: 0 }}>
                  {(e.lines || []).map((l, j) => (<span key={j}><b style={{ color: "var(--text)" }}>{l[0]}.</b> {l[1]}<br /></span>))}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---- credentials preview ---- */}
      <section className="block">
        <div className="w">
          <SectionHeading index={copy.credentialsIndex || "06 — CREDENTIALS"} title={copy.credentialsTitle || "Selected credentials"} moreHref="/credentials" moreLabel={copy.credentialsMoreLabel || "All credentials"} />
          <div className="cols">
            <div>
              {featuredCerts.map((cert) => (
                <div className="row-item" key={cert.slug} style={{ gridTemplateColumns: "1fr" }}>
                  <div>
                    <h3 style={{ margin: 0 }}>{cert.title}</h3>
                    <div className="meta">{cert.issuer}{cert.issueDate ? ` · ${cert.issueDate}` : ""}</div>
                  </div>
                </div>
              ))}
              {extraCertList.map((t, i) => (
                <p className="meta" key={i} style={{ margin: "10px 0 0" }}>{t}</p>
              ))}
            </div>
            <div>
              <h3 style={{ fontSize: "1.25rem", marginBottom: 10 }}>{copy.educationHeading || "Education"}</h3>
              <ul style={{ margin: 0, paddingLeft: 18, color: "var(--muted)" }}>
                {(c.cv?.education || []).map((t, i) => <li key={i}>{t}</li>)}
              </ul>
              <div className="hero-actions" style={{ marginTop: 20 }}>
                <a className="btn small" href={cvHref(c)} download={c.cv?.file}>{copy.cvDownloadLabel || "Download CV (PDF)"}</a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---- latest writing ---- */}
      {articles.length > 0 && (
        <section className="block">
          <div className="w">
            <SectionHeading index={copy.writingIndex || "07 — WRITING"} title={copy.writingTitle || "Latest technical writing"} moreHref="/blog" moreLabel={copy.writingMoreLabel || "Blog"} />
            <div className="card-grid">
              {articles.map((a) => <ArticleCard key={a.slug} article={a} labels={labels} readingTimeTemplate={commonCopy.readingTimeTemplate} />)}
            </div>
          </div>
        </section>
      )}

      {/* ---- lecturing preview ---- */}
      <section className="block">
        <div className="w">
          <SectionHeading index={copy.lecturingIndex || "08 — LECTURING"} title={copy.lecturingTitle || "Lecturing & mentoring"} moreHref="/lecturing" moreLabel={copy.lecturingMoreLabel || "Lecturing record"} />
          <div className="rows">
            {upcomingCourses.map((x, i) => (
              <div className="row-item" key={x.id || i}>
                <div className="meta">{x.year} · {x.semester}</div>
                <div>
                  <h3 style={{ margin: 0 }}>{x.title}</h3>
                  <div className="meta">{x.level} · {x.institution} — {x.scope}</div>
                </div>
              </div>
            ))}
          </div>
          <p style={{ color: "var(--muted)", marginTop: 16 }}>{copy.lecturingNote || ""}</p>
        </div>
      </section>

      {/* ---- testimonials (admin-managed collection; hidden while empty) ---- */}
      <Testimonials items={c.testimonials || []} index={hasTestimonials ? copy.testimonialsIndex || "09 — TESTIMONIALS" : "TESTIMONIALS"} title={copy.testimonialsTitle || "Kind words, on the record"} />

      {/* ---- contact ---- */}
      <section className="block" style={{ borderBottom: 0 }}>
        <div className="w">
          <div className="contact-band">
            <p className="annotation" style={{ marginBottom: 12 }}>{hasTestimonials ? copy.contactIndexWithTestimonials || "10 — CONTACT" : copy.contactIndex || "09 — CONTACT"}</p>
            <h2>{copy.contactHeading || "Research collaboration, engineering, or a conversation about intelligent systems"}</h2>
            <p className="mute" style={{ maxWidth: "60ch" }}>
              {copy.contactAcademicLabel || "Academic enquiries:"} <a href={`mailto:${ct.academicEmail}`}>{ct.academicEmail}</a>
              {" · "}{copy.contactProfessionalLabel || "Professional:"} <a href={`mailto:${ct.professionalEmail}`}>{ct.professionalEmail}</a>
            </p>
            <div className="hero-actions" style={{ marginTop: 22 }}>
              <a className="btn primary" href="/contact">{copy.contactCtaLabel || "Get in touch"}</a>
              <a className="btn quiet" href={cvHref(c)} download={c.cv?.file}>{copy.contactCvLabel || "Download CV"}</a>
            </div>
            <p className="meta" style={{ marginTop: 14 }}>
              {fillTemplate(copy.contactMetaTemplate || "", { year: fmtDate(new Date().getFullYear(), ""), publications: papers.length, courses: c.courses?.length || 0, roles: c.experience?.length || 0 })}
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
