"use client";
import { useState } from "react";

export function ThemeToggle() {
  const [label, setLabel] = useState("Switch to light theme");
  return (
    <button
      className="theme-toggle"
      aria-label={label}
      title={label}
      onClick={() => {
        const r = document.documentElement;
        const next = r.getAttribute("data-theme") === "light" ? "dark" : "light";
        r.setAttribute("data-theme", next);
        try { localStorage.setItem("theme", next); } catch { /* private mode */ }
        setLabel(next === "dark" ? "Switch to light theme" : "Switch to dark theme");
      }}
    >
      <span aria-hidden="true">◐</span>
    </button>
  );
}

export function Portrait({ alt, src = "/photo.jpg", small = false }) {
  const [ok, setOk] = useState(true);
  return (
    <div className={`ph${small ? " small" : ""}`} style={{ cursor: "default" }}>
      {ok ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} width={small ? 150 : 200} height={small ? 180 : 240} loading="lazy" onError={() => setOk(false)} />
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
