import { getPublicContent, safeUrl } from "../../../lib/content";
import { SectionHeading, Tags } from "../../../components/Cards";
import { Crumbs, cvHref } from "../../../components/PageBits";
import { ARTICLE_CATEGORY_LABELS } from "../../../lib/schema";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Credentials",
  description:
    "Certifications (including ISO/IEC 42001 Lead Implementer), education and skills — structured records with verification links where available.",
  alternates: { canonical: "/credentials" },
};

const CERT_CATEGORY = { governance: "Governance", engineering: "Engineering", research: "Research", lecturing: "Lecturing", other: "Other" };

export default async function CredentialsPage() {
  const c = await getPublicContent();
  const certs = c.certificates || [];
  const featured = certs.filter((x) => x.featured);
  const rest = certs.filter((x) => !x.featured);

  return (
    <div className="w">
      <div className="page-head">
        <Crumbs items={[{ name: "Home", path: "/" }, { name: "Credentials" }]} />
        <p className="annotation" style={{ marginBottom: 12 }}>Credentials / 04</p>
        <h1>Credentials</h1>
        <p className="lede">
          Structured records — issuer, dates and verification where the credential carries them. Nothing
          here is embellished: empty fields stay empty until the document supports them.
        </p>
        <div className="hero-actions">
          <a className="btn primary" href={cvHref(c)} download={c.cv?.file}>Download CV (PDF)</a>
          <a className="btn quiet" href="/contact">Request verification details</a>
        </div>
      </div>

      {featured.length > 0 && (
        <section className="block">
          <SectionHeading index="FEATURED" title="Featured credentials" />
          <div className="card-grid">
            {featured.map((cert) => <CertificateCard key={cert.slug} cert={cert} />)}
          </div>
        </section>
      )}

      {rest.length > 0 && (
        <section className="block">
          <SectionHeading index="ALL" title="All credentials" />
          <div className="rows">
            {rest.map((cert) => (
              <div className="row-item" key={cert.slug}>
                <div className="meta">{CERT_CATEGORY[cert.category] || cert.category}{cert.issuer ? <><br />{cert.issuer}</> : null}{cert.issueDate ? <><br />{cert.issueDate}</> : null}</div>
                <div>
                  <h3 style={{ margin: 0 }}>{cert.title}</h3>
                  {cert.description && <p style={{ color: "var(--muted)", marginTop: 6 }}>{cert.description}</p>}
                  <CertificateLinks cert={cert} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="block">
        <SectionHeading index="EDUCATION" title="Education" />
        <dl className="spec">
          {(c.cv?.education || []).map((t, i) => (
            <div className="spec-row" key={i}><dt>{i === 0 ? "Doctoral" : i === 1 ? "Masters" : "Bachelors"}</dt><dd>{t}</dd></div>
          ))}
        </dl>
        <p className="meta" style={{ marginTop: 12 }}>{c.cv?.headline}</p>
      </section>

      <section className="block" style={{ borderBottom: 0 }}>
        <SectionHeading index="SKILLS" title="Skills & capabilities" />
        <dl className="spec">
          {(c.capabilities || []).map((r, i) => (
            <div className="spec-row" key={i}><dt>{r[0]}</dt><dd>{r[1]}</dd></div>
          ))}
        </dl>
        <p className="meta" style={{ marginTop: 16 }}>
          Writing categories include {Object.values(ARTICLE_CATEGORY_LABELS).join(", ").toLowerCase()} — see the <a href="/blog">blog</a>.
        </p>
        <Tags tags={["ISO/IEC 42001", "FastAPI", "PostgreSQL", "Agentic AI", "RAG"]} />
      </section>
    </div>
  );
}

function CertificateLinks({ cert }) {
  const links = [
    ["Verify credential", cert.verificationUrl],
    ["Certificate (PDF)", cert.pdf],
  ].filter(([, u]) => safeUrl(u) !== "#");
  if (!links.length && !cert.credentialId) return null;
  return (
    <p className="meta" style={{ marginTop: 10 }}>
      {cert.credentialId && <>Credential ID: {cert.credentialId}{links.length ? " · " : ""}</>}
      {links.map(([label, url], i) => (
        <span key={label}>{i ? " · " : ""}<a href={safeUrl(url)} target="_blank" rel="noopener noreferrer">{label} ↗</a></span>
      ))}
    </p>
  );
}

function CertificateCard({ cert }) {
  const assetImage = cert.image && safeUrl(cert.image) !== "#" ? cert.image : null;
  return (
    <article className="card" style={{ textDecoration: "none" }}>
      <span className="meta">{cert.issuer || "Issuer as recorded"}{cert.issueDate ? ` · ${cert.issueDate}` : ""}</span>
      <h3>{cert.title}</h3>
      {cert.description ? <p>{cert.description}</p> : (
        <p>Recorded credential{cert.category === "governance" ? " in AI management systems (ISO/IEC 42001)" : ""}. Verification details are linked where the issuer provides them.</p>
      )}
      {assetImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={assetImage} alt={`Certificate: ${cert.title}`} loading="lazy" style={{ border: "1px solid var(--line)", marginTop: 10 }} />
      )}
      <div className="card-foot"><CertificateLinks cert={cert} /></div>
    </article>
  );
}
