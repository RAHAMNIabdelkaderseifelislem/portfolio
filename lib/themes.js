// Public theme registry — the single source of truth for visitor-selectable
// themes. Pure data + helpers (no DOM), so it is safe to import from server
// components, the inline pre-paint script builder, client components, the
// admin Appearance panel and unit tests.
//
// Model: six COLORWAYS, each available in a light and a dark variant, plus a
// mode (light / dark / system) the visitor picks. A stored "choice" is the
// composite "<colorwayId>:<mode>" (e.g. "forest-intelligence:light").
// Legacy bare values stay valid forever: a bare colorway id means that
// colorway at its default scheme, bare "system" means the default colorway
// following the OS, and the old two-theme keys "light"/"dark" still map.
//
// The actual design tokens live in app/globals.css, keyed by
// `:root[data-theme="<colorway>"][data-scheme="<scheme>"]` (and
// `[data-public-theme="<colorway>"][data-public-scheme="<scheme>"]` preview
// scopes inside the admin). This module only names the themes and resolves
// choices; it never hard-codes component colours.

export const DEFAULT_PUBLIC_THEME = "midnight-editorial";
export const SYSTEM_THEME_CHOICE = "system";

/** localStorage key for the visitor's own choice (never sent to the server). */
export const THEME_STORAGE_KEY = "portfolio-theme";
/** Legacy two-theme key, migrated by the pre-paint script and the selector. */
export const LEGACY_THEME_STORAGE_KEY = "theme";

export const THEME_SCHEMES = ["dark", "light"];
export const THEME_MODES = ["dark", "light", "system"];

/** Canonical stored choice for a fresh visitor: Midnight Editorial, dark. */
export const DEFAULT_THEME_CHOICE = `${DEFAULT_PUBLIC_THEME}:dark`;

function sw(bg, surface, text, muted, accent, accent2) {
  return { bg, surface, text, muted, accent, accent2 };
}

export const PUBLIC_THEMES = [
  {
    id: "midnight-editorial",
    name: "Midnight Editorial",
    description: "The signature identity — deep indigo ink, parchment text, antique copper. In light: parchment ground, ink-blue text, deepened copper.",
    defaultScheme: "dark",
    variants: {
      dark: sw("#172438", "#223249", "#F3EFE6", "#B8C2CF", "#C49A62", "#8FA9B8"),
      light: sw("#EEF0F3", "#FFFFFF", "#1B2942", "#4C5B73", "#8C6239", "#46667F"),
    },
  },
  {
    id: "ivory-academic",
    name: "Ivory Academic",
    description: "A paper-like light theme for reading — ivory ground, ink text, deepened bronze accent. In dark: warm brown-black grounds with the same bronze.",
    defaultScheme: "light",
    variants: {
      dark: sw("#211C15", "#2B251B", "#F5F1E8", "#CFC4AB", "#D8A961", "#9DB4B8"),
      light: sw("#F5F1E8", "#FFFFFF", "#202A35", "#55626E", "#8A5F33", "#4E6675"),
    },
  },
  {
    id: "graphite-technology",
    name: "Graphite Technology",
    description: "Cool graphite neutrals with a steel-blue primary and a muted teal-green secondary.",
    defaultScheme: "dark",
    variants: {
      dark: sw("#171B22", "#242B35", "#F0F3F6", "#A5B0BD", "#75A9D1", "#8CBDAF"),
      light: sw("#EDF0F3", "#FFFFFF", "#1A222C", "#47586A", "#2E6CA6", "#27765F"),
    },
  },
  {
    id: "forest-intelligence",
    name: "Forest Intelligence",
    description: "Deep forest green surfaces, warm ivory text and a brass accent. In light: pale sage paper with darkened brass.",
    defaultScheme: "dark",
    variants: {
      dark: sw("#172B27", "#243B35", "#F0EFE5", "#B7C5BA", "#C2A477", "#8EAF9C"),
      light: sw("#EEF2EC", "#FFFFFF", "#1B2A22", "#45594C", "#7C5E2C", "#3E6B52"),
    },
  },
  {
    id: "monochrome-studio",
    name: "Monochrome Studio",
    description: "A restrained near-black studio palette; light grey accent, no chromatic noise. In light: quiet off-white with graphite ink.",
    defaultScheme: "dark",
    variants: {
      dark: sw("#111315", "#202428", "#F4F4F0", "#AEB4B8", "#D0D3D2", "#9AA6AD"),
      light: sw("#F1F1EF", "#FFFFFF", "#16171A", "#4B5157", "#3C4147", "#5B636B"),
    },
  },
  {
    id: "classic-zellij",
    name: "Classic Zellij",
    description: "The original site style — plaster and ink, zellij teal and lapis with a saffron highlight, in both its classic light and dark forms.",
    defaultScheme: "light",
    variants: {
      dark: sw("#0F161B", "#172027", "#E8ECE9", "#9AA8B1", "#3FB8B0", "#8FA6F0"),
      light: sw("#F1F3EF", "#FFFFFF", "#131B22", "#55616B", "#0B6B68", "#233F8C"),
    },
  },
];

