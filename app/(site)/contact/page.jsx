import { getPublicContent, safeUrl } from "../../../lib/content";
import { SectionHeading } from "../../../components/Cards";
import { Crumbs } from "../../../components/PageBits";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Contact",
  description:
    "Contact AbdElKader Seif El Islem Rahmani for research collaboration, engineering and consulting enquiries, governance work, training and mentoring.",
  alternates: { canonical: "/contact" },
};

function waHref(number, service) {
  const digits = String(number || "").replace(/\D/g, "");
  const text = encodeURIComponent(`Hi Seif El Islem, I'm interested in your service: ${service}. I'd like to discuss a potential project.`);
  return `https://wa.me/${digits}?text=${text}`;
}

export default async function ContactPage() {
  const c = await getPublicContent();
  const ct = c.contact || {};

  return (
    <div className="w">
      <div className="page-head">
        <Crumbs items={[{ name: "Home", path: "/" }, { name: "Contact" }]} />
        <p className="annotation" style={{ marginBottom: 12 }}>Contact / 07</p>
        <h1>Contact</h1>
        <p className="lede">
          Research collaboration and academic matters, engineering engagements, and conversations about
          intelligent systems — pick the channel that matches the enquiry.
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
            <p style={{ color: "var(--muted)" }}>Engineering, consulting, training and mentoring enquiries.</p>
            <p><a href={`mailto:${ct.professionalEmail}`}>{ct.professionalEmail}</a></p>
            <p className="meta">Lead AI Engineer engagements</p>
          </div>
        </div>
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
              <p style={{ color: "var(--muted)", margin: 0 }}>{l[2]}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
