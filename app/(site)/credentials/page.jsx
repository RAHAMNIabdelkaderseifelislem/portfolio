import { getPublicContent, safeUrl } from "../../../lib/content";
import { SectionHeading, Tags } from "../../../components/Cards";
import { Crumbs, cvHref } from "../../../components/PageBits";
import { fillTemplate, pickLabel } from "../../../lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const c = await getPublicContent().catch(() => null);
  const copy = c?.site?.copy?.credentials || {};
  return {
    title: copy.seoTitle || "Credentials",
    description: copy.seoDescription || undefined,
    alternates: { canonical: "/credentials" },
  };
}

const CERT_CATEGORY_FALLBACK = { governance: "Governance", engineering: "Engineering", research: "Research", lecturing: "Lecturing", other: "Other" };

export default async function CredentialsPage() {
  const c = await getPublicContent();
  const copy = c.site?.copy?.credentials || {};
  const common = c.site?.copy?.common || {};
  const labels = c.site?.labels || {};
  const certs = c.certificates || [];
  const featured = certs.filter((x) => x.featured);
  const rest = certs.filter((x) => !x.featured);
  const categoryLabel = (cat) => pickLabel(labels.certificateCategories, cat, CERT_CATEGORY_FALLBACK);
  const educationLabels = copy.educationLabels?.length ? copy.educationLabels : ["Doctoral", "Masters", "Bachelors"];

  return (
    <div className="w">
      <div className="page-head">
        <Crumbs ariaLabel={common.breadcrumbLabel} items={[{ name: common.homeLabel || "Home", path: "/" }, { name: copy.title || "Credentials" }]} />
        <p className="annotation" style={{ marginBottom: 12 }}>{copy.eyebrow || "Credentials / 04"}</p>
        <h1>{copy.title || "Credentials"}</h1>
        <p className="lede">{copy.lede || ""}</p>
        <div className="hero-actions">
          <a className="btn primary" href={cvHref(c)} download={c.cv?.file}>{copy.downloadCvLabel || "Download CV (PDF)"}</a>
          <a className="btn quiet" href="/contact">{copy.requestVerificationLabel || "Request verification details"}</a>
        </div>
      </div>

      {featured.length > 0 && (
        <section className="block">
          <SectionHeading index={copy.featuredIndex || "FEATURED"} title={copy.featuredTitle || "Featured credentials"} />
          <div className="card-grid card-grid-auto">
            {featured.map((cert) => <CertificateCard key={cert.slug} cert={cert} copy={copy} />)}
          </div>
        </section>
      )}

      {rest.length > 0 && (
        <section className="block">
          <SectionHeading index={copy.allIndex || "ALL"} title={copy.allTitle || "All credentials"} />
          <div className="rows">
            {rest.map((cert) => (
              <div className="row-item" key={cert.slug}>
                <div className="meta">{categoryLabel(cert.category)}{cert.issuer ? <><br />{cert.issuer}</> : null}{cert.issueDate ? <><br />{cert.issueDate}</> : null}</div>
                <div>
                  <h3 style={{ margin: 0 }}>{cert.title}</h3>
                  {cert.description && <p style={{ color: "var(--muted)", marginTop: 6 }}>{cert.description}</p>}
                  <CertificateLinks cert={cert} copy={copy} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="block">
        <SectionHeading index={copy.educationIndex || "EDUCATION"} title={copy.educationTitle || "Education"} />
        <dl className="spec">
          {(c.cv?.education || []).map((t, i) => (
            <div className="spec-row" key={i}><dt>{educationLabels[i] || ""}</dt><dd>{t}</dd></div>
          ))}
        </dl>
        <p className="meta" style={{ marginTop: 12 }}>{c.cv?.headline}</p>
      </section>

      <section className="block" style={{ borderBottom: 0 }}>
        <SectionHeading index={copy.skillsIndex || "SKILLS"} title={copy.skillsTitle || "Skills & capabilities"} />
        <dl className="spec">
          {(c.capabilities || []).map((r, i) => (
            <div className="spec-row" key={i}><dt>{r[0]}</dt><dd>{r[1]}</dd></div>
          ))}
        </dl>
        <Tags tags={copy.skillTags || []} />
      </section>
    </div>
  );
}

function CertificateLinks({ cert, copy }) {
  const links = [
    [copy.verifyLabel || "Verify credential", cert.verificationUrl],
    [copy.certificatePdfLabel || "Certificate (PDF)", cert.pdf],
  ].filter(([, u]) => safeUrl(u) !== "#");
  if (!links.length && !cert.credentialId) return null;
  return (
    <p className="meta" style={{ marginTop: 10 }}>
      {cert.credentialId && <>{copy.credentialIdLabel || "Credential ID:"} {cert.credentialId}{links.length ? " · " : ""}</>}
      {links.map(([label, url], i) => (
        <span key={label}>{i ? " · " : ""}<a href={safeUrl(url)} target="_blank" rel="noopener noreferrer">{label} ↗</a></span>
      ))}
    </p>
  );
}

function CertificateCard({ cert, copy }) {
  const assetImage = cert.image && safeUrl(cert.image) !== "#" ? cert.image : null;
  return (
    <article className="card" style={{ textDecoration: "none" }}>
      <span className="meta">{cert.issuer || copy.issuerFallback || "Issuer as recorded"}{cert.issueDate ? ` · ${cert.issueDate}` : ""}</span>
      <h3>{cert.title}</h3>
      {cert.description ? <p>{cert.description}</p> : (
        <p>{fillTemplate(copy.certificateFallbackTemplate || "", { governanceSuffix: cert.category === "governance" ? copy.governanceSuffix || "" : "" })}</p>
      )}
      {assetImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={assetImage} alt={`Certificate: ${cert.title}`} loading="lazy" style={{ border: "1px solid var(--line)", marginTop: 10 }} />
      )}
      <div className="card-foot"><CertificateLinks cert={cert} copy={copy} /></div>
    </article>
  );
}
