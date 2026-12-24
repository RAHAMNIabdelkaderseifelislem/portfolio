// Public theme registry — the single source of truth for visitor-selectable
// themes. Pure data + helpers (no DOM), so it is safe to import from server
// components, the inline pre-paint script builder, client components, the
// admin Appearance panel and unit tests.
//
// The actual design tokens live in app/globals.css, keyed by
// `:root[data-theme="<id>"]` (and `[data-public-theme="<id>"]` preview scopes
// inside the admin). This module only names the themes and resolves choices;
// it never hard-codes component colours.

export const DEFAULT_PUBLIC_THEME = "midnight-editorial";
export const SYSTEM_THEME_CHOICE = "system";

/** localStorage key for the visitor's own choice (never sent to the server). */
export const THEME_STORAGE_KEY = "portfolio-theme";
/** Legacy two-theme key, migrated by the pre-paint script and the selector. */
export const LEGACY_THEME_STORAGE_KEY = "theme";

export const PUBLIC_THEMES = [
  {
    id: "midnight-editorial",
    name: "Midnight Editorial",
    scheme: "dark",
    description: "The signature identity — deep indigo ink, parchment text, antique copper.",
    // Palette shown in previews (mirrors the CSS tokens in globals.css).
    swatches: { bg: "#172438", surface: "#223249", text: "#F3EFE6", muted: "#B8C2CF", accent: "#C49A62", accent2: "#8FA9B8" },
  },
  {
    id: "ivory-academic",
    name: "Ivory Academic",
    scheme: "light",
    description: "A paper-like light theme for reading — ivory ground, ink text, deepened bronze accent.",
    swatches: { bg: "#F5F1E8", surface: "#FFFFFF", text: "#202A35", muted: "#55626E", accent: "#8A5F33", accent2: "#4E6675" },
  },
  {
    id: "graphite-technology",
    name: "Graphite Technology",
    scheme: "dark",
    description: "Cool graphite neutrals with a steel-blue primary and a muted teal-green secondary.",
    swatches: { bg: "#171B22", surface: "#242B35", text: "#F0F3F6", muted: "#A5B0BD", accent: "#75A9D1", accent2: "#8CBDAF" },
  },
  {
    id: "forest-intelligence",
    name: "Forest Intelligence",
    scheme: "dark",
    description: "Deep forest green surfaces, warm ivory text and a brass accent.",
    swatches: { bg: "#172B27", surface: "#243B35", text: "#F0EFE5", muted: "#B7C5BA", accent: "#C2A477", accent2: "#8EAF9C" },
  },
  {
    id: "monochrome-studio",
    name: "Monochrome Studio",
    scheme: "dark",
    description: "A restrained near-black studio palette; light grey accent, no chromatic noise.",
    swatches: { bg: "#111315", surface: "#202428", text: "#F4F4F0", muted: "#AEB4B8", accent: "#D0D3D2", accent2: "#9AA6AD" },
  },
];

export const PUBLIC_THEME_IDS = PUBLIC_THEMES.map((t) => t.id);

export function isPublicThemeId(value) {
  return typeof value === "string" && PUBLIC_THEME_IDS.includes(value);
}

/** A visitor choice is one of the five themes, or "system". */
export function isThemeChoice(value) {
  return value === SYSTEM_THEME_CHOICE || isPublicThemeId(value);
}

export function themeById(id) {
  return PUBLIC_THEMES.find((t) => t.id === id) || PUBLIC_THEMES[0];
}

/**
 * Normalise any stored/admin value to a valid theme id. Legacy values map:
 * "light" -> ivory-academic, "dark" -> midnight-editorial (the previous
 * two-theme system), anything unknown -> the given fallback (Midnight).
 */
export function normalizeThemeId(value, fallback = DEFAULT_PUBLIC_THEME) {
  if (isPublicThemeId(value)) return value;
  if (value === "light") return "ivory-academic";
  if (value === "dark") return "midnight-editorial";
  return isPublicThemeId(fallback) ? fallback : DEFAULT_PUBLIC_THEME;
}

/**
 * Resolve a visitor choice to the concrete theme id to apply.
 * "system" follows the OS preference: light -> Ivory Academic,
 * dark -> Midnight Editorial. Unknown choices fall back safely.
 */
export function resolveThemeChoice(choice, { prefersLight = false, fallback = DEFAULT_PUBLIC_THEME } = {}) {
  if (choice === SYSTEM_THEME_CHOICE) return prefersLight ? "ivory-academic" : "midnight-editorial";
  if (isPublicThemeId(choice)) return choice;
  if (choice === "light") return "ivory-academic";
  if (choice === "dark") return "midnight-editorial";
  return normalizeThemeId(fallback);
}
