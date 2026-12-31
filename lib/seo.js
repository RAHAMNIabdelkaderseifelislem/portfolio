// SEO helpers: canonical URLs and JSON-LD builders.
// Canonical domain is fixed by the existing Netlify deployment; drafts and
// hidden records never reach these builders (callers use getPublicContent).

import { authorList, doiUrl } from "./format.js";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://aekrahmani.netlify.app").replace(/\/$/, "");

export function absolute(path = "/") {
  return path.startsWith("http") ? path : `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function personJsonLd(content) {
  const p = content?.profile || {};
  const ct = content?.contact || {};
  return {
    "@type": "Person",
    name: p.name || "AbdElKader Seif El Islem Rahmani",
    url: SITE_URL,
    jobTitle: "AI Researcher, Engineer & Advisor",
    email: ct.professionalEmail ? `mailto:${ct.professionalEmail}` : undefined,
    knowsAbout: [
      "Generative AI", "Agentic AI", "Self-improving intelligent agents", "Cognitive architectures",
      "Continual learning", "Large language models", "Retrieval-augmented generation", "Multi-agent systems",
    ],
    affiliation: [
      { "@type": "Organization", name: "University of Naama – Salhi Ahmed" },
      { "@type": "CollegeOrUniversity", name: "University of Saida" },
    ],
    sameAs: (ct.links || []).map((l) => l[1]).filter(Boolean),
  };
}

export function breadcrumbJsonLd(items, graph = false) {
  const data = {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      ...(item.path ? { item: absolute(item.path) } : {}),
    })),
  };
  return graph ? data : { "@context": "https://schema.org", ...data };
}

export function publicationJsonLd(pub) {
  const doi = doiUrl(pub?.doi);
  return {
    "@type": "ScholarlyArticle",
    headline: pub.title,
    name: pub.title,
    datePublished: pub.month && pub.year ? `${pub.year}-${String(pub.month).padStart(2, "0")}` : pub.year ? String(pub.year) : undefined,
    author: authorList(pub).map((n) => ({ "@type": "Person", name: n })),
    isPartOf: pub.venue ? { "@type": "Periodical", name: pub.venue } : undefined,
    publisher: pub.publisher ? { "@type": "Organization", name: pub.publisher } : undefined,
    ...(doi ? { sameAs: doi, identifier: { "@type": "PropertyValue", propertyID: "doi", value: String(pub.doi).replace(/^https?:\/\/doi\.org\//i, "") } } : {}),
    ...(pub.url && /^https?:\/\//i.test(pub.url) ? { url: pub.url } : {}),
    abstract: pub.abstract || undefined,
    keywords: (pub.tags || []).join(", ") || undefined,
  };
}

export function articleJsonLd(article, content) {
  return {
    "@type": "Article",
    headline: article.title,
    description: article.excerpt || article.seoDescription || undefined,
    datePublished: article.publishedAt || undefined,
    dateModified: article.updatedAt || article.publishedAt || undefined,
    author: { "@type": "Person", name: article.author || content?.profile?.name || "AbdElKader Seif El Islem Rahmani", url: SITE_URL },
    publisher: { "@type": "Organization", name: content?.profile?.shortName || "A.E.S. Rahmani", url: SITE_URL },
    mainEntityOfPage: absolute(`/blog/${article.slug}`),
    articleSection: article.category,
    keywords: (article.tags || []).join(", ") || undefined,
  };
}

export function jsonLdScript(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
