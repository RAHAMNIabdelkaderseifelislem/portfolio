import { getPublicContent, safeUrl } from "../../../lib/content";
import { SectionHeading, PublicationItem } from "../../../components/Cards";
import { Crumbs } from "../../../components/PageBits";
import { PUBLICATION_STATUS_LABELS, fillTemplate, pickLabel } from "../../../lib/format";
import { PUBLICATION_STATUSES } from "../../../lib/schema";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const c = await getPublicContent().catch(() => null);
  const copy = c?.site?.copy?.publications || {};
  return {
    title: copy.seoTitle || "Publications",
    description: copy.seoDescription || undefined,
    alternates: { canonical: "/publications" },
  };
}

const dateKey = (p) => `${p.year || "0000"}-${String(p.month || "00").padStart(2, "0")}`;

export default async function PublicationsPage({ searchParams }) {
  const { status } = await searchParams;
  const c = await getPublicContent();
  const copy = c.site?.copy?.publications || {};
  const common = c.site?.copy?.common || {};
  const labels = c.site?.labels || {};
  const statusLabel = (s) => pickLabel(labels.publicationStatuses, s, PUBLICATION_STATUS_LABELS);
  const all = [...(c.papers || [])].sort((a, b) => dateKey(b).localeCompare(dateKey(a)));
  const counts = {};
  for (const p of all) counts[p.status || "published"] = (counts[p.status || "published"] || 0) + 1;
  const statusKeys = PUBLICATION_STATUSES.filter((s) => counts[s]);
  const shown = status && PUBLICATION_STATUSES.includes(status) ? all.filter((p) => (p.status || "published") === status) : all;
  const ct = c.contact || {};
  const scholar = (ct.links || []).find((l) => /scholar/i.test(l[0]));
  const rg = (ct.links || []).find((l) => /researchgate/i.test(l[0]));

  return (
    <div className="w">
      <div className="page-head">
        <Crumbs ariaLabel={common.breadcrumbLabel} items={[{ name: common.homeLabel || "Home", path: "/" }, { name: copy.title || "Publications" }]} />
        <p className="annotation" style={{ marginBottom: 12 }}>{copy.eyebrow || "Publication / 08"}</p>
        <h1>{copy.title || "Publications"}</h1>
        <p className="lede">{copy.lede || ""}</p>
        {statusKeys.length > 1 && (
          <div className="chip-row" aria-label={copy.filterByStatusLabel || "Filter by status"}>
            <a className="chip" href="/publications" aria-current={!status}>{copy.allLabel || "All"} ({all.length})</a>
            {statusKeys.map((s) => (
              <a key={s} className="chip" href={`/publications?status=${s}`} aria-current={status === s}>{statusLabel(s)} ({counts[s]})</a>
            ))}
          </div>
        )}
        {(scholar || rg) && (
          <p className="meta">
            {copy.citationCountsPrefix || "Citation counts and full texts:"}{" "}
            {scholar && <a href={safeUrl(scholar[1])} target="_blank" rel="noopener noreferrer">{scholar[0]} ↗</a>}
            {scholar && rg ? " · " : ""}
            {rg && <a href={safeUrl(rg[1])} target="_blank" rel="noopener noreferrer">{rg[0]} ↗</a>}
          </p>
        )}
      </div>

      <section className="block" style={{ borderBottom: 0 }}>
        <SectionHeading
          index={copy.recordsIndex || "RECORDS"}
          title={status ? fillTemplate(copy.statusRecordsTitleTemplate || "{status} works", { status: statusLabel(status) }) : copy.allRecordsTitle || "All recorded works"}
        />
        {shown.length === 0 && <p className="mute">{copy.emptyText || "No publications with this status right now."}</p>}
        {shown.map((x) => <PublicationItem key={x.slug} pub={x} labels={labels} />)}
      </section>
    </div>
  );
}
