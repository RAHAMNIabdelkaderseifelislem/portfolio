import { getPublicContent, safeUrl } from "../../../lib/content";
import { SectionHeading } from "../../../components/Cards";
import { Crumbs } from "../../../components/PageBits";
import { Testimonials } from "../../../components/Testimonials";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const c = await getPublicContent().catch(() => null);
  const copy = c?.site?.copy?.services || {};
  return {
    title: copy.seoTitle || "Services",
    description: copy.seoDescription || undefined,
    alternates: { canonical: "/services" },
  };
}

export default async function ServicesPage() {
  const c = await getPublicContent().catch(() => null);
  const ct = c?.contact || {};
  const copy = c?.site?.copy?.services || {};
  const common = c?.site?.copy?.common || {};
  const tracks = (c?.serviceTracks || []).filter((t) => t?.visibility !== "hidden" && t?.title);
  const steps = (c?.engagementSteps || []).filter((t) => t?.visibility !== "hidden" && t?.title);
  const evidenceLinks = (c?.navigationItems || []).filter((n) => n?.group === "services" && n?.visibility !== "hidden");
  const bookingUrl = ct.bookingUrl && safeUrl(ct.bookingUrl) !== "#" ? ct.bookingUrl : "";
  const trackHref = (t) => (t.ctaUrl && safeUrl(t.ctaUrl) !== "#" ? safeUrl(t.ctaUrl) : `/contact?topic=${encodeURIComponent(t.key || "")}#inquiry`);

  return (
    <div className="w">
      <div className="page-head">
        <Crumbs
          ariaLabel={common.breadcrumbLabel}
          items={[{ name: common.homeLabel || "Home", path: "/" }, { name: copy.title || "Services" }]}
        />
        <p className="annotation" style={{ marginBottom: 12 }}>{copy.eyebrow || "Services"}</p>
        <h1>{copy.title || "Work with me"}</h1>
        <p className="lede">{copy.lede || ""}</p>
        <div className="hero-actions">
          <a className="btn primary" href="/contact">{copy.primaryCtaLabel || "Start an enquiry"}</a>
          {bookingUrl ? (
            <a className="btn quiet" href={bookingUrl} target="_blank" rel="noopener noreferrer">{ct.bookingLabel || "Book a call"} ↗</a>
          ) : null}
          <a className="btn quiet" href="/lecturing">{copy.lecturingRecordLabel || "Lecturing record"}</a>
        </div>
      </div>

      <section className="block">
        <SectionHeading index={copy.tracksIndex || "TRACKS"} title={copy.tracksTitle || "Three tracks"} />
        <div className="card-grid card-grid-auto">
          {tracks.map((t) => (
            <article className="card service-card" key={t.id || t.key || t.title}>
              {t.audience && <span className="meta">{t.audience}</span>}
              <h3>{t.title}</h3>
              {(t.items || []).length > 0 && (
                <ul style={{ color: "var(--muted)", paddingLeft: 18, margin: "8px 0 18px" }}>
                  {t.items.map((item) => <li key={item}>{item}</li>)}
                </ul>
              )}
              {t.ctaLabel && (
                <p style={{ marginTop: "auto", marginBottom: 0 }}>
                  <a className="btn small" href={trackHref(t)}>{t.ctaLabel} →</a>
                </p>
              )}
            </article>
          ))}
        </div>
      </section>

      {steps.length > 0 && (
        <section className="block">
          <SectionHeading index={copy.processIndex || "PROCESS"} title={copy.processTitle || "How engagements start"} />
          <div className="steps">
            {steps.map((step, i) => (
              <div className="step" key={step.id || step.title}>
                <span className="n">{String(i + 1).padStart(2, "0")}</span>
                <b>{step.title}</b>
                <span>{step.body}</span>
              </div>
            ))}
          </div>
          {(ct.academicEmail || ct.professionalEmail) && (
            <p className="meta" style={{ marginTop: 16 }}>
              {copy.directChannelsPrefix || "Direct channels:"}{" "}
              {ct.academicEmail && <><a href={`mailto:${ct.academicEmail}`}>{ct.academicEmail}</a>{copy.academicSuffix || " (academic)"}</>}
              {ct.academicEmail && ct.professionalEmail ? " · " : ""}
              {ct.professionalEmail && <><a href={`mailto:${ct.professionalEmail}`}>{ct.professionalEmail}</a>{copy.professionalSuffix || " (professional)"}</>}
              {ct.whatsapp ? <> {copy.whatsappPrefix || "· WhatsApp via the"} <a href="/contact">{copy.whatsappLinkLabel || "contact page"}</a></> : null}.
            </p>
          )}
        </section>
      )}

      <Testimonials items={c?.testimonials || []} index={copy.testimonialsIndex || "PROOF"} title={copy.testimonialsTitle || "Kind words, on the record"} />

      <section className="block" style={{ borderBottom: 0 }}>
        <SectionHeading index={copy.evidenceIndex || "EVIDENCE"} title={copy.evidenceTitle || "Why these tracks"} />
        <div className="cols">
          <p style={{ color: "var(--muted)" }}>{copy.evidenceBody || ""}</p>
          <div>
            {evidenceLinks.map((n, i) => (
              <p key={n.id || n.href} style={i === 0 ? { marginTop: 0 } : i === evidenceLinks.length - 1 ? { marginBottom: 0 } : undefined}>
                <a href={n.href}>{n.label} →</a>
              </p>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
