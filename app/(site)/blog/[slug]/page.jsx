import { notFound } from "next/navigation";
import { getPublicContent, safeUrl } from "../../../../lib/content";
import { Crumbs } from "../../../../components/PageBits";
import { Tags } from "../../../../components/Cards";
import { renderMarkdown } from "../../../../lib/markdown";
import { ARTICLE_CATEGORY_LABELS } from "../../../../lib/schema";
import { articleJsonLd, breadcrumbJsonLd, absolute, jsonLdScript } from "../../../../lib/seo";
import { asList, fillTemplate, pickLabel } from "../../../../lib/format";

export const dynamic = "force-dynamic";

function fmtDay(iso) {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const c = await getPublicContent().catch(() => null);
  const article = (c?.articles || []).find((a) => a.slug === slug);
  // Drafts are never indexed: no metadata, and the page 404s below.
  if (!article) return { title: "Article not found", robots: { index: false, follow: false } };
  const title = article.seoTitle || article.title;
  const description = article.seoDescription || article.excerpt || undefined;
  return {
    title,
    description,
    alternates: { canonical: `/blog/${slug}` },
    openGraph: {
      type: "article",
      title,
      description,
      url: `/blog/${slug}`,
      publishedTime: article.publishedAt || undefined,
      modifiedTime: article.updatedAt || article.publishedAt || undefined,
      authors: [article.author || c?.profile?.name || "AbdElKader Seif El Islem Rahmani"],
      ...(article.coverImage && safeUrl(article.coverImage) !== "#" ? { images: [absolute(article.coverImage)] } : {}),
    },
    twitter: { card: "summary", title, description },
  };
}

export default async function ArticlePage({ params }) {
  const { slug } = await params;
  const c = await getPublicContent();
  const article = (c.articles || []).find((a) => a.slug === slug);
  if (!article) notFound(); // drafts and unknown slugs are indistinguishable publicly

  const bodyHtml = renderMarkdown(article.content || "");
  const relatedArticles = (c.articles || [])
    .filter((a) => a.slug !== slug && a.category === article.category)
    .slice(0, 3);
  const relatedProjects = (article.relatedProjects || [])
    .map((s) => (c.projects || []).find((p) => p.slug === s)).filter(Boolean);
  const relatedPubs = (article.relatedPublications || [])
    .map((s) => (c.papers || []).find((p) => p.slug === s)).filter(Boolean);
  const references = asList(article.references);
  const copy = c.site?.copy?.blogDetail || {};
  const common = c.site?.copy?.common || {};
  const labels = c.site?.labels || {};
  const categoryLabel = pickLabel(labels.articleCategories, article.category, ARTICLE_CATEGORY_LABELS);
  const shareText = encodeURIComponent(fillTemplate(copy.shareTextTemplate || "{title} — {siteName}", { title: article.title, siteName: c.seo?.siteName || c.profile?.shortName || "" }));
  const shareUrl = encodeURIComponent(absolute(`/blog/${slug}`));

  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      articleJsonLd(article, c),
      breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Blog", path: "/blog" }, { name: article.title }], true),
    ],
  };

  return (
    <div className="w">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(ld) }} />
      <div className="page-head reading">
        <Crumbs ariaLabel={common.breadcrumbLabel} items={[{ name: common.homeLabel || "Home", path: "/" }, { name: "Blog", path: "/blog" }, { name: "Article" }]} />
        <p className="annotation" style={{ marginBottom: 12 }}>
          {categoryLabel}
        </p>
        <h1 style={{ fontSize: "clamp(2rem,4.2vw,3rem)" }}>{article.title}</h1>
        {article.excerpt && <p className="lede">{article.excerpt}</p>}
        <div className="article-meta">
          <span>{article.author || c.profile?.name}</span>
          {article.publishedAt && <span>{copy.publishedLabel || "Published"} {fmtDay(article.publishedAt)}</span>}
          {article.updatedAt && article.updatedAt !== article.publishedAt && <span>{copy.updatedLabel || "Updated"} {fmtDay(article.updatedAt)}</span>}
          {article.readingTime > 0 && <span>{fillTemplate(common.readingTimeTemplate || "{minutes} min read", { minutes: article.readingTime })}</span>}
        </div>
      </div>

      <article className="reading" style={{ paddingBottom: 8 }}>
        {article.coverImage && safeUrl(article.coverImage) !== "#" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={safeUrl(article.coverImage)} alt="" loading="lazy" style={{ border: "1px solid var(--line)", marginBottom: 26 }} />
        )}
        <div className="md" dangerouslySetInnerHTML={{ __html: bodyHtml }} />
        <div style={{ marginTop: 14 }}><Tags tags={article.tags} /></div>

        <div className="share-row" aria-label={copy.shareAriaLabel || "Share this article"}>
          <a className="btn quiet small" href={`https://twitter.com/intent/tweet?text=${shareText}&url=${shareUrl}`} target="_blank" rel="noopener noreferrer">{copy.shareXLabel || "Share on X"} ↗</a>
          <a className="btn quiet small" href={`https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}`} target="_blank" rel="noopener noreferrer">{copy.shareLinkedInLabel || "Share on LinkedIn"} ↗</a>
          <a className="btn quiet small" href="/rss.xml">{copy.rssLabel || "RSS"} ↗</a>
        </div>

        {references.length > 0 && (
          <section className="refs">
            <h2 style={{ fontSize: "1.3rem", marginBottom: 12 }}>{copy.referencesTitle || "References"}</h2>
            <ol style={{ paddingLeft: 20, margin: 0 }}>
              {references.map((r, i) => <li key={i}>{r}</li>)}
            </ol>
          </section>
        )}

        {(relatedProjects.length > 0 || relatedPubs.length > 0) && (
          <section className="refs">
            <h2 style={{ fontSize: "1.3rem", marginBottom: 12 }}>{copy.relatedWorkTitle || "Related work"}</h2>
            <ul style={{ paddingLeft: 18, margin: 0, color: "var(--muted)" }}>
              {relatedPubs.map((p) => <li key={p.slug}><a href={`/publications/${p.slug}`}>{p.title}</a> ({copy.publicationSuffix || "publication"})</li>)}
              {relatedProjects.map((p) => <li key={p.slug}><a href={`/engineering/${p.slug}`}>{p.name}</a> ({copy.projectSuffix || "engineering project"})</li>)}
            </ul>
          </section>
        )}

        {relatedArticles.length > 0 && (
          <section className="refs">
            <h2 style={{ fontSize: "1.3rem", marginBottom: 12 }}>{fillTemplate(copy.moreInTemplate || "More in {category}", { category: categoryLabel })}</h2>
            <ul style={{ paddingLeft: 18, margin: 0, color: "var(--muted)" }}>
              {relatedArticles.map((a) => <li key={a.slug}><a href={`/blog/${a.slug}`}>{a.title}</a></li>)}
            </ul>
          </section>
        )}
        <p style={{ marginTop: 26 }}><a href="/blog">← {copy.allArticlesLabel || "All articles"}</a></p>
      </article>
    </div>
  );
}
