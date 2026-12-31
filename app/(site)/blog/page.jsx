import { getPublicContent } from "../../../lib/content";
import { SectionHeading, ArticleCard } from "../../../components/Cards";
import { Crumbs } from "../../../components/PageBits";
import { ARTICLE_CATEGORIES, ARTICLE_CATEGORY_LABELS } from "../../../lib/schema";
import { fmtDate } from "../../../lib/content";
import { ensurePeriod } from "../../../lib/format";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Blog",
  description:
    "Technical writing on agentic AI, LLM systems and production engineering: research notes, engineering stories, case studies, lessons and tutorials.",
  alternates: { canonical: "/blog" },
};

export default async function BlogPage({ searchParams }) {
  const { category, tag } = await searchParams;
  const c = await getPublicContent();
  const all = [...(c.articles || [])].sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));
  const counts = {};
  const tagCounts = {};
  for (const a of all) {
    counts[a.category] = (counts[a.category] || 0) + 1;
    for (const t of a.tags || []) tagCounts[t] = (tagCounts[t] || 0) + 1;
  }
  let shown = all;
  if (category && ARTICLE_CATEGORIES.includes(category)) shown = shown.filter((a) => a.category === category);
  if (tag) shown = shown.filter((a) => (a.tags || []).includes(tag));
  const featured = !category && !tag ? all.find((a) => a.featured) : null;

  return (
    <div className="w">
      <div className="page-head">
        <Crumbs items={[{ name: "Home", path: "/" }, { name: "Blog" }]} />
        <p className="annotation" style={{ marginBottom: 12 }}>Writing / 05</p>
        <h1>Blog</h1>
        <p className="lede">
          Research notes, engineering stories, case studies, lessons and tutorials — the working record
          behind the publications and the production systems. <a href="/rss.xml">Subscribe via RSS</a>.
        </p>
        <div className="chip-row" aria-label="Filter by category">
          <a className="chip" href="/blog" aria-current={!category && !tag}>All ({all.length})</a>
          {ARTICLE_CATEGORIES.filter((cat) => counts[cat]).map((cat) => (
            <a key={cat} className="chip" href={`/blog?category=${cat}`} aria-current={category === cat}>
              {ARTICLE_CATEGORY_LABELS[cat]} ({counts[cat]})
            </a>
          ))}
        </div>
        {Object.keys(tagCounts).length > 0 && (
          <div className="meta tag-filter" aria-label="Filter by tag">
            <span>Tags:</span>
            {Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).map(([t, n]) => (
              <span className="tf-item" key={t}><a href={`/blog?tag=${encodeURIComponent(t)}`} aria-current={tag === t}>{t} ({n})</a></span>
            ))}
          </div>
        )}
      </div>

      {featured && (
        <section style={{ paddingBottom: 34 }}>
          <a className="article-hero" href={`/blog/${featured.slug}`}>
            <span className="meta">
              Featured · {ARTICLE_CATEGORY_LABELS[featured.category] || featured.category}
              {featured.publishedAt ? ` · ${fmtDate(featured.publishedAt.slice(0, 4), featured.publishedAt.slice(5, 7))}` : ""}
              {featured.readingTime ? <> · <span className="nowrap">{featured.readingTime} min read</span></> : ""}
            </span>
            <h3>{featured.title}</h3>
            <p style={{ color: "var(--muted)", margin: 0, maxWidth: "62ch" }}>{ensurePeriod(featured.excerpt)}</p>
          </a>
        </section>
      )}

      <section className="block" style={{ borderBottom: 0 }}>
        <SectionHeading index="ARTICLES" title={tag ? `Tagged “${tag}”` : category ? ARTICLE_CATEGORY_LABELS[category] : "All articles"} />
        {shown.length === 0 && <p className="mute">No published articles here yet. Drafts stay in the admin until they are ready.</p>}
        <div className="card-grid">
          {shown.map((a) => <ArticleCard key={a.slug} article={a} />)}
        </div>
      </section>
    </div>
  );
}
