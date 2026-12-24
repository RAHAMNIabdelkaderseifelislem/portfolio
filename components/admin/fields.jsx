"use client";
import { useId, useMemo, useState } from "react";

/* ---------- reusable field widgets (modular admin) ---------- */

export function moveIn(arr, i, d) {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const n = [...arr];
  [n[i], n[j]] = [n[j], n[i]];
  return n;
}

export function Field({ def, value, onChange }) {
  const [key, label, kind, extra] = def;
  const id = useId();
  if (kind === "tuples") return (<div><p className="sub" style={{ marginTop: 10 }}>{label}</p><TupleList items={value || []} onChange={onChange} {...extra} /></div>);
  if (kind === "strings") return (<div><p className="sub" style={{ marginTop: 10 }}>{label}</p><StringList items={value || []} onChange={onChange} {...extra} /></div>);
  if (kind === "checkbox") {
    return (
      <div>
        <label htmlFor={id} style={{ display: "flex", gap: 8, alignItems: "center", textTransform: "none", letterSpacing: 0, fontSize: 14, color: "var(--text)" }}>
          <input id={id} type="checkbox" style={{ width: "auto" }} checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
          {label}
        </label>
      </div>
    );
  }
  const common = { id, value: kind === "list" ? (value || []).join(", ") : value ?? "" };
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      {kind === "area" ? (
        <textarea {...common} onChange={(e) => onChange(e.target.value)} />
      ) : kind === "md" ? (
        <textarea {...common} style={{ minHeight: 280, fontFamily: "var(--mono)", fontSize: 13.5 }} onChange={(e) => onChange(e.target.value)} />
      ) : kind === "select" ? (
        <select {...common} onChange={(e) => onChange(e.target.value)}>{extra.map((o) => <option key={o} value={o}>{o}</option>)}</select>
      ) : (
        <input {...common} inputMode={kind === "number" ? "numeric" : undefined} onChange={(e) => onChange(kind === "list" ? e.target.value.split(",").map((s) => s.trim()).filter(Boolean) : e.target.value)} />
      )}
    </div>
  );
}

export function RowButtons({ i, items, onChange, noun = "item" }) {
  return (
    <>
      <button type="button" className="btn" aria-label={`Move ${noun} up`} onClick={() => onChange(moveIn(items, i, -1))}>↑</button>
      <button type="button" className="btn" aria-label={`Move ${noun} down`} onClick={() => onChange(moveIn(items, i, 1))}>↓</button>
      <button
        type="button"
        className="btn d"
        aria-label={`Remove ${noun}`}
        onClick={() => {
          if (confirm(`Remove this ${noun}? This is not saved until you press Save, but the entry will be removed from the form.`)) {
            onChange(items.filter((_, j) => j !== i));
          }
        }}
      >
        ✕
      </button>
    </>
  );
}

// list of plain strings (certifications, CV lines, about paragraphs)
export function StringList({ items, onChange, noun = "item", area = false }) {
  return (
    <div>
      {items.map((t, i) => (
        <div className="srow" key={i}>
          {area ? <textarea aria-label={noun} value={t} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} />
            : <input aria-label={noun} value={t} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} />}
          <RowButtons i={i} items={items} onChange={onChange} noun={noun} />
        </div>
      ))}
      <div className="row"><button type="button" className="btn" onClick={() => onChange([...items, ""])}>+ Add {noun}</button></div>
    </div>
  );
}

// list of small records like [label, text] or [name, url, description]
export function TupleList({ items, onChange, labels, noun = "row", area = true }) {
  const upd = (i, j, v) => onChange(items.map((t, a) => (a === i ? labels.map((_, b) => (b === j ? v : t[b] ?? "")) : t)));
  return (
    <div>
      {items.map((t, i) => (
        <div className="tuple" key={i}>
          <div className="g2">
            {labels.map((l, j) => {
              const last = j === labels.length - 1 && area;
              return (
                <div key={j} style={last && labels.length > 2 ? { gridColumn: "1 / -1" } : undefined}>
                  <Field def={[String(j), l, last ? "area" : "text"]} value={t[j]} onChange={(v) => upd(i, j, v)} />
                </div>
              );
            })}
          </div>
          <div className="row"><RowButtons i={i} items={items} onChange={onChange} noun={noun} /></div>
        </div>
      ))}
      <div className="row"><button type="button" className="btn" onClick={() => onChange([...items, labels.map(() => "")])}>+ Add {noun}</button></div>
    </div>
  );
}

// Searchable list of full entries (publications, projects, articles, …)
export function ObjList({ items, onChange, blank, fields, titleOf, noun = "entry", searchPlaceholder }) {
  const [query, setQuery] = useState("");
  const upd = (i, k, v) => onChange(items.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.map((it, i) => [it, i]);
    return items.map((it, i) => [it, i]).filter(([it]) => JSON.stringify(it).toLowerCase().includes(q));
  }, [items, query]);

  return (
    <div>
      <div className="search">
        <label htmlFor="obj-search">Search {noun}s</label>
        <input id="obj-search" type="search" placeholder={searchPlaceholder || `Search ${noun}s…`} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="row"><button type="button" className="btn p" onClick={() => onChange([structuredClone(blank), ...items])}>+ Add new {noun} (at top)</button></div>
      {shown.map(([it, i]) => (
        <details className="item" key={`${it.id || it.slug || i}-${i}`}>
          <summary>{titleOf(it) || `(untitled ${noun})`}{it.visibility === "hidden" ? " · hidden" : ""}{it.status ? ` · ${it.status}` : ""}</summary>
          <div className="g2">
            {fields.map((d) => (
              <div key={d[0]} style={d[2] === "area" || d[2] === "md" || d[2] === "tuples" ? { gridColumn: "1 / -1" } : undefined}>
                <Field def={d} value={it[d[0]]} onChange={(v) => upd(i, d[0], v)} />
              </div>
            ))}
          </div>
          <div className="row">
            <RowButtons i={i} items={items} onChange={onChange} noun={noun} />
          </div>
        </details>
      ))}
      {query && shown.length === 0 && <p className="meta">No {noun} matches “{query}”.</p>}
    </div>
  );
}
