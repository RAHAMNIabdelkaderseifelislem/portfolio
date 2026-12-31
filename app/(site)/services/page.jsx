import { getPublicContent } from "../../../lib/content";
import { SectionHeading } from "../../../components/Cards";
import { Crumbs } from "../../../components/PageBits";
import { Testimonials } from "../../../components/Testimonials";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Services",
  description:
    "AI advisory, 1:1 coaching and mentoring, and university lecturing/workshops with AbdElKader Seif El Islem Rahmani — agent & RAG architecture reviews, ISO/IEC 42001 readiness, PhD/paper methodology coaching, in Arabic, English and French.",
  alternates: { canonical: "/services" },
};

const TRACKS = [
  {
    topic: "advisory",
    title: "AI & Agent Architecture Advisory",
    audience: "For founders, CTOs and engineering organisations",
    items: [
      "Architecture reviews for LLM and agentic systems — boundaries, failure modes, cost drivers",
      "RAG and agent audits: evaluation quality, retrieval design, observability gaps",
      "Production-readiness reviews: deployment, regression testing, monitoring",
      "ISO/IEC 42001 readiness assessments: scope, risk treatment, Statement of Applicability",
    ],
    cta: "Discuss an advisory engagement",
  },
  {
    topic: "coaching",
    title: "1:1 Coaching & Mentoring",
    audience: "For engineers moving into production AI, and researchers sharpening method",
    items: [
      "Transitioning to production LLM/agent engineering — skills, system design, portfolios",
      "PhD and paper methodology reviews: questions, protocols, evaluation design",
      "Research supervision guidance and mentoring for early-career researchers",
      "Honest evaluation practice: justifiable metrics before dashboards",
    ],
    cta: "Apply for coaching",
  },
  {
    topic: "lecturing",
    title: "University Lecturing & Corporate Workshops",
    audience: "Universities, training organisations and engineering teams",
    items: [
      "Module teaching (Course, TD, TP) at undergraduate and postgraduate level",
      "Guest lectures and keynotes on self-improving agents and production AI",
      "Half-day and full-day hands-on workshops: RAG/agent architecture, evaluation & governance",
      "Languages: Arabic · English · French",
    ],
    cta: "Request a lecture or workshop",
  },
];

const STEPS = [
  ["Send an enquiry", "Use the form (track pre-selected), WhatsApp, or email — a few lines on objective and timeline is enough."],
  ["Short discovery call", "We clarify scope, constraints and what success looks like. No obligation either way."],
  ["Scoped proposal", "Deliverables, format and timeline in writing, with justified metrics for how outcomes will be judged."],
  ["Delivery, documented", "Work delivered with records you can keep: reviews, reports, teaching materials, next steps."],
];

export default async function ServicesPage() {
  const c = await getPublicContent().catch(() => null);
  const ct = c?.contact || {};
  // Optional booking slot: set NEXT_PUBLIC_BOOKING_URL in Netlify to show it.
  const bookingUrl = process.env.NEXT_PUBLIC_BOOKING_URL || "";

  return (
    <div className="w">
      <div className="page-head">
        <Crumbs items={[{ name: "Home", path: "/" }, { name: "Services" }]} />
        <p className="annotation" style={{ marginBottom: 12 }}>Services</p>
        <h1>Work with me</h1>
        <p className="lede">
          Beyond research papers and production systems, I advise teams building AI, coach engineers and
          researchers, and teach at university level. Three tracks, one standard: decisions that can be
          justified — in the architecture, the metrics, and the classroom alike.
        </p>
        <div className="hero-actions">
          <a className="btn primary" href="/contact">Start an enquiry</a>
          {bookingUrl ? (
            <a className="btn quiet" href={bookingUrl} target="_blank" rel="noopener noreferrer">Book a call ↗</a>
          ) : null}
          <a className="btn quiet" href="/lecturing">Lecturing record</a>
        </div>
      </div>

      <section className="block">
        <SectionHeading index="TRACKS" title="Three tracks" />
        <div className="card-grid card-grid-auto">
          {TRACKS.map((t) => (
            <article className="card service-card" key={t.topic}>
              <span className="meta">{t.audience}</span>
              <h3>{t.title}</h3>
              <ul style={{ color: "var(--muted)", paddingLeft: 18, margin: "8px 0 18px" }}>
                {t.items.map((item) => <li key={item}>{item}</li>)}
              </ul>
              <p style={{ marginTop: "auto", marginBottom: 0 }}>
                <a className="btn small" href={`/contact?topic=${t.topic}#inquiry`}>{t.cta} →</a>
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="block">
        <SectionHeading index="PROCESS" title="How engagements start" />
        <div className="steps">
          {STEPS.map(([t, body], i) => (
            <div className="step" key={t}>
              <span className="n">{String(i + 1).padStart(2, "0")}</span>
              <b>{t}</b>
              <span>{body}</span>
            </div>
          ))}
        </div>
        <p className="meta" style={{ marginTop: 16 }}>
          Direct channels: <a href={`mailto:${ct.academicEmail}`}>{ct.academicEmail}</a> (academic) ·{" "}
          <a href={`mailto:${ct.professionalEmail}`}>{ct.professionalEmail}</a> (professional)
          {ct.whatsapp ? <> · WhatsApp via the <a href="/contact">contact page</a></> : null}.
        </p>
      </section>

      <Testimonials index="PROOF" title="Kind words, on the record" />

      <section className="block" style={{ borderBottom: 0 }}>
        <SectionHeading index="EVIDENCE" title="Why these tracks" />
        <div className="cols">
          <p style={{ color: "var(--muted)" }}>
            The advisory and coaching work draws on the same record documented across this site: a PhD
            programme on self-improving agents, production AI engineering, university lecturing at Naama
            and Saida, and ISO/IEC 42001 Lead Implementer certification. Claims stay attached to their
            records — publications, case studies and credentials are linked throughout.
          </p>
          <div>
            <p style={{ marginTop: 0 }}><a href="/research">Research programme →</a></p>
            <p><a href="/engineering">Engineering case studies →</a></p>
            <p><a href="/credentials">Credentials (incl. ISO/IEC 42001) →</a></p>
            <p style={{ marginBottom: 0 }}><a href="/course-studio">Course Studio (teaching portfolio) →</a></p>
          </div>
        </div>
      </section>
    </div>
  );
}
