import { breadcrumbJsonLd, jsonLdScript } from "../lib/seo";

export function Crumbs({ items, ariaLabel = "Breadcrumb" }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript({ "@context": "https://schema.org", ...breadcrumbJsonLd(items, true) }) }} />
      <nav className="crumbs" aria-label={ariaLabel}>
        {items.map((item, i) => (
          <span key={item.name}>
            {i > 0 && <span aria-hidden="true"> / </span>}
            {item.path && i < items.length - 1 ? <a href={item.path}>{item.name}</a> : <span aria-current={item.path ? undefined : "page"}>{item.name}</span>}
          </span>
        ))}
      </nav>
    </>
  );
}

export function photoSrc(content) {
  return content?.assets?.photo ? `/api/asset/photo?v=${content.assets.photo.updated}` : "/photo.jpg";
}

export function cvHref(content) {
  return content?.assets?.cv ? `/api/asset/cv?v=${content.assets.cv.updated}` : `/${content?.cv?.file || "cv.pdf"}`;
}

/** Group courses by academic year, then semester (newest year first).
 *  Year labels are normalised ("2026-2027" / "2026 - 2027" → "2026–2027") so a
 *  hyphen/en-dash mix in stored data can never split one academic year in two. */
export function groupCourses(courses) {
  const years = [];
  for (const c of courses || []) {
    const yearLabel = String(c.year || "").replace(/\s*-\s*/g, "–").trim() || c.year;
    let y = years.find((x) => x.year === yearLabel);
    if (!y) years.push((y = { year: yearLabel, sems: [] }));
    let s = y.sems.find((x) => x.name === c.semester);
    if (!s) y.sems.push((s = { name: c.semester, items: [] }));
    s.items.push(c);
  }
  return years.sort((a, b) => String(b.year).localeCompare(String(a.year)));
}

export const COURSE_STATUS = { completed: ["Completed", ""], assigned: ["Assigned", "amber"], pending: ["Charge pending", "plain"] };

export function CourseList({ courses, studioCourses = [], studioCourseLinks = [], courseStatusLabels, materialsLabel = "Coursework materials" }) {
  const years = groupCourses(courses);
  // A linked studio course (published or still a hidden draft) decides the
  // button: it leads to the studio course page, which itself shows a
  // "not published yet" state for drafts. The raw Drive link stored in
  // materialsUrl is never rendered publicly.
  const studioByLecturing = new Map(
    (studioCourseLinks || [])
      .filter((s) => s?.lecturingSlug && s?.slug)
      .map((s) => [s.lecturingSlug, s.slug]),
  );
  for (const s of studioCourses || []) {
    if (s?.lecturingSlug && s?.slug && !studioByLecturing.has(s.lecturingSlug)) {
      studioByLecturing.set(s.lecturingSlug, s.slug);
    }
  }
  return (
    <div>
      {years.map((y) => (
        <div key={y.year}>
          <p className="yr">{y.year}</p>
          {y.sems.map((s) => (
            <div key={s.name}>
              <p className="sem">{s.name}</p>
              {s.items.map((x, i) => {
                const [defaultLabel, cls] = COURSE_STATUS[x.status] || COURSE_STATUS.completed;
                const label = (courseStatusLabels && courseStatusLabels[x.status]) || defaultLabel;
                return (
                  <article className="course" key={x.id || i}>
                    <div>
                      <h3>{x.title}</h3>
                      <div className="meta">
                        {x.level} · {x.institution}{x.department ? `, ${x.department}` : ""}
                      </div>
                      <div className="meta">
                        {x.scope}{x.parts?.length ? ` (${x.parts.join(" + ")})` : ""}{x.note ? ` · ${x.note}` : ""}
                      </div>
                      {(x.topics || []).length > 1 * 0 && (x.topics || []).map((t) => <span className="tag" key={t}>{t}</span>)}
                      {studioByLecturing.has(x.slug) ? (
                        <a className="course-link" href={`/course-studio/${studioByLecturing.get(x.slug)}`}>
                          {materialsLabel}
                        </a>
                      ) : null}
                    </div>
                    <span className={`badge ${cls}`}>{label}</span>
                  </article>
                );
              })}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
