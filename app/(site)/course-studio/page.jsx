import { getPublicContent } from "../../../lib/content";
import { SectionHeading } from "../../../components/Cards";
import { Crumbs } from "../../../components/PageBits";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Course Studio",
  description:
    "Teaching presentations and course materials by AbdElKader Seif El Islem Rahmani — PDFs, slides and PowerPoint decks from University of Naama lecturing, presented as a personal teaching portfolio.",
  alternates: { canonical: "/course-studio" },
};

export default async function CourseStudioPage() {
  const c = await getPublicContent();
  const courses = c.studioCourses || [];
  return (
    <div className="w">
      <div className="page-head">
        <Crumbs items={[{ name: "Home", path: "/" }, { name: "Course Studio" }]} />
        <p className="annotation" style={{ marginBottom: 12 }}>Course Studio</p>
        <h1>Course Studio</h1>
        <p className="lede">
          A personal teaching portfolio: the presentations and materials behind the lecturing record,
          presented course by course. PDFs, Google Slides and PowerPoint decks — preview online where
          enabled, download where offered.
        </p>
      </div>

      <section className="block">
        <SectionHeading index="COURSES" title="Studio courses" />
        {courses.length ? (
          <div className="card-grid">
            {courses.map((course) => (
              <article className="card studio-card" key={course.slug}>
                <h2 style={{ fontSize: "1.25rem", marginBottom: 6 }}>
                  <a href={`/course-studio/${course.slug}`}>{course.title}</a>
                </h2>
                {course.subtitle ? <p>{course.subtitle}</p> : null}
                <p className="meta">
                  {[course.academicYear, course.semester, course.level, course.institution, `${course.presentationCount} presentation${course.presentationCount === 1 ? "" : "s"}`]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {course.topics?.length ? (
                  <p className="chip-row" style={{ marginTop: 10 }}>
                    {course.topics.map((t) => (
                      <span className="tag" key={t}>{t}</span>
                    ))}
                  </p>
                ) : null}
                <p style={{ marginTop: 12 }}>
                  <a className="btn" href={`/course-studio/${course.slug}`}>Open course</a>
                </p>
              </article>
            ))}
          </div>
        ) : (
          <p style={{ color: "var(--muted)" }}>Studio courses are being prepared. The lecturing record remains on the Lecturing page meanwhile.</p>
        )}
      </section>
    </div>
  );
}
