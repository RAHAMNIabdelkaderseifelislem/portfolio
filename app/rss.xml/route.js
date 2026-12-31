import { NextResponse } from "next/server";
import { getPublicContent } from "../../lib/content";
import { SITE_URL, absolute } from "../../lib/seo";
import { ARTICLE_CATEGORY_LABELS } from "../../lib/schema";
import { ensurePeriod } from "../../lib/format";

export const dynamic = "force-dynamic";

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

export function buildRss(content) {
  const p = content?.profile || {};
  const articles = [...(content?.articles || [])]
    .filter((a) => a.status === "published" && a.visibility !== "hidden")
    .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));
  const items = articles.map((a) => {
    const link = absolute(`/blog/${a.slug}`);
    const date = a.publishedAt && !Number.isNaN(Date.parse(a.publishedAt)) ? new Date(a.publishedAt).toUTCString() : "";
    return [
      "    <item>",
      `      <title>${esc(a.title)}</title>`,
      `      <link>${esc(link)}</link>`,
      `      <guid isPermaLink="true">${esc(link)}</guid>`,
      date ? `      <pubDate>${date}</pubDate>` : "",
      `      <description>${esc(ensurePeriod(a.excerpt || a.title))}</description>`,
      `      <category>${esc(ARTICLE_CATEGORY_LABELS[a.category] || a.category || "")}</category>`,
      `      <author>${esc(a.author || p.name || "")}</author>`,
      "    </item>",
    ].filter(Boolean).join("\n");
  }).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>A.E.S. Rahmani — articles</title>
    <link>${esc(SITE_URL)}</link>
    <description>${esc(p.intro || "Technical writing on agentic AI, LLM systems and production engineering.")}</description>
    <language>en</language>
    <atom:link href="${esc(absolute("/rss.xml"))}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;
}

export async function GET() {
  let content;
  try { content = await getPublicContent(); } catch { content = { articles: [] }; }
  return new NextResponse(buildRss(content), {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
