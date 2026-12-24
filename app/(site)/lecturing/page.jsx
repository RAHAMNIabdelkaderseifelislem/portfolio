import { getPublicContent } from "../../../lib/content";
import { SectionHeading } from "../../../components/Cards";
import { Crumbs, CourseList } from "../../../components/PageBits";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Lecturing",
  description:
    "University lecturing at the University of Naama – Salhi Ahmed and the University of Saida: courses, TD/TP load, levels and academic years, plus technical mentoring.",
  alternates: { canonical: "/lecturing" },
};

export default async function LecturingPage() {
  const c = await getPublicContent();
  const p = c.profile || {};
  return (
    <div className="w">
      <div className="page-head">
        <Crumbs items={[{ name: "Home", path: "/" }, { name: "Lecturing" }]} />
        <p className="annotation" style={{ marginBottom: 12 }}>Lecturing / 06</p>
        <h1>Lecturing &amp; mentoring</h1>
        <p className="lede">
          Lectures (Course), tutorials (TD) and practical work (TP) at the University of Naama – Salhi Ahmed
          and the University of Saida. Lecturing is the third leg of the practice: it is where research has to
          survive being explained clearly.
        </p>
      </div>

      <section className="block">
        <SectionHeading index="RECORD" title="Lecturing record" />
        <CourseList courses={c.courses} studioCourses={c.studioCourses} studioCourseLinks={c.studioCourseLinks} />
      </section>

      {c.studioCourses?.length ? (
        <section className="block">
          <SectionHeading index="STUDIO" title="Course Studio" />
          <p>
            The presentations and materials behind these courses live in the{" "}
            <a href="/course-studio">Course Studio</a> — preview online where enabled, download where offered.
          </p>
        </section>
      ) : null}

      <section className="block">
        <SectionHeading index="MENTORING" title="Beyond the timetable" />
        <div className="cols">
          <div>
            <p>
              Alongside scheduled modules: technical mentoring and coaching, student-project guidance, and
              training activity connected to AI engineering practice. The through-line is the same as in
              research and production — concepts that survive being explained, questioned and applied.
            </p>
            <p style={{ color: "var(--muted)" }}>
              {(p.aboutParagraphs || []).find((t) => /lectur/i.test(t)) || ""}
            </p>
          </div>
          <div>
            <h3 style={{ fontSize: "1.25rem", marginBottom: 10 }}>Complementary professional activities</h3>
            <p style={{ color: "var(--muted)" }}>
              AI engineering consultancy, systems advisory, AI training and coaching, and ISO/IEC 42001-related
              governance work are offered as complementary engagements alongside the academic and platform roles —
              enquiries via the <a href="/contact">contact page</a>.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
