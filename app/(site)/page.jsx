import { getPublicContent, safeUrl } from "../../lib/content";
import { SectionHeading, PublicationItem, ProjectCard, ArticleCard, Tags } from "../../components/Cards";
import { Portrait } from "../../components/Client";
import { photoSrc, cvHref } from "../../components/PageBits";
import { personJsonLd, publicationJsonLd, jsonLdScript } from "../../lib/seo";
import { fmtDate } from "../../lib/content";
import { sortExperienceDesc } from "../../lib/format";
import { Testimonials } from "../../components/Testimonials";
import { TESTIMONIALS } from "../../lib/testimonials";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const c = await getPublicContent().catch(() => null);
  const seo = c?.seo || {};
  return {
    title: { absolute: seo.title || "AbdElKader Seif El Islem Rahmani — AI Researcher, Engineer & Advisor" },
    description: seo.description || c?.profile?.intro || undefined,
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
  const hasTestimonials = (TESTIMONIALS || []).some((t) => t?.quote);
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
            <figcaption>{p.name} — AI Researcher, Engineer &amp; Advisor</figcaption>
          </figure>
          <div className="hero-actions-wrap">
            <div className="hero-actions" style={{ marginTop: 0 }}>
              <a className="btn primary" href="/research">Explore research</a>
              <a className="btn" href="/engineering">Explore engineering</a>
              <a className="btn" href="/services">Work with me</a>
              <a className="btn quiet" href="/contact">Contact</a>
            </div>
            <p className="hero-links">
              {(ct.links || []).map((l, i) => (
                <span key={l[0]}>{i ? " · " : ""}<a href={safeUrl(l[1])} target="_blank" rel="noopener noreferrer">{l[0]} ↗</a></span>
              ))}
            </p>
          </div>
        </div>

        {c.stats?.length > 0 && (
          <div className="stats" role="list" aria-label="Selected figures">
            {c.stats.filter((s) => s.visibility !== "hidden").slice(0, 4).map((s, i) => (
              <div key={s.id || i} role="listitem"><b>{statValue(s)}</b><span>{s.label}</span></div>
            ))}
          </div>
        )}

        {/* ---- two pathways ---- */}
        <section className="block" style={{ borderBottom: 0, paddingTop: 40 }}>
          <h2 className="sr-only">Research and engineering pathways</h2>
          <p className="annotation" style={{ marginBottom: 14 }}>Two disciplines, one practice</p>
          <div className="pathways">
            <a className="pathway" href="/research">
              <span className="annotation">Research / 01</span>
              <h3>Understanding how intelligent systems improve</h3>
              <p>
                PhD research on generative methods for autonomous, self-improving agents — retention,
                adaptation, catastrophic forgetting, and evaluation. {publishedCount} publication{publishedCount === 1 ? "" : "s"}, one coherent programme.
              </p>
              <span className="go">Enter the research →</span>
            </a>
            <a className="pathway eng" href="/engineering">
              <span className="annotation" style={{ color: "var(--accent2)" }}>Engineering / 02</span>
              <h3>Building systems that survive production</h3>
              <p>
                LLM applications, agentic architectures, RAG and FastAPI backends — 70+ production releases
                and 99.9% platform uptime in the Systelium engagement.
              </p>
              <span className="go">Enter the engineering →</span>
            </a>
          </div>
        </section>
      </div>

      {/* ---- identity ---- */}
      <section className="block" id="about">
        <div className="w">
          <SectionHeading index="01 — IDENTITY" title="Researcher, engineer, lecturer" />
          <div className="cols">
            <div>
              {(p.aboutParagraphs || []).slice(0, 3).map((t, i) => <p key={i}>{t}</p>)}
              <p style={{ marginTop: 18 }}>
                <a href="/research">The research programme →</a>
                {" · "}
                <a href="/experience">Experience in full →</a>
              </p>
            </div>
            <dl className="spec">
              <div className="spec-row"><dt>Position</dt><dd>PhD researcher, AI — University of Naama – Salhi Ahmed; Lead AI Engineer &amp; AI Advisor; university lecturer (Naama &amp; Saida)</dd></div>
              <div className="spec-row"><dt>Research</dt><dd>{p.researchAreas}</dd></div>
              <div className="spec-row"><dt>Also</dt><dd>AI governance aligned with ISO/IEC 42001 (PECB Lead Implementer); advisory, coaching, mentoring and lecturing</dd></div>
            </dl>
          </div>
        </div>
      </section>

      {/* ---- selected research ---- */}
      <section className="block">
        <div className="w">
          <SectionHeading index="02 — RESEARCH" title="Selected research contributions" moreHref="/research" moreLabel="Research programme" />
          <div className="card-grid" style={{ border: 0, gap: 0 }}>
            {(c.researchProjects || []).filter((r) => r.featured).map((r) => (
              <a className="card" key={r.slug} href={`/research#${r.slug}`}>
                <span className="meta">Research project{(r.status ? ` · ${r.status.replace(/-/g, " ")}` : "")}</span>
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
          <SectionHeading index="03 — PUBLICATIONS" title="Featured publications" moreHref="/publications" moreLabel="All publications" />
          {shownPapers.map((x) => <PublicationItem key={x.slug} pub={x} />)}
          <p className="meta" style={{ marginTop: 16 }}>
            {papers.length} publications recorded · Google Scholar and ResearchGate carry citations and full texts where public.
          </p>
        </div>
      </section>

      {/* ---- featured engineering ---- */}
      {projects.length > 0 && (
        <section className="block">
          <div className="w">
            <SectionHeading index="04 — ENGINEERING" title="Featured engineering work" moreHref="/engineering" moreLabel="All engineering" />
            <div className="card-grid">
              {projects.map((x) => <ProjectCard key={x.slug} project={x} />)}
            </div>
            {(() => {
              const personal = (c.projects || []).filter((x) => x.category === "open-source" || x.category === "independent");
              if (!personal.length) return null;
              return (
                <div style={{ marginTop: 30 }}>
                  <p className="annotation" style={{ marginBottom: 6 }}>Open source &amp; personal projects</p>
                  <div className="rows">
                    {personal.slice(0, 6).map((x) => (
                      <div className="row-item" key={x.slug} style={{ padding: "12px 0" }}>
                        <h3 style={{ margin: 0, fontSize: "1.05rem" }}><a href={`/engineering/${x.slug}`}>{x.name}</a></h3>
                        <p className="meta" style={{ margin: 0 }}>
                          {x.category === "open-source" ? "Open source" : "Personal project"}
                          {x.githubUrl ? <> · <a href={safeUrl(x.githubUrl)} target="_blank" rel="noopener noreferrer">GitHub ↗</a></> : ""}
                          {x.deploymentUrl ? <> · <a href={safeUrl(x.deploymentUrl)} target="_blank" rel="noopener noreferrer">Live ↗</a></> : ""}
                        </p>
                      </div>
                    ))}
                  </div>
                  <p className="meta" style={{ marginTop: 10 }}>
                    Full list with case studies on the <a href="/engineering#cat-open-source">engineering page</a> ·{" "}
                    <a href="https://github.com/RAHAMNIabdelkaderseifelislem/" target="_blank" rel="noopener noreferrer">All repositories on GitHub ↗</a>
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
          <SectionHeading index="05 — EXPERIENCE" title="Professional experience" moreHref="/experience" moreLabel="Full experience" />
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
          <SectionHeading index="06 — CREDENTIALS" title="Selected credentials" moreHref="/credentials" moreLabel="All credentials" />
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
              <h3 style={{ fontSize: "1.25rem", marginBottom: 10 }}>Education</h3>
              <ul style={{ margin: 0, paddingLeft: 18, color: "var(--muted)" }}>
                {(c.cv?.education || []).map((t, i) => <li key={i}>{t}</li>)}
              </ul>
              <div className="hero-actions" style={{ marginTop: 20 }}>
                <a className="btn small" href={cvHref(c)} download={c.cv?.file}>Download CV (PDF)</a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---- latest writing ---- */}
      {articles.length > 0 && (
        <section className="block">
          <div className="w">
            <SectionHeading index="07 — WRITING" title="Latest technical writing" moreHref="/blog" moreLabel="Blog" />
            <div className="card-grid">
              {articles.map((a) => <ArticleCard key={a.slug} article={a} />)}
            </div>
          </div>
        </section>
      )}

      {/* ---- lecturing preview ---- */}
      <section className="block">
        <div className="w">
          <SectionHeading index="08 — LECTURING" title="Lecturing & mentoring" moreHref="/lecturing" moreLabel="Lecturing record" />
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
          <p style={{ color: "var(--muted)", marginTop: 16 }}>
            Lecturing at the University of Naama – Salhi Ahmed and the University of Saida, across computer science,
            economics and biology departments — plus technical mentoring and training beyond scheduled modules.
          </p>
        </div>
      </section>

      {/* ---- testimonials (renders only when lib/testimonials.js has entries) ---- */}
      <Testimonials index={hasTestimonials ? "09 — TESTIMONIALS" : "TESTIMONIALS"} />

      {/* ---- contact ---- */}
      <section className="block" style={{ borderBottom: 0 }}>
        <div className="w">
          <div className="contact-band">
            <p className="annotation" style={{ marginBottom: 12 }}>{hasTestimonials ? "10 — CONTACT" : "09 — CONTACT"}</p>
            <h2>Research collaboration, engineering, or a conversation about intelligent systems</h2>
            <p className="mute" style={{ maxWidth: "60ch" }}>
              Academic enquiries: <a href={`mailto:${ct.academicEmail}`}>{ct.academicEmail}</a>
              {" · "}Professional: <a href={`mailto:${ct.professionalEmail}`}>{ct.professionalEmail}</a>
            </p>
            <div className="hero-actions" style={{ marginTop: 22 }}>
              <a className="btn primary" href="/contact">Get in touch</a>
              <a className="btn quiet" href={cvHref(c)} download={c.cv?.file}>Download CV</a>
            </div>
            <p className="meta" style={{ marginTop: 14 }}>
              Last updated {fmtDate(new Date().getFullYear(), "")} · {papers.length} publications · {c.courses?.length || 0} lecturing assignments · {c.experience?.length || 0} professional roles
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
