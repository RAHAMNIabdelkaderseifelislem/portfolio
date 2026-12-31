import { getPublicContent, safeUrl } from "../../../lib/content";
import { SectionHeading } from "../../../components/Cards";
import { Crumbs } from "../../../components/PageBits";
import { ensurePeriod } from "../../../lib/format";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Contact",
  description:
    "Contact AbdElKader Seif El Islem Rahmani for AI advisory, coaching and mentoring, university lecturing and workshops, research collaboration, and engineering enquiries.",
  alternates: { canonical: "/contact" },
};

// Inquiry types for the form below. The `topic` query parameter (used by the
// /services track buttons) pre-selects the matching type, e.g.
// /contact?topic=advisory.
const INQUIRY_TYPES = [
  ["advisory", "AI Advisory"],
  ["coaching", "Coaching / Mentoring"],
  ["lecturing", "Lecturing / Workshop"],
  ["engineering", "Engineering Project"],
  ["research", "Research Collaboration"],
];

function waHref(number, service) {
  const digits = String(number || "").replace(/\D/g, "");
  const text = encodeURIComponent(`Hi Seif El Islem, I'm interested in your service: ${service}. I'd like to discuss a potential project.`);
  return `https://wa.me/${digits}?text=${text}`;
}

export default async function ContactPage({ searchParams }) {
  const { topic, sent } = await searchParams;
  const c = await getPublicContent();
  const ct = c.contact || {};
  const selectedTopic = INQUIRY_TYPES.find(([key]) => key === topic)?.[1] || "";
  // Optional booking slot: set NEXT_PUBLIC_BOOKING_URL (Cal.com/Calendly) in the
  // Netlify environment to surface a "Book a call" button here. Unset = hidden.
  const bookingUrl = process.env.NEXT_PUBLIC_BOOKING_URL || "";

  return (
    <div className="w">
      <div className="page-head">
        <Crumbs items={[{ name: "Home", path: "/" }, { name: "Contact" }]} />
        <p className="annotation" style={{ marginBottom: 12 }}>Contact / 07</p>
        <h1>Contact</h1>
        <p className="lede">
          AI advisory, coaching and mentoring, lecturing and workshops, research collaboration, and
          engineering engagements — pick the channel that matches the enquiry, or use the form.
        </p>
      </div>

      <section className="block">
        <div className="cols">
          <div>
            <h3 style={{ fontSize: "1.35rem", marginBottom: 8 }}>Academic</h3>
            <p style={{ color: "var(--muted)" }}>Research collaboration, supervision discussions, reviewing, talks.</p>
            <p><a href={`mailto:${ct.academicEmail}`}>{ct.academicEmail}</a></p>
            <p className="meta">University of Naama – Salhi Ahmed</p>
          </div>
          <div>
            <h3 style={{ fontSize: "1.35rem", marginBottom: 8 }}>Professional</h3>
            <p style={{ color: "var(--muted)" }}>Advisory, consulting, coaching, training and mentoring enquiries.</p>
            <p><a href={`mailto:${ct.professionalEmail}`}>{ct.professionalEmail}</a></p>
            <p className="meta">Lead AI Engineer engagements</p>
          </div>
        </div>
      </section>

      <section className="block" id="inquiry">
        <SectionHeading index="INQUIRY" title="Send an enquiry" />
        <p style={{ color: "var(--muted)", maxWidth: "62ch" }}>
          The form routes by inquiry type, so advisory, coaching, lecturing and project requests reach the
          right conversation immediately. Prefer a direct channel? Email or WhatsApp below work just as well.
        </p>
        {sent && (
          <p className="form-note" role="status">
            Thank you — your enquiry was sent. I usually reply within a few days.
          </p>
        )}
        <form
          className="inquiry-form"
          name="contact"
          method="POST"
          data-netlify="true"
          data-netlify-honeypot="bot-field"
          action="/contact?sent=1#inquiry"
        >
          <input type="hidden" name="form-name" value="contact" />
          <p hidden>
            <label>Don’t fill this out: <input name="bot-field" tabIndex={-1} autoComplete="off" /></label>
          </p>
          <div className="form-row">
            <label>
              Your name *
              <input name="name" required autoComplete="name" placeholder="Full name" />
            </label>
            <label>
              Email *
              <input type="email" name="email" required autoComplete="email" placeholder="you@example.com" />
            </label>
          </div>
          <div className="form-row">
            <label>
              Organisation / role
              <input name="organisation" autoComplete="organization" placeholder="Company, university, team…" />
            </label>
            <label>
              Inquiry type *
              <select name="inquiryType" required defaultValue={selectedTopic}>
                <option value="" disabled>Select the closest match</option>
                {INQUIRY_TYPES.map(([key, label]) => (
                  <option key={key} value={label}>{label}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Message *
            <textarea name="message" required rows={6} placeholder="What are you working on, what would success look like, and are there timelines?"></textarea>
          </label>
          <div className="hero-actions" style={{ marginTop: 0 }}>
            <button className="btn primary" type="submit">Send enquiry</button>
            {bookingUrl ? (
              <a className="btn quiet" href={bookingUrl} target="_blank" rel="noopener noreferrer">Book a call ↗</a>
            ) : null}
          </div>
          <p className="meta">
            Handled by Netlify Forms on this site — no third-party tracking. For anything sensitive, prefer the
            direct email or WhatsApp channels.
          </p>
        </form>
      </section>

      <section className="block">
        <SectionHeading index="SERVICES" title="Start a WhatsApp conversation" />
        <p style={{ color: "var(--muted)", maxWidth: "62ch" }}>
          For professional enquiries, these buttons open WhatsApp with the relevant service named. They are
          complementary activities alongside the academic and platform roles.
        </p>
        <div className="wa">
          {(ct.services || []).map((s) => (
            <a key={s[0]} className="btn" target="_blank" rel="noopener noreferrer" href={waHref(ct.whatsapp, s[1])}>
              {s[0]} ↗
            </a>
          ))}
        </div>
      </section>

      <section className="block" style={{ borderBottom: 0 }}>
        <SectionHeading index="PROFILES" title="Profiles & records" />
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