// Backwards-compatible convenience: each colorway's default-scheme swatches.
for (const th of PUBLIC_THEMES) th.swatches = th.variants[th.defaultScheme];

export const PUBLIC_THEME_IDS = PUBLIC_THEMES.map((t) => t.id);

/** Every concrete variant (colorway × scheme) — used by admin previews. */
export const PUBLIC_THEME_VARIANTS = PUBLIC_THEMES.flatMap((th) =>
  THEME_SCHEMES.map((scheme) => ({
    choice: `${th.id}:${scheme}`,
    themeId: th.id,
    scheme,
    name: `${th.name} — ${scheme === "light" ? "Light" : "Dark"}`,
    description: th.description,
    swatches: th.variants[scheme],
  })),
);

export function isPublicThemeId(value) {
  return typeof value === "string" && PUBLIC_THEME_IDS.includes(value);
}

export function themeById(id) {
  return PUBLIC_THEMES.find((t) => t.id === id) || PUBLIC_THEMES[0];
}

/**
 * Parse any stored choice (legacy bare id, "system", old "light"/"dark", or
 * composite "<id>:<mode>") into { themeId, mode }. themeId is null only for
 * the bare legacy "system" (colorway decided by the caller's fallback).
 * Returns null for anything unrecognised.
 */
export function parseThemeChoice(value) {
  if (typeof value !== "string" || !value) return null;
  if (value === SYSTEM_THEME_CHOICE) return { themeId: null, mode: "system" };
  if (value === "light") return { themeId: "ivory-academic", mode: "light" };
  if (value === "dark") return { themeId: "midnight-editorial", mode: "dark" };
  const [id, mode] = value.split(":");
  if (!isPublicThemeId(id)) return null;
  if (mode === undefined) return { themeId: id, mode: themeById(id).defaultScheme };
  if (THEME_MODES.includes(mode)) return { themeId: id, mode };
  return null;
}

/** A visitor choice is any parseable value (composite, bare id, system…). */
export function isThemeChoice(value) {
  return parseThemeChoice(value) !== null;
}

/** Canonical "<colorway>:<mode>" string for any accepted choice value. */
export function normalizeThemeChoice(value, fallback = DEFAULT_THEME_CHOICE) {
  const fb = parseThemeChoice(fallback) || { themeId: DEFAULT_PUBLIC_THEME, mode: "dark" };
  const parsed = parseThemeChoice(value) || fb;
  const themeId = parsed.themeId || fb.themeId || DEFAULT_PUBLIC_THEME;
  return `${themeId}:${parsed.mode}`;
}

/** Canonical choice string for a colorway + mode pair. */
export function themeChoiceFor(themeId, mode) {
  const id = isPublicThemeId(themeId) ? themeId : DEFAULT_PUBLIC_THEME;
  return `${id}:${THEME_MODES.includes(mode) ? mode : themeById(id).defaultScheme}`;
}

/** The colorway id of any choice value (legacy-friendly). */
export function normalizeThemeId(value, fallback = DEFAULT_PUBLIC_THEME) {
  const parsed = parseThemeChoice(value);
  if (parsed?.themeId) return parsed.themeId;
  const fb = parseThemeChoice(fallback);
  return fb?.themeId || DEFAULT_PUBLIC_THEME;
}

/**
 * Resolve a visitor choice to the concrete { themeId, scheme } to apply.
 * Mode "system" follows the OS preference within the chosen colorway;
 * the bare legacy "system" uses the fallback choice's colorway.
 */
export function resolveThemeChoice(choice, { prefersLight = false, fallback = DEFAULT_THEME_CHOICE } = {}) {
  const canonical = normalizeThemeChoice(choice, fallback);
  const { themeId, mode } = parseThemeChoice(canonical);
  const scheme = mode === "system" ? (prefersLight ? "light" : "dark") : mode;
  return { themeId, scheme };
}
