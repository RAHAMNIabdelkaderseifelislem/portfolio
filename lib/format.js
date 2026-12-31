// Presentation helpers: statuses, citations, authors.

export const PUBLICATION_STATUS_LABELS = {
  published: "Published",
  accepted: "Accepted",
  "in-press": "In press",
  preprint: "Preprint",
  submitted: "Submitted",
  "in-progress": "In progress",
};

export const PROJECT_CATEGORY_LABELS = {
  "open-source": "Open source",
  production: "Production system",
  prototype: "Prototype",
  independent: "Personal / independent",
  "research-implementation": "Research implementation",
  private: "Private project",
};

export const PROJECT_STATUS_LABELS = {
  "in-production": "In production",
  active: "Active",
  "in-development": "In development",
  archived: "Archived",
  documented: "Documented in publication",
  private: "Private",
};

export function authorList(pub) {
  if (Array.isArray(pub?.authors)) return pub.authors.map((a) => String(a).trim()).filter(Boolean);
  return String(pub?.authors || "").split(",").map((a) => a.trim()).filter(Boolean);
}

export function doiUrl(doi) {
  const d = String(doi || "").trim();
  if (!d) return null;
  if (/^https?:\/\//i.test(d)) return d;
  return `https://doi.org/${encodeURIComponent(d).replace(/%2F/g, "/")}`;
}

/** Plain-language citation built only from recorded fields. */
export function citationText(pub) {
  const authors = authorList(pub).join(", ");
  const year = pub?.year ? ` (${pub.year})` : "";
  const title = pub?.title ? `${pub.title}.` : "";
  const venueBits = [pub?.venue, pub?.publisher].filter(Boolean).join(", ");
  const pages = pub?.pages ? `, pp. ${pub.pages}` : "";
  const doi = doiUrl(pub?.doi);
  const parts = [authors ? `${authors}${year}.` : "", title, venueBits ? `${venueBits}${pages}.` : ""].filter(Boolean);
  let text = parts.join(" ");
  if (doi) text += ` ${doi}`;
  return text.trim();
}

function bibtexKey(pub) {
  const first = authorList(pub)[0] || "author";
  const surname = first.split(/\s+/).pop().replace(/[^A-Za-z0-9]/g, "").toLowerCase() || "author";
  return `${surname}${pub?.year || ""}`;
}

/** BibTeX entry built only from recorded fields. */
export function bibtexText(pub) {
  const type = /conference/i.test(pub?.type || "") ? "inproceedings" : /chapter/i.test(pub?.type || "") ? "incollection" : "article";
  const fields = [
    ["author", authorList(pub).join(" and ")],
    ["title", pub?.title || ""],
    ["year", String(pub?.year || "")],
    ["booktitle", /inproc|chapter/.test(type) ? pub?.venue || "" : ""],
    ["journal", type === "article" ? pub?.venue || "" : ""],
    ["publisher", pub?.publisher || ""],
    ["pages", pub?.pages || ""],
    ["doi", String(pub?.doi || "").replace(/^https?:\/\/doi\.org\//i, "")],
  ].filter(([, v]) => v);
  const body = fields.map(([k, v]) => `  ${k} = {${v}}`).join(",\n");
  return `@${type}{${bibtexKey(pub)},\n${body}\n}`;
}

/** Unique co-authors across publications, excluding the site owner. */
export function collaborators(papers, ownerName) {
  const seen = new Map();
  for (const p of papers || []) {
    for (const name of authorList(p)) {
      if (ownerName && name.toLowerCase() === ownerName.toLowerCase()) continue;
      if (!seen.has(name)) seen.set(name, 0);
      seen.set(name, seen.get(name) + 1);
    }
  }
  return [...seen.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Ensure a short display string ends with terminal punctuation. */
export function ensurePeriod(text) {
  const t = String(text || "").trim();
  if (!t) return t;
  return /[.!?…]["'”’)\]]*$/.test(t) ? t : `${t}.`;
}

/** Sort key (YYYY-MM) from the start of an experience period ("06/2025 – …"). */
export function experienceStartKey(entry) {
  const m = String(entry?.period || "").match(/(\d{1,2})\/(\d{4})/);
  if (m) return `${m[2]}-${m[1].padStart(2, "0")}`;
  const y = String(entry?.period || "").match(/\b(19|20)\d{2}\b/);
  return y ? y[0] : "";
}

/** Experience entries in strict reverse-chronological order (newest start first). */
export function sortExperienceDesc(entries) {
  return [...(entries || [])].sort((a, b) => experienceStartKey(b).localeCompare(experienceStartKey(a)));
}

/** Replace {placeholders} in admin-editable template strings. Unknown
 *  placeholders are left untouched so a typo stays visible, not silent. */
export function fillTemplate(text, vars = {}) {
  return String(text ?? "").replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined || vars[k] === null ? m : String(vars[k])));
}

/** Resolve a taxonomy label: admin-managed override first, code default second. */
export function pickLabel(overrides, key, fallbackMap = {}) {
  const custom = overrides && typeof overrides === "object" ? overrides[key] : "";
  if (typeof custom === "string" && custom.trim()) return custom;
  return fallbackMap[key] || key || "";
}

/** Public items from an admin collection (hidden removed, array order kept). */
export function visibleItems(items) {
  return (Array.isArray(items) ? items : []).filter((x) => x && x.visibility !== "hidden");
}

export function asList(value) {
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  // Strings split on NEWLINES only — commas, semicolons and full stops are
  // part of the text (a reference like "Smith, J. (2020). Title…" is one item).
  if (typeof value === "string") return value.split(/\r\n|\r|\n/).map((v) => v.trim()).filter(Boolean);
  return [];
}
