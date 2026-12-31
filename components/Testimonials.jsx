import { TESTIMONIALS } from "../lib/testimonials";
import { SectionHeading } from "./Cards";

/** Proof quotes from TESTIMONIALS (lib/testimonials.js). Renders nothing while empty. */
export function Testimonials({ index = "TESTIMONIALS", title = "Kind words, on the record" }) {
  const items = (TESTIMONIALS || []).filter((t) => t?.quote);
  if (!items.length) return null;
  return (
    <section className="block">
      <div className="w">
        <SectionHeading index={index} title={title} />
        <div className="card-grid card-grid-auto">
          {items.map((t, i) => (
            <figure className="card" key={i} style={{ margin: 0 }}>
              <blockquote style={{ margin: 0 }}>
                <p style={{ margin: 0 }}>“{t.quote}”</p>
              </blockquote>
              <figcaption className="meta" style={{ marginTop: 14 }}>
                <b style={{ color: "var(--text)" }}>{t.name}</b>
                {t.role ? <><br />{t.role}</> : null}
                {t.context ? <><br />{t.context}</> : null}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
