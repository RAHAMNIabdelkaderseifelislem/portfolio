import { getPublicContent, safeUrl } from "../../../lib/content";
import { SectionHeading, PublicationItem } from "../../../components/Cards";
import { Crumbs } from "../../../components/PageBits";
import { PUBLICATION_STATUS_LABELS } from "../../../lib/format";
import { PUBLICATION_STATUSES } from "../../../lib/schema";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Publications",
  description:
    "Publications by AbdElKader Seif El Islem Rahmani — journal articles, book chapters and conference papers on self-improving agents, memory and Arabic NLP, with DOIs where assigned.",
  alternates: { canonical: "/publications" },
};

const dateKey = (p) => `${p.year || "0000"}-${String(p.month || "00").padStart(2, "0")}`;

export default async function PublicationsPage({ searchParams }) {
  const { status } = await searchParams;
  const c = await getPublicContent();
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
        <Crumbs items={[{ name: "Home", path: "/" }, { name: "Publications" }]} />
        <p className="annotation" style={{ marginBottom: 12 }}>Publication / 08</p>
        <h1>Publications</h1>
        <p className="lede">
          Every record carries its own status — published, accepted, in press, preprint, submitted or in
          progress — and its DOI or publisher link where one is assigned. Nothing is promoted beyond its record.
        </p>
        {statusKeys.length > 1 && (
          <div className="chip-row" aria-label="Filter by status">
            <a className="chip" href="/publications" aria-current={!status}>All ({all.length})</a>
            {statusKeys.map((s) => (
              <a key={s} className="chip" href={`/publications?status=${s}`} aria-current={status === s}>{PUBLICATION_STATUS_LABELS[s]} ({counts[s]})</a>
            ))}
          </div>
        )}
        {(scholar || rg) && (
          <p className="meta">
            Citation counts and full texts:{" "}
            {scholar && <a href={safeUrl(scholar[1])} target="_blank" rel="noopener noreferrer">Google Scholar ↗</a>}
            {scholar && rg ? " · " : ""}
            {rg && <a href={safeUrl(rg[1])} target="_blank" rel="noopener noreferrer">ResearchGate ↗</a>}
          </p>
        )}
      </div>

      <section className="block" style={{ borderBottom: 0 }}>
        <SectionHeading index="RECORDS" title={status ? `${PUBLICATION_STATUS_LABELS[status]} works` : "All recorded works"} />
        {shown.length === 0 && <p className="mute">No publications with this status right now.</p>}
        {shown.map((x) => <PublicationItem key={x.slug} pub={x} />)}
      </section>
    </div>
  );
}
