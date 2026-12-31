import { getPublicContent, safeUrl } from "../../../lib/content";
import { SectionHeading } from "../../../components/Cards";
import { Crumbs } from "../../../components/PageBits";
import { ensurePeriod, fillTemplate } from "../../../lib/format";
import BookingForm from "../../../components/BookingForm";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const c = await getPublicContent().catch(() => null);
  const copy = c?.site?.copy?.contact || {};
  return {
    title: copy.seoTitle || "Contact",
    description: copy.seoDescription || undefined,
    alternates: { canonical: "/contact" },
  };
}

export default async function ContactPage({ searchParams }) {
  const { topic, sent } = await searchParams;
  const c = await getPublicContent();
  const ct = c.contact || {};
  const copy = c.site?.copy?.contact || {};
  const common = c.site?.copy?.common || {};
  // Inquiry types are admin-managed (Admin → Contact). The `topic` query
  // parameter (used by the /services track buttons) pre-selects by key,
  // e.g. /contact?topic=advisory.
  const inquiryTypes = (c.inquiryTypes || []).filter((t) => t?.visibility !== "hidden" && t?.key && t?.label);
  const initialServiceKey = inquiryTypes.some((t) => t.key === topic) ? topic : "";
  const bookingUrl = ct.bookingUrl && safeUrl(ct.bookingUrl) !== "#" ? ct.bookingUrl : "";
  const messageTemplate = copy.whatsAppMessageTemplate || "Hi {name}, I'm interested in your service: {service}. I'd like to discuss a potential project.";
  const waHref = (number, service) => {
    const digits = String(number || "").replace(/\D/g, "");
    const text = encodeURIComponent(fillTemplate(messageTemplate, { name: c.profile?.name || "", service }));
    return `https://wa.me/${digits}?text=${text}`;
  };

  return (
    <div className="w">
      <div className="page-head">
        <Crumbs ariaLabel={common.breadcrumbLabel} items={[{ name: common.homeLabel || "Home", path: "/" }, { name: copy.title || "Contact" }]} />
        <p className="annotation" style={{ marginBottom: 12 }}>{copy.eyebrow || "Contact / 07"}</p>
        <h1>{copy.title || "Contact"}</h1>
        <p className="lede">{copy.lede || ""}</p>
      </div>

      <section className="block">
        <div className="cols">
          <div>
            <h3 style={{ fontSize: "1.35rem", marginBottom: 8 }}>{copy.academicHeading || "Academic"}</h3>
            <p style={{ color: "var(--muted)" }}>{copy.academicBody || ""}</p>
            <p><a href={`mailto:${ct.academicEmail}`}>{ct.academicEmail}</a></p>
            <p className="meta">{copy.academicMeta || ""}</p>
          </div>
          <div>
            <h3 style={{ fontSize: "1.35rem", marginBottom: 8 }}>{copy.professionalHeading || "Professional"}</h3>
            <p style={{ color: "var(--muted)" }}>{copy.professionalBody || ""}</p>
            <p><a href={`mailto:${ct.professionalEmail}`}>{ct.professionalEmail}</a></p>
            <p className="meta">{copy.professionalMeta || ""}</p>
          </div>
        </div>
      </section>

      <section className="block" id="inquiry">
        <SectionHeading index={copy.inquiryIndex || "INQUIRY"} title={copy.inquiryTitle || "Send an enquiry"} />
        <p style={{ color: "var(--muted)", maxWidth: "62ch" }}>{copy.formIntro || ""}</p>
        {sent && (
          <p className="form-note" role="status">
            {copy.successMessage || "Thank you — your enquiry was sent. I usually reply within a few days."}
          </p>
        )}
        <BookingForm
          copy={copy}
          inquiryTypes={inquiryTypes}
          initialServiceKey={initialServiceKey}
          bookingUrl={bookingUrl}
          bookingLabel={ct.bookingLabel || "Book a call"}
        />
      </section>

      <section className="block">
        <SectionHeading index={copy.whatsappIndex || "SERVICES"} title={copy.whatsappTitle || "Start a WhatsApp conversation"} />
        <p style={{ color: "var(--muted)", maxWidth: "62ch" }}>{copy.whatsappIntro || ""}</p>
        <div className="wa">
          {(ct.services || []).map((s) => (
            <a key={s[0]} className="btn" target="_blank" rel="noopener noreferrer" href={waHref(ct.whatsapp, s[1])}>
              {s[0]} ↗
            </a>
          ))}
        </div>
      </section>

      <section className="block" style={{ borderBottom: 0 }}>
        <SectionHeading index={copy.profilesIndex || "PROFILES"} title={copy.profilesTitle || "Profiles & records"} />
        <div className="rows">
          {(ct.links || []).map((l) => (
            <div className="row-item" key={l[0]}>
              <h3 style={{ margin: 0 }}><a href={safeUrl(l[1])} target="_blank" rel="noopener noreferrer">{l[0]} ↗</a></h3>
              <p style={{ color: "var(--muted)", margin: 0 }}>{ensurePeriod(l[2])}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
