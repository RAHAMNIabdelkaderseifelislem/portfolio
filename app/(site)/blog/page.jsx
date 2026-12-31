import { getPublicContent } from "../../../lib/content";
import { SectionHeading, ArticleCard } from "../../../components/Cards";
import { Crumbs } from "../../../components/PageBits";
import { ARTICLE_CATEGORIES, ARTICLE_CATEGORY_LABELS } from "../../../lib/schema";
import { fmtDate } from "../../../lib/content";
import { ensurePeriod, fillTemplate, pickLabel } from "../../../lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const c = await getPublicContent().catch(() => null);
  const copy = c?.site?.copy?.blog || {};
  return {
    title: copy.seoTitle || "Blog",
    description: copy.seoDescription || undefined,
    alternates: { canonical: "/blog" },
  };
}

export default async function BlogPage({ searchParams }) {
  const { category, tag } = await searchParams;
  const c = await getPublicContent();
  const copy = c.site?.copy?.blog || {};
  const common = c.site?.copy?.common || {};
  const labels = c.site?.labels || {};
  const categoryLabel = (cat) => pickLabel(labels.articleCategories, cat, ARTICLE_CATEGORY_LABELS);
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
  const orderedCategories = (c.site?.blogCategoryOrder?.length ? c.site.blogCategoryOrder : ARTICLE_CATEGORIES).filter((cat) => counts[cat]);
  const sectionTitle = tag
    ? fillTemplate(copy.taggedTitleTemplate || "Tagged “{tag}”", { tag })
    : category
      ? fillTemplate(copy.categoryTitleTemplate || "{category}", { category: categoryLabel(category) })
      : copy.allArticlesTitle || "All articles";

  return (
    <div className="w">
      <div className="page-head">
        <Crumbs ariaLabel={common.breadcrumbLabel} items={[{ name: common.homeLabel || "Home", path: "/" }, { name: copy.title || "Blog" }]} />
        <p className="annotation" style={{ marginBottom: 12 }}>{copy.eyebrow || "Writing / 05"}</p>
        <h1>{copy.title || "Blog"}</h1>
        <p className="lede">
          {copy.ledePrefix || ""} <a href="/rss.xml">{copy.rssLinkLabel || "Subscribe via RSS"}</a>.
        </p>
        <div className="chip-row" aria-label={copy.filterByCategoryLabel || "Filter by category"}>
          <a className="chip" href="/blog" aria-current={!category && !tag}>{copy.allLabel || "All"} ({all.length})</a>
          {orderedCategories.map((cat) => (
            <a key={cat} className="chip" href={`/blog?category=${cat}`} aria-current={category === cat}>
              {categoryLabel(cat)} ({counts[cat]})
            </a>
          ))}
        </div>
        {Object.keys(tagCounts).length > 0 && (
          <div className="meta tag-filter" aria-label={copy.filterByTagLabel || "Filter by tag"}>
            <span>{copy.tagsLabel || "Tags:"}</span>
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
              {copy.featuredLabel || "Featured"} · {categoryLabel(featured.category)}
              {featured.publishedAt ? ` · ${fmtDate(featured.publishedAt.slice(0, 4), featured.publishedAt.slice(5, 7))}` : ""}
              {featured.readingTime ? <> · <span className="nowrap">{fillTemplate(common.readingTimeTemplate || "{minutes} min read", { minutes: featured.readingTime })}</span></> : ""}
            </span>
            <h3>{featured.title}</h3>
            <p style={{ color: "var(--muted)", margin: 0, maxWidth: "62ch" }}>{ensurePeriod(featured.excerpt)}</p>
          </a>
        </section>
      )}

      <section className="block" style={{ borderBottom: 0 }}>
        <SectionHeading index={copy.articlesIndex || "ARTICLES"} title={sectionTitle} />
        {shown.length === 0 && <p className="mute">{copy.emptyText || "No published articles here yet."}</p>}
        <div className="card-grid">
          {shown.map((a) => <ArticleCard key={a.slug} article={a} labels={labels} readingTimeTemplate={common.readingTimeTemplate} />)}
        </div>
      </section>
    </div>
  );
}
