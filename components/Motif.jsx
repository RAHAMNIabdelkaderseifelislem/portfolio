// Recurring visual signature: the two-squares eight-point mark and the
// conceptual agent loop (perception → reasoning → memory → adaptation →
// evaluation). The loop is a research-concept diagram, captioned as such —
// it does not claim to depict a deployed system.

// Two overlapping squares — the personal mark, reused in header, footer and favicon.
export function StarMark({ className = "mark" }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <rect x="9" y="9" width="22" height="22" fill="none" stroke="var(--annotation)" strokeWidth="2.4" />
      <rect x="9" y="9" width="22" height="22" fill="none" stroke="var(--accent)" strokeWidth="2.4" transform="rotate(45 20 20)" />
    </svg>
  );
}

const NODES = [
  { label: "perception", x: 170, y: 44 },
  { label: "reasoning", x: 288, y: 128 },
  { label: "memory", x: 244, y: 266 },
  { label: "adaptation", x: 96, y: 266 },
  { label: "evaluation", x: 52, y: 128 },
];

export function AgentLoopDiagram() {
  return (
    <svg className="agent-loop" viewBox="0 0 340 340" role="img" aria-label="Conceptual loop of an adaptive intelligent agent: perception, reasoning, memory, adaptation and evaluation">
      <circle className="ring" cx="170" cy="170" r="126" />
      {/* saffron tick marking the current point of attention on the loop */}
      <line className="tick" x1="170" y1="38" x2="170" y2="52" />
      {NODES.map((n, i) => (
        <g key={n.label}>
          <circle className={`node${i % 2 ? " alt" : ""}`} cx={n.x} cy={n.y} r="37" />
          <text x={n.x} y={n.y + 4} textAnchor="middle">{n.label}</text>
        </g>
      ))}
      <text className="hub" x="170" y="164" textAnchor="middle">intelligent</text>
      <text className="hub" x="170" y="180" textAnchor="middle">agent</text>
    </svg>
  );
}

export function DiagramCaption() {
  return (
    <figure className="diagram-card" style={{ margin: 0 }}>
      <AgentLoopDiagram />
      <figcaption>
        Fig. 01 — The loop this research programme investigates: perceive, reason, remember, adapt,
        evaluate, repeat. A conceptual diagram of the research questions, not a deployed architecture.
      </figcaption>
    </figure>
  );
}
