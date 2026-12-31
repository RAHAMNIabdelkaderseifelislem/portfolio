import { safeUrl, fmtDate } from "../lib/content";
import { PUBLICATION_STATUS_LABELS, PROJECT_CATEGORY_LABELS, authorList, ensurePeriod } from "../lib/format";
import { ARTICLE_CATEGORY_LABELS } from "../lib/schema";

export function SectionHeading({ index, title, moreHref, moreLabel }) {
  return (
    <div className="sec-head">
      <span className="sec-index">{index}</span>
      <h2>{title}</h2>
      {moreHref && (
        <a className="sec-more" href={moreHref}>{moreLabel || "View all"} →</a>
      )}
    </div>
  );
}

export function Tags({ tags }) {
  if (!tags?.length) return null;
  return (
    <span aria-label="Tags">
      {tags.map((t) => <span className="tag" key={t}>{t}</span>)}
    </span>
  );
}

export function PublicationItem({ pub }) {
  const statusLabel = PUBLICATION_STATUS_LABELS[pub.status] || pub.status || "Published";
  const isPub = statusLabel === "Published";
  return (
    <article className="pub">
      <div>
        <span className={`status${isPub ? "" : " blue"}`}>{statusLabel}</span>
        <div className="meta" style={{ marginTop: 6 }}>{fmtDate(pub.year, pub.month)}</div>
      </div>
      <div>
        <h3><a href={`/publications/${pub.slug}`}>{pub.title}</a></h3>
        <div className="meta">
          {authorList(pub).join(", ")}
          <br />
          {[pub.venue, pub.type, pub.pages && `pp. ${pub.pages}`].filter(Boolean).join(" · ")}
          {pub.doi && <> · DOI <a href={`https://doi.org/${encodeURIComponent(String(pub.doi).replace(/^https?:\/\/doi\.org\//i, "")).replace(/%2F/g, "/")}`}>{String(pub.doi).replace(/^https?:\/\/doi\.org\//i, "")}</a></>}
        </div>
        <Tags tags={pub.tags} />
      </div>
    </article>
  );
}

export function ProjectCard({ project }) {
  return (
    <a className="card" href={`/engineering/${project.slug}`}>
      <span className="meta">
        {PROJECT_CATEGORY_LABELS[project.category] || project.category}
        {project.featured ? " · Featured" : ""}
      </span>
      <h3>{project.name}</h3>
      <p>{project.description}</p>
      <div className="card-foot">
        <Tags tags={project.tags} />
        <span className="meta" style={{ display: "block", marginTop: 12 }}>
          {(project.technologies || []).slice(0, 5).join(" · ")}
        </span>
      </div>
    </a>
  );
}

export function ArticleCard({ article }) {
  return (
    <a className="card" href={`/blog/${article.slug}`}>
      <span className="meta">
        {ARTICLE_CATEGORY_LABELS[article.category] || article.category}
        {article.publishedAt ? ` · ${fmtDate(article.publishedAt.slice(0, 4), article.publishedAt.slice(5, 7))}` : ""}
        {article.readingTime ? <> · <span className="nowrap">{article.readingTime} min read</span></> : ""}
      </span>
      <h3>{article.title}</h3>
      <p>{ensurePeriod(article.excerpt)}</p>
      <div className="card-foot"><Tags tags={article.tags} /></div>
    </a>
  );
}

export function ExternalLink({ href, children, className }) {
  const url = safeUrl(href);
  if (!url || url === "#") return null;
  const external = /^https?:\/\//i.test(url);
  return (
    <a href={url} className={className} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {children}
    </a>
  );
}
