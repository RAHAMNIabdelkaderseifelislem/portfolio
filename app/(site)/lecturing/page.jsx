import { getPublicContent } from "../../../lib/content";
import { SectionHeading } from "../../../components/Cards";
import { Crumbs, CourseList } from "../../../components/PageBits";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const c = await getPublicContent().catch(() => null);
  const copy = c?.site?.copy?.lecturing || {};
  return {
    title: copy.seoTitle || "Lecturing",
    description: copy.seoDescription || undefined,
    alternates: { canonical: "/lecturing" },
  };
}

export default async function LecturingPage() {
  const c = await getPublicContent();
  const p = c.profile || {};
  const copy = c.site?.copy?.lecturing || {};
  const common = c.site?.copy?.common || {};
  const labels = c.site?.labels || {};
  const lecturingParagraph = (p.aboutParagraphs || []).find((t) => /lectur/i.test(t)) || "";
  const speakingBio = lecturingParagraph || copy.speakingBioFallback || "";
  const topics = (c.speakingTopics || []).filter((t) => t?.visibility !== "hidden" && t?.title);

  return (
    <div className="w">
      <div className="page-head">
        <Crumbs ariaLabel={common.breadcrumbLabel} items={[{ name: common.homeLabel || "Home", path: "/" }, { name: copy.title || "Lecturing" }]} />
        <p className="annotation" style={{ marginBottom: 12 }}>{copy.eyebrow || "Lecturing / 06"}</p>
        <h1>{copy.title || "Lecturing & mentoring"}</h1>
        <p className="lede">{copy.lede || ""}</p>
      </div>

      <section className="block">
        <SectionHeading index={copy.recordIndex || "RECORD"} title={copy.recordTitle || "Lecturing record"} />
        <CourseList
          courses={c.courses}
          studioCourses={c.studioCourses}
          studioCourseLinks={c.studioCourseLinks}
          courseStatusLabels={labels.courseStatuses}
          materialsLabel={copy.courseworkMaterialsLabel || "Coursework materials"}
        />
      </section>

      <section className="block">
        <SectionHeading index={copy.studioIndex || "STUDIO"} title={copy.studioTitle || "Course Studio"} />
        <div className="takeaway" style={{ marginTop: 0 }}>
          <p className="annotation" style={{ margin: "0 0 10px" }}>{copy.studioEyebrow || "Teaching portfolio"}</p>
          <h3 style={{ margin: "0 0 8px" }}>{copy.studioHeading || "Course materials, previewed properly"}</h3>
          <p style={{ marginTop: 0, color: "var(--muted)" }}>{copy.studioBody || ""}</p>
          <p style={{ marginBottom: 0 }}>
            <a className="btn small" href="/course-studio">{copy.studioCtaLabel || "Open the Course Studio"} →</a>
          </p>
        </div>
      </section>

      <section className="block">
        <SectionHeading index={copy.speakingIndex || "SPEAKING KIT"} title={copy.speakingTitle || "Speaking & workshop kit"} />
        <div className="cols">
          <div>
            <p style={{ color: "var(--muted)" }}>{speakingBio}</p>
            {copy.languagesLine && <p className="meta">{copy.languagesLine}</p>}
            {copy.formatsLine && <p className="meta">{copy.formatsLine}</p>}
            {copy.audiencesLine && <p className="meta">{copy.audiencesLine}</p>}
          </div>
          <div>
            <h3 style={{ fontSize: "1.25rem", marginBottom: 10 }}>{copy.topicsHeading || "Ready-to-book topics"}</h3>
            <ul style={{ color: "var(--muted)", paddingLeft: 18, margin: "0 0 14px" }}>
              {topics.map((t) => (
                <li key={t.id || t.title}>{t.title}{t.body ? <> — {t.body}</> : null}</li>
              ))}
            </ul>
            <p style={{ margin: 0 }}><a href="/contact?topic=lecturing">{copy.requestLabel || "Request a lecture or workshop"} →</a></p>
          </div>
        </div>
      </section>

      <section className="block">
        <SectionHeading index={copy.mentoringIndex || "MENTORING"} title={copy.mentoringTitle || "Beyond the timetable"} />
        <div className="cols">
          <div>
            <p>{copy.mentoringBody || ""}</p>
            {lecturingParagraph && <p style={{ color: "var(--muted)" }}>{lecturingParagraph}</p>}
          </div>
          <div>
            <h3 style={{ fontSize: "1.25rem", marginBottom: 10 }}>{copy.complementaryHeading || "Complementary professional activities"}</h3>
            <p style={{ color: "var(--muted)" }}>
              {copy.complementaryBodyPrefix || ""}{" "}
              <a href="/contact">{copy.complementaryLinkLabel || "contact page"}</a>{copy.complementaryBodySuffix || ""}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
