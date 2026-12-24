import { notFound } from "next/navigation";
import { getContent } from "../../../../lib/content";
import { publicStudioCourse } from "../../../../lib/studio";
import { SectionHeading } from "../../../../components/Cards";
import { Crumbs } from "../../../../components/PageBits";
import StudioViewer from "../../../../components/StudioViewer";

export const dynamic = "force-dynamic";

// The Lecturing page links here whenever a linked studio course exists —
// published or still a hidden draft. Published courses render as before;
// unpublished ones get a placeholder with no file data (this page is where
// "published or not" is decided); unknown slugs still 404. Only the
// sanitized public shape (or, for drafts, nothing beyond existence) is
// ever rendered.
async function findCourse(slug) {
  const c = await getContent();
  const raw = (Array.isArray(c.studioCourses) ? c.studioCourses : []).find((x) => x?.slug === slug) || null;
  if (!raw) return { status: "missing", course: null };
  const published = publicStudioCourse(raw);
  if (published) return { status: "published", course: published };
  return { status: "unpublished", course: raw };
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { status, course } = await findCourse(slug);
  if (status === "missing") return { title: "Course not found" };
  if (status === "unpublished") {
    return { title: "Course materials", robots: { index: false, follow: false } };
  }
  return {
    title: course.title,
    description: course.description || course.subtitle || `Teaching presentations for ${course.title}.`,
    alternates: { canonical: `/course-studio/${course.slug}` },
  };
}

export default async function CourseStudioDetailPage({ params }) {
  const { slug } = await params;
  const { status, course } = await findCourse(slug);
  if (status === "missing") notFound();

  if (status === "unpublished") {
    return (
      <div className="w">
        <div className="page-head">
          <Crumbs
            items={[
              { name: "Home", path: "/" },
              { name: "Lecturing", path: "/lecturing" },
              { name: "Course materials" },
            ]}
          />
          <p className="annotation" style={{ marginBottom: 12 }}>Course Studio</p>
          <h1>Course materials</h1>
          <p className="lede">This course&rsquo;s materials have not been published yet.</p>
        </div>

        <section className="block">
          <SectionHeading index="STATUS" title="Not published yet" />
          <p>
            The presentations for this course are being prepared and will appear here
            once they are published. Meanwhile, the course record is on the{" "}
            <a href="/lecturing">Lecturing page</a>.
          </p>
          <p style={{ marginTop: 12 }}>
            <a className="btn" href="/lecturing">Back to Lecturing</a>
          </p>
        </section>
      </div>
    );
  }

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
