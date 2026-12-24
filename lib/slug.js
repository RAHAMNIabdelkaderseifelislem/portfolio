// Slug helpers shared by content, admin, sitemap and tests.

export function slugify(value) {
  let s = String(value ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (s.length > 80) {
    // Cut at a word boundary so long titles do not end mid-word.
    const cut = s.slice(0, 80);
    const boundary = cut.lastIndexOf("-");
    s = (boundary > 40 ? cut.slice(0, boundary) : cut).replace(/-+$/g, "");
  }
  return s || "item";
}

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidSlug(value) {
  return typeof value === "string" && SLUG_RE.test(value) && value.length <= 120;
}

/** Return a slug that does not collide within `existing` (a Set/array of slugs). */
export function uniqueSlug(base, existing) {
  const taken = existing instanceof Set ? existing : new Set(existing || []);
  let candidate = isValidSlug(base) ? base : slugify(base);
  if (!taken.has(candidate)) return candidate;
  let n = 2;
  while (taken.has(`${candidate}-${n}`)) n += 1;
  return `${candidate}-${n}`;
}

export function readingTimeMinutes(markdown, wpm = 200) {
  const words = String(markdown ?? "").replace(/[#>*_`[\]()!|-]/g, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / wpm));
}
