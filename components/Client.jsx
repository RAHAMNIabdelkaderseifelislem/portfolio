"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  PUBLIC_THEMES, DEFAULT_PUBLIC_THEME, SYSTEM_THEME_CHOICE,
  THEME_STORAGE_KEY, LEGACY_THEME_STORAGE_KEY,
  isThemeChoice, resolveThemeChoice, normalizeThemeId, themeById,
} from "../lib/themes";

/**
 * Visitor theme selector: five complete themes + a "system" option.
 * Applies instantly (no reload), persists only in this browser's
 * localStorage, and never touches site content or admin settings.
 * With no stored choice, the administrator-configured site default
 * (Appearance settings) is used; first-ever default is Midnight Editorial.
 */
export function ThemeSelector({ defaultTheme = DEFAULT_PUBLIC_THEME }) {
  const siteDefault = normalizeThemeId(defaultTheme);
  const [choice, setChoice] = useState(siteDefault);
  const [resolved, setResolved] = useState(siteDefault);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const btnRef = useRef(null);

  const apply = useCallback((c, persist = true) => {
    const prefersLight = typeof window !== "undefined" && typeof window.matchMedia === "function"
      && window.matchMedia("(prefers-color-scheme: light)").matches;
    const theme = resolveThemeChoice(c, { prefersLight, fallback: siteDefault });
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.setAttribute("data-theme-choice", isThemeChoice(c) ? c : "default");
    setChoice(isThemeChoice(c) ? c : siteDefault);
    setResolved(theme);
    if (persist) { try { localStorage.setItem(THEME_STORAGE_KEY, c); } catch { /* private mode */ } }
  }, [siteDefault]);

  // Sync React state with whatever the pre-paint script already applied.
  useEffect(() => {
    let stored = null;
    try { stored = localStorage.getItem(THEME_STORAGE_KEY); } catch { /* ignore */ }
    if (!stored) {
      try {
        const legacy = localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
        if (legacy === "light" || legacy === "dark") {
          stored = legacy === "light" ? "ivory-academic" : "midnight-editorial";
          localStorage.setItem(THEME_STORAGE_KEY, stored);
        }
      } catch { /* ignore */ }
    }
    if (isThemeChoice(stored)) apply(stored, false);
    else if (document.documentElement.getAttribute("data-theme") !== siteDefault) apply(siteDefault, false);
    else setResolved(document.documentElement.getAttribute("data-theme") || siteDefault);
  }, [apply, siteDefault]);

  // Keep a "system" choice in sync with OS light/dark changes.
  useEffect(() => {
    if (choice !== SYSTEM_THEME_CHOICE || typeof window.matchMedia !== "function") return undefined;
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => apply(SYSTEM_THEME_CHOICE, false);
    if (mq.addEventListener) mq.addEventListener("change", onChange);
    return () => { if (mq.removeEventListener) mq.removeEventListener("change", onChange); };
  }, [choice, apply]);

  // Close on outside click.
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const choose = (c) => { apply(c, true); setOpen(false); btnRef.current?.focus(); };

  const onPanelKey = (e) => {
    const items = [...(wrapRef.current?.querySelectorAll('[role="menuitemradio"]') || [])];
    const idx = items.indexOf(document.activeElement);
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); btnRef.current?.focus(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); items[(idx + 1) % items.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); items[(idx - 1 + items.length) % items.length]?.focus(); }
    else if (e.key === "Home") { e.preventDefault(); items[0]?.focus(); }
    else if (e.key === "End") { e.preventDefault(); items[items.length - 1]?.focus(); }
  };

  const current = themeById(resolved);
  const currentLabel = choice === SYSTEM_THEME_CHOICE ? `System — ${current.name}` : current.name;

  const option = (id, name, sub, swatches) => {
    const checked = choice === id;
    return (
      <button
        key={id}
        type="button"
        role="menuitemradio"
        aria-checked={checked}
        className={`theme-option${checked ? " is-current" : ""}`}
        onClick={() => choose(id)}
      >
        <span className="theme-swatch" aria-hidden="true">
          <i style={{ background: swatches.bg }} />
          <i style={{ background: swatches.surface }} />
          <i style={{ background: swatches.accent }} />
          <i style={{ background: swatches.accent2 }} />
        </span>
        <span className="theme-option-text">
          <span className="theme-option-name">{name}</span>
          <span className="theme-option-sub">{sub}</span>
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
        <span className="theme-dot" style={{ background: current.swatches.accent }} aria-hidden="true" />
        <span className="theme-current-name">{currentLabel}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="theme-panel" role="menu" aria-label="Choose a theme" onKeyDown={onPanelKey}>
          <p className="theme-panel-title">Theme<span className="theme-panel-note"> · saved on this device only</span></p>
          {PUBLIC_THEMES.map((th) => option(th.id, th.name, th.scheme === "light" ? "Light" : "Dark", th.swatches))}
          {option(SYSTEM_THEME_CHOICE, "System", `Follows your device — now ${current.name}`, themeById(resolved).swatches)}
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
