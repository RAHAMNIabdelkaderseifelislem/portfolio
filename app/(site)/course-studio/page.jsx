import { getPublicContent } from "../../../lib/content";
import { SectionHeading } from "../../../components/Cards";
import { Crumbs } from "../../../components/PageBits";
import { fillTemplate } from "../../../lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const c = await getPublicContent().catch(() => null);
  const copy = c?.site?.copy?.courseStudio || {};
  return {
    title: copy.seoTitle || "Course Studio",
    description: copy.seoDescription || undefined,
    alternates: { canonical: "/course-studio" },
  };
}

export default async function CourseStudioPage() {
  const c = await getPublicContent();
  const copy = c.site?.copy?.courseStudio || {};
  const common = c.site?.copy?.common || {};
  const courses = c.studioCourses || [];
  return (
    <div className="w">
      <div className="page-head">
        <Crumbs ariaLabel={common.breadcrumbLabel} items={[{ name: common.homeLabel || "Home", path: "/" }, { name: copy.title || "Course Studio" }]} />
        <p className="annotation" style={{ marginBottom: 12 }}>{copy.eyebrow || "Course Studio"}</p>
        <h1>{copy.title || "Course Studio"}</h1>
        <p className="lede">{copy.lede || ""}</p>
      </div>

      <section className="block">
        <SectionHeading index={copy.coursesIndex || "COURSES"} title={copy.coursesTitle || "Studio courses"} />
        {courses.length ? (
          <div className="card-grid">
            {courses.map((course) => (
              <article className="card studio-card" key={course.slug}>
                <h2 style={{ fontSize: "1.25rem", marginBottom: 6 }}>
                  <a href={`/course-studio/${course.slug}`}>{course.title}</a>
                </h2>
                {course.subtitle ? <p>{course.subtitle}</p> : null}
                <p className="meta">
                  {[course.academicYear, course.semester, course.level, course.institution,
                    fillTemplate(copy.presentationCountTemplate || "", { count: course.presentationCount, plural: course.presentationCount === 1 ? "" : "s" })]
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
                  <a className="btn" href={`/course-studio/${course.slug}`}>{copy.openCourseLabel || "Open course"}</a>
                </p>
              </article>
            ))}
          </div>
        ) : (
          <p style={{ color: "var(--muted)" }}>{copy.emptyText || "Studio courses are being prepared."}</p>
        )}
      </section>
    </div>
  );
}
