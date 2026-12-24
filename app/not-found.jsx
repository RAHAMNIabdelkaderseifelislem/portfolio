export const metadata = { title: "Not found", robots: { index: false, follow: false } };

export default function NotFound() {
  return (
    <div className="w" style={{ padding: "90px 24px" }}>
      <p className="annotation" style={{ marginBottom: 14 }}>Error 404</p>
      <h1 style={{ fontSize: "clamp(2rem,4vw,3rem)" }}>This page is not in the record</h1>
      <p className="mute" style={{ marginTop: 16, maxWidth: "55ch" }}>
        The address may be wrong, or the item may be a draft that is not published yet.
        Draft articles and hidden records are never exposed publicly.
      </p>
      <div className="hero-actions">
        <a className="btn primary" href="/">Home</a>
        <a className="btn" href="/blog">Blog</a>
        <a className="btn quiet" href="/contact">Contact</a>
      </div>
    </div>
  );
}
