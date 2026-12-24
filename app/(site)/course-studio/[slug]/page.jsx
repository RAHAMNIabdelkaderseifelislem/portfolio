import { notFound } from "next/navigation";
import { getPublicContent } from "../../../../lib/content";
import { SectionHeading } from "../../../../components/Cards";
import { Crumbs } from "../../../../components/PageBits";
import StudioViewer from "../../../../components/StudioViewer";

export const dynamic = "force-dynamic";

async function findCourse(slug) {
  const c = await getPublicContent();
  return (c.studioCourses || []).find((course) => course.slug === slug) || null;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const course = await findCourse(slug);
  if (!course) return { title: "Course not found" };
  return {
    title: course.title,
    description: course.description || course.subtitle || `Teaching presentations for ${course.title}.`,
    alternates: { canonical: `/course-studio/${course.slug}` },
  };
}

export default async function CourseStudioDetailPage({ params }) {
  const { slug } = await params;
  const course = await findCourse(slug);
  if (!course) notFound();

  return (
    <div className="w">
      <div className="page-head">
        <Crumbs
          items={[
            { name: "Home", path: "/" },
            { name: "Course Studio", path: "/course-studio" },
            { name: course.title },
          ]}
        />
        <p className="annotation" style={{ marginBottom: 12 }}>Course Studio</p>
        <h1>{course.title}</h1>
        {course.subtitle ? <p className="lede">{course.subtitle}</p> : null}
        <p className="meta">
          {[course.academicYear, course.semester, course.level, course.institution].filter(Boolean).join(" · ")}
        </p>
        {course.topics?.length ? (
          <p className="chip-row" style={{ marginTop: 10 }}>
            {course.topics.map((t) => (
              <span className="tag" key={t}>{t}</span>
            ))}
          </p>
        ) : null}
      </div>

      {course.description ? (
        <section className="block">
          <SectionHeading index="ABOUT" title="About this course" />
          {course.description.split(/\n{2,}/).map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </section>
      ) : null}

      <section className="block">
        <SectionHeading index="PRESENTATIONS" title="Presentations & materials" />
        <StudioViewer presentations={course.presentations} />
      </section>
    </div>
  );
}
