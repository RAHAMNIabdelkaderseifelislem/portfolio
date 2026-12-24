// Rahmani personal mark — a geometric "AR" monogram.
//
// Construction (48×48 grid, stroke-based so it stays legible at 16px):
// - "A": two climbing diagonals with a copper crossbar (the ascent / research axis)
// - "R": vertical stem, bowl, and a copper diagonal leg (the engineering stroke)
// - The framed variant wraps the glyph in an open square frame — open at the
//   top-right, suggesting iteration / continuous improvement rather than a
//   closed system.
// Variants: framed | plain | mono (single colour, for documents) |
// tile-dark | tile-light (app-icon / GitHub avatar tiles).

function glyph(copperStroke) {
  return (
    <>
      {/* A */}
      <path d="M10 36 L17.5 15 L25 36" fill="none" strokeWidth="3.4" strokeLinecap="square" strokeLinejoin="miter" />
      <path d="M13.4 28 H21.6" fill="none" stroke={copperStroke} strokeWidth="3.4" strokeLinecap="square" />
      {/* R */}
      <path d="M28.5 36 V15" fill="none" strokeWidth="3.4" strokeLinecap="square" />
      <path d="M28.5 15 H34 C37 15 38.4 17 38.4 20 C38.4 23 37 25 34 25 H28.5" fill="none" strokeWidth="3.4" strokeLinecap="square" strokeLinejoin="miter" />
      <path d="M32.8 25 L38.5 36" fill="none" stroke={copperStroke} strokeWidth="3.4" strokeLinecap="square" />
    </>
  );
}

const FRAME = (
  <path d="M40 10 H10 V38 H38" fill="none" strokeWidth="2.6" strokeLinecap="square" />
);

export function RahmaniMark({ variant = "framed", className = "mark", decorative = false }) {
  const a11y = decorative
    ? { "aria-hidden": true, focusable: false }
    : { role: "img", "aria-label": "AR monogram of AbdElKader Seif El Islem Rahmani" };

  if (variant === "tile-dark" || variant === "tile-light") {
    const dark = variant === "tile-dark";
    return (
      <svg className={className} viewBox="0 0 48 48" {...a11y}>
        <rect x="1" y="1" width="46" height="46" rx="9" fill={dark ? "#182235" : "#F1EDE3"} />
        <g stroke={dark ? "#F1EDE3" : "#182235"}>{glyph(dark ? "#BE9863" : "#8A6234")}</g>
      </svg>
    );
  }

  const copper = variant === "mono" ? "currentColor" : "var(--accent)";
  return (
    <svg className={className} viewBox="0 0 48 48" {...a11y}>
      <g stroke="currentColor">
        {variant === "framed" && FRAME}
        {glyph(copper)}
      </g>
    </svg>
  );
}

/** Primary lockup: mark + RAHMANI wordmark, full professional name beneath. */
export function BrandLockup({ markVariant = "framed", sub = "AbdElKader Seif El Islem Rahmani" }) {
  return (
    <span className="brand-lockup">
      <RahmaniMark variant={markVariant} decorative className="mark" />
      <span>
        <span className="brand-name">RAHMANI</span>
        {sub && <span className="brand-sub">{sub}</span>}
      </span>
    </span>
  );
}
