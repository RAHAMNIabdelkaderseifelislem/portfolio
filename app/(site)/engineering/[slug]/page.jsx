import { notFound } from "next/navigation";
import { getPublicContent, safeUrl } from "../../../../lib/content";
import { Crumbs } from "../../../../components/PageBits";
import { Tags } from "../../../../components/Cards";
import { PROJECT_CATEGORY_LABELS, PROJECT_STATUS_LABELS, asList } from "../../../../lib/format";
import { breadcrumbJsonLd, jsonLdScript } from "../../../../lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const c = await getPublicContent().catch(() => null);
  const project = (c?.projects || []).find((x) => x.slug === slug);
  if (!project) return { title: "Project not found", robots: { index: false, follow: false } };
  return {
    title: project.name,
    description: project.description || undefined,
    alternates: { canonical: `/engineering/${slug}` },
    openGraph: { type: "article", title: project.name, description: project.description || undefined, url: `/engineering/${slug}` },
  };
}

function Field({ title, children }) {
  if (!children) return null;
  return (
    <section style={{ marginTop: 30 }}>
      <h2 style={{ fontSize: "1.4rem", marginBottom: 10 }}>{title}</h2>
      {typeof children === "string" ? <p style={{ color: "var(--muted)" }}>{children}</p> : children}
    </section>
  );
}

export default async function ProjectPage({ params }) {
  const { slug } = await params;
  const c = await getPublicContent();
  const project = (c.projects || []).find((x) => x.slug === slug);
  if (!project) notFound();

  const links = [
    ["GitHub", project.githubUrl],
    ["Live deployment", project.deploymentUrl],
    ["Documentation", project.docsUrl],
  ].filter(([, u]) => safeUrl(u) !== "#");

  const relatedArticles = (c.articles || []).filter((a) => (a.relatedProjects || []).includes(slug));
  const relatedResearch = (c.researchProjects || []).filter((r) =>
    (r.relatedPublications || []).some((rp) =>
      (c.papers || []).some((p) => p.slug === rp && (p.tags || []).some((t) => (project.tags || []).includes(t)))
    )
  );

  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: project.name,
        description: project.description || undefined,
        applicationCategory: PROJECT_CATEGORY_LABELS[project.category] || project.category,
        ...(links.length ? { url: safeUrl(project.deploymentUrl) !== "#" ? project.deploymentUrl : safeUrl(project.githubUrl) !== "#" ? project.githubUrl : undefined } : {}),
        author: { "@type": "Person", name: c.profile?.name },
      },
      breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Engineering", path: "/engineering" }, { name: project.name }], true),
    ],
  };

  const contributions = asList(project.contributions).length > 1 || Array.isArray(project.contributions)
    ? asList(project.contributions)
    : null;

  return (
    <div className="w">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(ld) }} />
      <div className="page-head reading">
        <Crumbs items={[{ name: "Home", path: "/" }, { name: "Engineering", path: "/engineering" }, { name: project.name }]} />
        <p style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
          <span className="badge blue">{PROJECT_CATEGORY_LABELS[project.category] || project.category}</span>
          <span className="badge plain">{PROJECT_STATUS_LABELS[project.status] || project.status}</span>
          {project.featured && <span className="badge amber">Featured</span>}
        </p>
        <h1>{project.name}</h1>
        {project.description && <p className="lede">{project.description}</p>}
        {links.length > 0 && (
          <div className="hero-actions">
            {links.map(([label, url]) => (
              <a key={label} className="btn small" href={safeUrl(url)} target="_blank" rel="noopener noreferrer">{label} ↗</a>
            ))}
          </div>
        )}
      </div>

      <div className="reading" style={{ paddingBottom: 10 }}>
        <dl className="spec" style={{ marginTop: 18 }}>
          {project.role && <div className="spec-row"><dt>Role</dt><dd>{project.role}</dd></div>}
          {(project.technologies || []).length > 0 && (
            <div className="spec-row"><dt>Technologies</dt><dd>{project.technologies.join(" · ")}</dd></div>
          )}
          <div className="spec-row"><dt>Tags</dt><dd><Tags tags={project.tags} /></dd></div>
        </dl>

        <Field title="Problem">{project.problem}</Field>
        <Field title="Motivation">{project.motivation}</Field>
        {contributions ? (
          <Field title="Contributions">
            <ul style={{ color: "var(--muted)", paddingLeft: 18, margin: 0 }}>
              {contributions.map((x, i) => <li key={i}>{x}</li>)}
            </ul>
          </Field>
        ) : (
          <Field title="Contributions">{typeof project.contributions === "string" ? project.contributions : ""}</Field>
        )}
        <Field title="Architecture">{project.architecture}</Field>
        <Field title="Results">{project.results}</Field>

        {(project.screenshots || []).filter((u) => safeUrl(u) !== "#").length > 0 && (
          <Field title="Screenshots">
            <div style={{ display: "grid", gap: 16 }}>
              {project.screenshots.filter((u) => safeUrl(u) !== "#").map((u, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={safeUrl(u)} alt={`${project.name} screenshot ${i + 1}`} loading="lazy" style={{ border: "1px solid var(--line)" }} />
              ))}
            </div>
          </Field>
        )}

        {(relatedArticles.length > 0 || relatedResearch.length > 0) && (
          <section style={{ marginTop: 36, borderTop: "1px solid var(--line)", paddingTop: 22 }}>
            <h2 style={{ fontSize: "1.3rem", marginBottom: 12 }}>Related</h2>
            <ul style={{ color: "var(--muted)", paddingLeft: 18, margin: 0 }}>
              {relatedArticles.map((a) => <li key={a.slug}><a href={`/blog/${a.slug}`}>{a.title}</a> (article)</li>)}
              {relatedResearch.map((r) => <li key={r.slug}><a href={`/research#${r.slug}`}>{r.title}</a> (research project)</li>)}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
