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

export function Field({ def, value, onChange, error, help, inputRef }) {
  const [key, label, kind, extra, defHelp] = def;
  const id = useId();
  const helpText = help ?? defHelp;
  const errorId = error ? `${id}-error` : undefined;
  const helpId = helpText ? `${id}-help` : undefined;
  const describedBy = [helpId, errorId].filter(Boolean).join(" ") || undefined;
  const under = (
    <>
      {helpText && <p className="field-help" id={helpId}>{helpText}</p>}
      {error && <p className="field-error" id={errorId} role="alert">{error}</p>}
    </>
  );
  if (kind === "tuples") return (<div><p className="sub" style={{ marginTop: 10 }}>{label}</p><TupleList items={value || []} onChange={onChange} {...extra} /></div>);
  if (kind === "strings") return (<div><p className="sub" style={{ marginTop: 10 }}>{label}</p><StringList items={value || []} onChange={onChange} {...extra} /></div>);
  if (kind === "checkbox") {
    return (
      <div>
        <label htmlFor={id} style={{ display: "flex", gap: 8, alignItems: "center", letterSpacing: 0, fontSize: 14, color: "var(--text)", textTransform: "none" }}>
          <input id={id} ref={inputRef} type="checkbox" style={{ width: "auto" }} checked={Boolean(value)} aria-invalid={error || undefined} aria-describedby={describedBy} onChange={(e) => onChange(e.target.checked)} />
          {label}
        </label>
        {under}
      </div>
    );
  }
  const common = { id, value: kind === "list" ? (value || []).join(", ") : value ?? "", "aria-invalid": error || undefined, "aria-describedby": describedBy };
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      {helpText && <p className="field-help" id={helpId}>{helpText}</p>}
      {kind === "area" ? (
        <textarea {...common} ref={inputRef} onChange={(e) => onChange(e.target.value)} />
      ) : kind === "md" ? (
        <textarea {...common} ref={inputRef} style={{ minHeight: 280, fontFamily: "var(--mono)", fontSize: 13.5 }} onChange={(e) => onChange(e.target.value)} />
      ) : kind === "select" ? (
        <select {...common} ref={inputRef} onChange={(e) => onChange(e.target.value)}>{extra.map((o) => <option key={o} value={o}>{o}</option>)}</select>
      ) : (
        <input {...common} ref={inputRef} inputMode={kind === "number" ? "numeric" : undefined} onChange={(e) => onChange(kind === "list" ? e.target.value.split(",").map((s) => s.trim()).filter(Boolean) : e.target.value)} />
      )}
      {error && <p className="field-error" id={errorId} role="alert">{error}</p>}
    </div>
  );
}

export function RowButtons({ i, items, onChange, noun = "item", onDuplicate }) {
  return (
    <>
      <button type="button" className="btn" aria-label={`Move ${noun} up`} onClick={() => onChange(moveIn(items, i, -1))}>↑</button>
      <button type="button" className="btn" aria-label={`Move ${noun} down`} onClick={() => onChange(moveIn(items, i, 1))}>↓</button>
      {onDuplicate && (
        <button type="button" className="btn" aria-label={`Duplicate ${noun}`} onClick={() => onDuplicate(i)}>Duplicate</button>
      )}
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
      {items.length === 0 && <p className="meta">No {noun} entries yet — add the first below.</p>}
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
      {items.length === 0 && <p className="meta">No {noun} rows yet — add the first below.</p>}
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
export function duplicateItem(item) {
  const copy = structuredClone(item || {});
  delete copy.id;
  if (typeof copy.title === "string" && copy.title) copy.title = `${copy.title} (copy)`;
  if (typeof copy.name === "string" && copy.name) copy.name = `${copy.name} (copy)`;
  if (typeof copy.slug === "string" && copy.slug) copy.slug = `${copy.slug}-copy`;
  return copy;
}

export function ObjList({ items, onChange, blank, fields, titleOf, noun = "entry", searchPlaceholder, errors }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const upd = (i, k, v) => onChange(items.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
  const dup = (i) => {
    const next = [...items];
    next.splice(i + 1, 0, duplicateItem(items[i]));
    onChange(next);
  };
  const statuses = useMemo(() => [...new Set(items.map((x) => x?.status).filter(Boolean))], [items]);
  const errFor = (i, field) => (errors || []).filter((e) => e.index === i && e.field === field).map((e) => e.message).join(" ") || undefined;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.map((it, i) => [it, i]).filter(([it]) => {
      if (statusFilter !== "all" && it?.status !== statusFilter) return false;
      return !q || JSON.stringify(it).toLowerCase().includes(q);
    });
  }, [items, query, statusFilter]);

  return (
    <div>
      <div className="search">
        <label htmlFor="obj-search">Search {noun}s</label>
        <input id="obj-search" type="search" placeholder={searchPlaceholder || `Search ${noun}s…`} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {statuses.length > 1 && (
        <div className="search">
          <label htmlFor="obj-status-filter">Filter by status</label>
          <select id="obj-status-filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses ({items.length})</option>
            {statuses.map((s) => (
              <option key={s} value={s}>{s} ({items.filter((x) => x?.status === s).length})</option>
            ))}
          </select>
        </div>
      )}
      <div className="row">
        <button type="button" className="btn p" onClick={() => onChange([structuredClone(blank), ...items])}>+ Add new {noun} (at top)</button>
        <span className="meta">{items.length} {noun}{items.length === 1 ? "" : "s"} total</span>
      </div>
      {items.length === 0 && (
        <div className="empty-state">No {noun} yet. Use “Add new {noun}” above to create the first one, then press Save.</div>
      )}
      {shown.map(([it, i]) => (
        <details className="item" key={`${it.id || it.slug || i}-${i}`}>
          <summary>{titleOf(it) || `(untitled ${noun})`}{it.visibility === "hidden" ? " · hidden" : ""}{it.status ? ` · ${it.status}` : ""}</summary>
          <div className="g2">
            {fields.map((d) => (
              <div key={d[0]} style={d[2] === "area" || d[2] === "md" || d[2] === "tuples" ? { gridColumn: "1 / -1" } : undefined}>
                <Field def={d} value={it[d[0]]} onChange={(v) => upd(i, d[0], v)} error={errFor(i, d[0])} />
              </div>
            ))}
          </div>
          <div className="row">
            <RowButtons i={i} items={items} onChange={onChange} noun={noun} onDuplicate={dup} />
          </div>
        </details>
      ))}
      {items.length > 0 && shown.length === 0 && <div className="empty-state">No {noun} matches your current search/filter.</div>}
    </div>
  );
}
