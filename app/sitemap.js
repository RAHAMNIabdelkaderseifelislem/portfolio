import { getPublicContent } from "../lib/content";
import { absolute } from "../lib/seo";

export const dynamic = "force-dynamic";

const STATIC = [
  ["/", 1, "monthly"],
  ["/research", 0.9, "monthly"],
  ["/engineering", 0.9, "monthly"],
  ["/services", 0.8, "monthly"],
  ["/publications", 0.8, "monthly"],
  ["/experience", 0.7, "monthly"],
  ["/credentials", 0.7, "monthly"],
  ["/blog", 0.9, "weekly"],
  ["/lecturing", 0.7, "monthly"],
  ["/course-studio", 0.7, "monthly"],
  ["/contact", 0.6, "yearly"],
];

export default async function sitemap() {
  let content = null;
  try { content = await getPublicContent(); } catch { content = null; }
  const entries = STATIC.map(([path, priority, changeFrequency]) => ({
    url: absolute(path),
    changeFrequency,
    priority,
  }));
  if (!content) return entries;

  const pubArticles = (content.articles || []).filter((a) => a.status === "published" && a.visibility !== "hidden");
  for (const a of pubArticles) {
    entries.push({
      url: absolute(`/blog/${a.slug}`),
      lastModified: a.updatedAt || a.publishedAt || undefined,
      changeFrequency: "monthly",
      priority: 0.8,
    });
  }
  for (const p of content.papers || []) {
    if (p.visibility === "hidden") continue;
    entries.push({ url: absolute(`/publications/${p.slug}`), changeFrequency: "yearly", priority: 0.7 });
  }
  for (const p of content.projects || []) {
    if (p.visibility === "hidden") continue;
    entries.push({ url: absolute(`/engineering/${p.slug}`), lastModified: p.updatedAt || undefined, changeFrequency: "monthly", priority: 0.7 });
  }
  // Studio courses: sanitized public shape (hidden courses already removed).
  for (const s of content.studioCourses || []) {
    entries.push({ url: absolute(`/course-studio/${s.slug}`), changeFrequency: "monthly", priority: 0.6 });
  }
  return entries;
}
