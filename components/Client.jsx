"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  PUBLIC_THEMES, DEFAULT_PUBLIC_THEME,
  THEME_STORAGE_KEY, LEGACY_THEME_STORAGE_KEY,
  isThemeChoice, parseThemeChoice, normalizeThemeChoice, resolveThemeChoice,
  themeChoiceFor, themeById,
} from "../lib/themes";

/**
 * Visitor theme selector: six colorways, each in light and dark, plus a
 * Light / Dark / System mode. Applies instantly (no reload), persists only
 * in this browser's localStorage as "<colorway>:<mode>" (legacy bare ids and
 * "system" are migrated), and never touches content or admin settings. With
 * no stored choice, the administrator-configured site default (Appearance
 * settings) is used; the first-ever default is Midnight Editorial · Dark.
 */
export function ThemeSelector({ defaultTheme = DEFAULT_PUBLIC_THEME }) {
  const siteDefault = normalizeThemeChoice(defaultTheme);
  const [choice, setChoice] = useState(siteDefault);
  const [resolved, setResolved] = useState(() => resolveThemeChoice(siteDefault));
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const btnRef = useRef(null);

  const apply = useCallback((c, persist = true) => {
    const prefersLight = typeof window !== "undefined" && typeof window.matchMedia === "function"
      && window.matchMedia("(prefers-color-scheme: light)").matches;
    const canonical = normalizeThemeChoice(c, siteDefault);
    const r = resolveThemeChoice(canonical, { prefersLight, fallback: siteDefault });
    const el = document.documentElement;
    el.setAttribute("data-theme", r.themeId);
    el.setAttribute("data-scheme", r.scheme);
    el.setAttribute("data-theme-choice", canonical);
    setChoice(canonical);
    setResolved(r);
    if (persist) { try { localStorage.setItem(THEME_STORAGE_KEY, canonical); } catch { /* private mode */ } }
  }, [siteDefault]);

  // Sync React state with whatever the pre-paint script already applied.
  useEffect(() => {
    let stored = null;
    try { stored = localStorage.getItem(THEME_STORAGE_KEY); } catch { /* ignore */ }
    if (!stored) {
      try {
        const legacy = localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
        if (legacy === "light" || legacy === "dark") {
          stored = legacy === "light" ? "ivory-academic:light" : "midnight-editorial:dark";
          localStorage.setItem(THEME_STORAGE_KEY, stored);
        }
      } catch { /* ignore */ }
    }
    if (isThemeChoice(stored)) apply(stored, false);
    else {
      const el = document.documentElement;
      const dflt = resolveThemeChoice(siteDefault);
      if (el.getAttribute("data-theme") !== dflt.themeId || el.getAttribute("data-scheme") !== dflt.scheme) apply(siteDefault, false);
      else setResolved({ themeId: el.getAttribute("data-theme") || dflt.themeId, scheme: el.getAttribute("data-scheme") || dflt.scheme });
    }
  }, [apply, siteDefault]);

  const currentMode = parseThemeChoice(choice)?.mode || "dark";
  const choiceThemeId = parseThemeChoice(choice)?.themeId || resolved.themeId;

  // Keep a "system" mode in sync with OS light/dark changes.
  useEffect(() => {
    if (currentMode !== "system" || typeof window.matchMedia !== "function") return undefined;
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => apply(choice, false);
    if (mq.addEventListener) mq.addEventListener("change", onChange);
    return () => { if (mq.removeEventListener) mq.removeEventListener("change", onChange); };
  }, [currentMode, choice, apply]);

  // Close on outside click.
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const chooseColorway = (id) => apply(themeChoiceFor(id, currentMode), true);
  const chooseMode = (mode) => apply(themeChoiceFor(choiceThemeId, mode), true);

  const onPanelKey = (e) => {
    const items = [...(wrapRef.current?.querySelectorAll('[role="menuitemradio"]') || [])];
    const idx = items.indexOf(document.activeElement);
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); btnRef.current?.focus(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); items[(idx + 1) % items.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); items[(idx - 1 + items.length) % items.length]?.focus(); }
    else if (e.key === "Home") { e.preventDefault(); items[0]?.focus(); }
    else if (e.key === "End") { e.preventDefault(); items[items.length - 1]?.focus(); }
  };

  const current = themeById(resolved.themeId);
  const schemeName = resolved.scheme === "light" ? "Light" : "Dark";
  const modeLabel = currentMode === "system" ? `System · ${schemeName}` : schemeName;
  const currentLabel = `${current.name} · ${modeLabel}`;
  const currentSwatches = current.variants[resolved.scheme];

  const option = (th) => {
    const checked = choiceThemeId === th.id;
    const swatches = th.variants[resolved.scheme];
    return (
      <button
        key={th.id}
        type="button"
        role="menuitemradio"
        aria-checked={checked}
        className={`theme-option${checked ? " is-current" : ""}`}
        onClick={() => chooseColorway(th.id)}
      >
        <span className="theme-swatch" aria-hidden="true">
          <i style={{ background: swatches.bg }} />
          <i style={{ background: swatches.surface }} />
          <i style={{ background: swatches.accent }} />
          <i style={{ background: swatches.accent2 }} />
        </span>
        <span className="theme-option-text">
          <span className="theme-option-name">{th.name}</span>
          <span className="theme-option-sub">{schemeName} variant</span>
        </span>
        {checked && <span className="theme-current-badge">Current</span>}
      </button>
    );
  };

  return (
    <div className="theme-menu-wrap" ref={wrapRef}>
      <button
        ref={btnRef}
        type="button"
        className="theme-toggle theme-selector-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Theme: ${currentLabel}. Change theme`}
        title={`Theme: ${currentLabel}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="theme-dot" style={{ background: currentSwatches.accent }} aria-hidden="true" />
        <span className="theme-current-name">{currentLabel}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="theme-panel" role="menu" aria-label="Choose a theme" onKeyDown={onPanelKey}>
          <p className="theme-panel-title">Theme<span className="theme-panel-note"> · saved on this device only</span></p>
          <div className="theme-mode-group" role="radiogroup" aria-label="Appearance mode (light, dark or system)">
            {["light", "dark", "system"].map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={currentMode === m}
                className={`theme-mode-btn${currentMode === m ? " is-current" : ""}`}
                onClick={() => chooseMode(m)}
              >
                {m === "light" ? "Light" : m === "dark" ? "Dark" : "System"}
              </button>
            ))}
          </div>
          {PUBLIC_THEMES.map(option)}
        </div>
      )}
    </div>
  );
}

// Backwards-compatible name (the old light/dark toggle).
export function ThemeToggle(props) {
  return <ThemeSelector {...props} />;
}

export function Portrait({ alt, src = "/photo.jpg", small = false, eager = false }) {
  const [ok, setOk] = useState(true);
  return (
    <div className={`ph${small ? " small" : ""}`} style={{ cursor: "default" }}>
      {ok ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} width={small ? 150 : 200} height={small ? 180 : 240} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} onError={() => setOk(false)} />
      ) : (
        <span>
          Photo
          <br />
          (add it in /admin)
        </span>
      )}
    </div>
  );
}

export function CopyButton({ text, label = "Copy" }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn quiet small"
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); } catch { /* clipboard unavailable */ }
        setDone(true);
        setTimeout(() => setDone(false), 2000);
      }}
    >
      {done ? "Copied" : label}
    </button>
  );
}
