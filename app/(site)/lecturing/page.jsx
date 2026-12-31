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

      <section className="block">
        <SectionHeading index="STUDIO" title="Course Studio" />
        <div className="takeaway" style={{ marginTop: 0 }}>
          <p className="annotation" style={{ margin: "0 0 10px" }}>Teaching portfolio</p>
          <h3 style={{ margin: "0 0 8px" }}>Course materials, previewed properly</h3>
          <p style={{ marginTop: 0, color: "var(--muted)" }}>
            The presentations and materials behind these courses live in the Course Studio — decks previewed
            online in sequence, downloadable where offered. It is the teaching counterpart of the research
            and engineering case studies elsewhere on this site.
          </p>
          <p style={{ marginBottom: 0 }}>
            <a className="btn small" href="/course-studio">Open the Course Studio →</a>
          </p>
        </div>
      </section>

      <section className="block">
        <SectionHeading index="SPEAKING KIT" title="Speaking &amp; workshop kit" />
        <div className="cols">
          <div>
            <p style={{ color: "var(--muted)" }}>
              {(p.aboutParagraphs || []).find((t) => /lectur/i.test(t)) || "University lecturer at the University of Naama – Salhi Ahmed and the University of Saida, teaching computer science subjects and connecting them to production AI engineering practice."}
            </p>
            <p className="meta">Languages taught: Arabic · English · French</p>
            <p className="meta">Formats: Course · TD (tutorials) · TP (practical work) · Workshop (half/full day) · Keynote</p>
            <p className="meta">Audiences: CS undergraduates and postgraduates · engineering teams · research groups</p>
          </div>
          <div>
            <h3 style={{ fontSize: "1.25rem", marginBottom: 10 }}>Ready-to-book topics</h3>
            <ul style={{ color: "var(--muted)", paddingLeft: 18, margin: "0 0 14px" }}>
              <li>Building production LLM systems: from prototype to dependable service</li>
              <li>Multi-agent systems: when complexity pays — and when one agent is enough</li>
              <li>Evaluating AI honestly: justifiable metrics and ISO/IEC 42001 governance</li>
              <li>Memory, adaptation and self-improving agents: what the research actually shows</li>
              <li>Hands-on workshop: designing RAG and agent architectures in practice</li>
            </ul>
            <p style={{ margin: 0 }}><a href="/contact?topic=lecturing">Request a lecture or workshop →</a></p>
          </div>
        </div>
      </section>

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
