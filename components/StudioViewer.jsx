"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { KIND_LABELS, officeEmbedUrl } from "../lib/studio";
import { fillTemplate } from "../lib/format";

function formatSize(bytes) {
  if (!bytes || !Number.isFinite(bytes)) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatModified(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

/**
 * Big presentations viewer for one Course Studio course. Receives only the
 * sanitized public shape (lib/studio.js), already in filename order:
 * Previous lives at the top, Next at the end of the current file — so a
 * reader finishing one presentation continues straight into the next.
 * A numbered list below jumps directly to any presentation.
 */
export default function StudioViewer({ presentations, copy = {}, kindLabels }) {
  const t = (key, fallback) => copy?.[key] || fallback;
  const kindLabel = (kind) => (kindLabels && kindLabels[kind]) || KIND_LABELS[kind] || t("fileLabel", "File");
  const items = useMemo(() => (Array.isArray(presentations) ? presentations : []), [presentations]);
  const firstPreview = items.findIndex((p) => p.previewUrl || p.previewProxyPath);
  const [index, setIndex] = useState(firstPreview >= 0 ? firstPreview : 0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const topRef = useRef(null);
  const stageRef = useRef(null);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      stageRef.current?.requestFullscreen?.().catch(() => {});
    }
  }, []);

  const clamped = Math.min(Math.max(index, 0), Math.max(0, items.length - 1));
  const selected = items[clamped] || null;

  const go = useCallback((next, scroll = true) => {
    setIndex((current) => {
      const target = Math.min(Math.max(next, 0), Math.max(0, items.length - 1));
      if (target === current) return current;
      if (scroll) requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
      return target;
    });
  }, [items.length]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowRight") go(clamped + 1);
      else if (e.key === "ArrowLeft") go(clamped - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [clamped, go]);

  if (!items.length || !selected) {
    return <p style={{ color: "var(--muted)" }}>{t("emptyText", "No public presentations yet.")}</p>;
  }

  const numberOf = (p, i) => String(p.order != null ? p.order : i + 1).padStart(2, "0");
  const isFirst = clamped === 0;
  const isLast = clamped === items.length - 1;
  // PPTX decks load via the Office viewer, fed from /api/studio/download
  // on this origin (Microsoft's fetcher cannot ingest Google uc URLs).
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const officeSrc = selected.previewProxyPath && origin
    ? officeEmbedUrl(`${origin}${selected.previewProxyPath}`)
    : null;
  const previewSrc = officeSrc || selected.previewUrl;

  return (
    <div ref={topRef}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <button
          type="button"
          className="btn"
          onClick={() => go(clamped - 1)}
          disabled={isFirst}
          aria-label={t("previousAriaLabel", "Previous presentation")}
        >
          {t("previousLabel", "← Previous")}
        </button>
        <span className="mono" aria-live="polite" style={{ fontSize: 13 }}>
          {numberOf(selected, clamped)} / {String(items.length).padStart(2, "0")} · {selected.title}
        </span>
        <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
          <span className="chip">{kindLabel(selected.kind)}</span>
          <button type="button" className="btn" onClick={toggleFullscreen} aria-label={isFullscreen ? t("exitFullscreenAriaLabel", "Exit full screen") : t("fullscreenAriaLabel", "View full screen")}>
            {isFullscreen ? t("exitFullscreenLabel", "Exit full screen") : t("fullscreenLabel", "Full screen")}
          </button>
        </span>
      </div>

      <div ref={stageRef} className="studio-stage">
        {previewSrc ? (
          <iframe
            key={selected.id}
            src={previewSrc}
            title={fillTemplate(t("previewTitleTemplate", "{title} — preview"), { title: selected.title })}
            loading="lazy"
            allowFullScreen
          />
        ) : (
          <div
            style={{
              height: "100%", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center",
            }}
          >
            <p style={{ color: "var(--muted)", margin: 0 }}>
              {selected.previewProxyPath && !origin
                ? t("loadingPreviewText", "Loading preview…")
                : t("noPreviewText", "No inline preview for this file. Download it below to view it in full.")}
            </p>
          </div>
        )}
      </div>

      <h2 style={{ fontSize: "1.5rem", margin: "20px 0 6px" }}>
        {numberOf(selected, clamped)}. {selected.title}
      </h2>
      {selected.description ? <p>{selected.description}</p> : null}
      <p className="meta">
        {[kindLabel(selected.kind), formatSize(selected.sizeBytes), formatModified(selected.modifiedTime)]
          .filter(Boolean)
          .join(" · ")}
      </p>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 8 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {selected.downloadUrl ? (
            <a className="btn" href={selected.downloadUrl} download>
              {fillTemplate(t("downloadTemplate", "Download {kind}"), { kind: kindLabel(selected.kind) })}
            </a>
          ) : (
            <span className="meta">{t("downloadNotEnabledText", "Downloads are not enabled for this file.")}</span>
          )}
          {selected.openUrl ? (
            <a className="btn" href={selected.openUrl} target="_blank" rel="noopener noreferrer">
              {t("openInDriveLabel", "Open in Drive")} ↗
            </a>
          ) : null}
        </div>
        <button
          type="button"
          className="btn"
          onClick={() => go(clamped + 1)}
          disabled={isLast}
          aria-label={t("nextAriaLabel", "Next presentation")}
        >
          {isLast ? t("lastLabel", "Last presentation") : t("nextLabel", "Next presentation →")}
        </button>
      </div>

      <h3 style={{ marginTop: 36, marginBottom: 10 }}>{t("allPresentationsTitle", "All presentations")}</h3>
      <ol
        style={{
          listStyle: "none", margin: 0, padding: 0,
          display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 10,
        }}
      >
        {items.map((p, i) => (
          <li key={p.id}>
            <button
              type="button"
              className="btn"
              aria-pressed={i === clamped}
              aria-current={i === clamped ? "true" : undefined}
              onClick={() => go(i)}
              style={{ width: "100%", textAlign: "left", opacity: i === clamped ? 1 : 0.8 }}
            >
              <span className="mono">{numberOf(p, i)}</span>{" "}
              <span className="chip">{kindLabel(p.kind)}</span>{" "}
              <span style={{ fontWeight: i === clamped ? 600 : 400 }}>{p.title}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="meta" style={{ marginTop: 10 }}>
        {t("tipText", "Tip: use ← / → arrow keys to move between presentations.")}
      </p>
    </div>
  );
}
