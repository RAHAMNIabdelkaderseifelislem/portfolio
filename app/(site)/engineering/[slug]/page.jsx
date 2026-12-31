import { notFound } from "next/navigation";
import { getPublicContent, safeUrl } from "../../../../lib/content";
import { Crumbs } from "../../../../components/PageBits";
import { Tags } from "../../../../components/Cards";
import { PROJECT_CATEGORY_LABELS, PROJECT_STATUS_LABELS, asList, pickLabel } from "../../../../lib/format";
import { breadcrumbJsonLd, jsonLdScript } from "../../../../lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const c = await getPublicContent().catch(() => null);
  const project = (c?.projects || []).find((x) => x.slug === slug);
  if (!project) return { title: c?.site?.copy?.engineeringDetail?.notFoundTitle || "Project not found", robots: { index: false, follow: false } };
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

  const copy = c.site?.copy?.engineeringDetail || {};
  const common = c.site?.copy?.common || {};
  const labels = c.site?.labels || {};
  const links = [
    [copy.githubLabel || "GitHub", project.githubUrl],
    [copy.liveDeploymentLabel || "Live deployment", project.deploymentUrl],
    [copy.documentationLabel || "Documentation", project.docsUrl],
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
        applicationCategory: pickLabel(labels.projectCategories, project.category, PROJECT_CATEGORY_LABELS),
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
        <Crumbs ariaLabel={common.breadcrumbLabel} items={[{ name: common.homeLabel || "Home", path: "/" }, { name: c.site?.copy?.engineering?.title || "Engineering", path: "/engineering" }, { name: project.name }]} />
        <p style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
          <span className="badge blue">{pickLabel(labels.projectCategories, project.category, PROJECT_CATEGORY_LABELS)}</span>
          <span className="badge plain">{pickLabel(labels.projectStatuses, project.status, PROJECT_STATUS_LABELS)}</span>
          {project.featured && <span className="badge amber">{copy.featuredLabel || common.featuredLabel || "Featured"}</span>}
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
          {project.role && <div className="spec-row"><dt>{copy.roleLabel || "Role"}</dt><dd>{project.role}</dd></div>}
          {(project.technologies || []).length > 0 && (
            <div className="spec-row"><dt>{copy.technologiesLabel || "Technologies"}</dt><dd>{project.technologies.join(" · ")}</dd></div>
          )}
          <div className="spec-row"><dt>{copy.tagsLabel || "Tags"}</dt><dd><Tags tags={project.tags} /></dd></div>
        </dl>

        <Field title={copy.problemTitle || "Problem"}>{project.problem}</Field>
        <Field title={copy.motivationTitle || "Motivation"}>{project.motivation}</Field>
        {contributions ? (
          <Field title={copy.contributionsTitle || "Contributions"}>
            <ul style={{ color: "var(--muted)", paddingLeft: 18, margin: 0 }}>
              {contributions.map((x, i) => <li key={i}>{x}</li>)}
            </ul>
          </Field>
        ) : (
          <Field title={copy.contributionsTitle || "Contributions"}>{typeof project.contributions === "string" ? project.contributions : ""}</Field>
        )}
        <Field title={copy.architectureTitle || "Architecture"}>{project.architecture}</Field>
        <Field title={copy.resultsTitle || "Results"}>{project.results}</Field>

        {(project.screenshots || []).filter((u) => safeUrl(u) !== "#").length > 0 && (
          <Field title={copy.screenshotsTitle || "Screenshots"}>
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
            <h2 style={{ fontSize: "1.3rem", marginBottom: 12 }}>{copy.relatedTitle || "Related"}</h2>
            <ul style={{ color: "var(--muted)", paddingLeft: 18, margin: 0 }}>
              {relatedArticles.map((a) => <li key={a.slug}><a href={`/blog/${a.slug}`}>{a.title}</a> ({copy.articleSuffix || "article"})</li>)}
              {relatedResearch.map((r) => <li key={r.slug}><a href={`/research#${r.slug}`}>{r.title}</a> ({copy.researchProjectSuffix || "research project"})</li>)}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
