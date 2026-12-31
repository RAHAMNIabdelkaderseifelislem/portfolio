import { SectionHeading } from "./Cards";

/**
 * Proof quotes from the admin-managed `testimonials` collection
 * (Admin → Site Content → Services, Steps & Testimonials).
 * Renders nothing while no visible quote exists.
 */
export function Testimonials({ items = [], index = "TESTIMONIALS", title = "Kind words, on the record" }) {
  const shown = (items || []).filter((t) => t?.quote && t?.visibility !== "hidden");
  if (!shown.length) return null;
  return (
    <section className="block">
      <div className="w">
        <SectionHeading index={index} title={title} />
        <div className="card-grid card-grid-auto">
          {shown.map((t, i) => (
            <figure className="card" key={t.id || i} style={{ margin: 0 }}>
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
