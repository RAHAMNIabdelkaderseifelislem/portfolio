"use client";

import { useMemo, useState } from "react";
import { KIND_LABELS } from "../lib/studio";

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
 * Presentations viewer for one Course Studio course. Receives only the
 * sanitized public shape (lib/studio.js): preview/download URLs are
 * derived server-side, Drive file ids never reach the browser.
 */
export default function StudioViewer({ presentations }) {
  const items = Array.isArray(presentations) ? presentations : [];
  const initial = items.find((p) => p.previewUrl)?.id || items[0]?.id || "";
  const [selectedId, setSelectedId] = useState(initial);
  const selected = useMemo(
    () => items.find((p) => p.id === selectedId) || items[0] || null,
    [items, selectedId],
  );

  if (!items.length) {
    return <p style={{ color: "var(--muted)" }}>No public presentations yet.</p>;
  }

  return (
    <div className="cols" style={{ alignItems: "start" }}>
      <div>
        <ul className="rows" style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {items.map((p) => {
            const active = selected && p.id === selected.id;
            return (
              <li key={p.id} className="row-item">
                <button
                  type="button"
                  className="btn"
                  aria-pressed={active}
                  onClick={() => setSelectedId(p.id)}
                  style={{ width: "100%", textAlign: "left", opacity: active ? 1 : 0.75 }}
                >
                  <span className="chip">{KIND_LABELS[p.kind] || "File"}</span>{" "}
                  <span style={{ fontWeight: active ? 600 : 400 }}>{p.title}</span>
                </button>
                <p className="meta" style={{ marginTop: 4 }}>
                  {[formatSize(p.sizeBytes), formatModified(p.modifiedTime)].filter(Boolean).join(" · ")}
                </p>
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        {selected.previewUrl ? (
          <iframe
            key={selected.id}
            src={selected.previewUrl}
            title={`${selected.title} — preview`}
            loading="lazy"
            style={{ width: "100%", aspectRatio: "16 / 9", border: "1px solid var(--line)", background: "#000" }}
            allowFullScreen
          />
        ) : (
          <p style={{ color: "var(--muted)" }}>
            No inline preview for this file. Download it below to view it in full.
          </p>
        )}
        <h2 style={{ fontSize: "1.25rem", margin: "16px 0 6px" }}>{selected.title}</h2>
        {selected.description ? <p>{selected.description}</p> : null}
        <p className="meta">
          {[KIND_LABELS[selected.kind] || "File", formatSize(selected.sizeBytes), formatModified(selected.modifiedTime)]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {selected.downloadUrl ? (
          <p>
            <a className="btn" href={selected.downloadUrl} download>
              Download {KIND_LABELS[selected.kind] || "file"}
            </a>
          </p>
        ) : (
          <p className="meta">Downloads are not enabled for this file.</p>
        )}
      </div>
    </div>
  );
}
