import { NextResponse } from "next/server";
import { isValidAssetKind, putAsset, getAsset, deleteAsset } from "../../../../lib/content";
import { requireAdmin } from "../../../../lib/auth";

export const dynamic = "force-dynamic";

const LIMITS = { photo: 3 * 1024 * 1024, cv: 4.5 * 1024 * 1024 };
const limitFor = (kind) => (kind === "photo" ? LIMITS.photo : LIMITS.cv);

// Decide the file type from its bytes, never from what the browser claims.
function sniff(buf, kind) {
  const b = new Uint8Array(buf.slice(0, 12));
  const is = (...sig) => sig.every((v, i) => b[i] === v);
  const pdf = is(0x25, 0x50, 0x44, 0x46) ? "application/pdf" : null; // %PDF
  const image = is(0xff, 0xd8, 0xff) ? "image/jpeg"
    : is(0x89, 0x50, 0x4e, 0x47) ? "image/png"
    : is(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50 ? "image/webp"
    : null;
  if (kind === "cv") return pdf;
  // photo: images only. certificate/media: image or PDF.
  if (kind === "photo") return image;
  return pdf || image;
}

export async function GET(req, { params }) {
  const { kind } = await params;
  if (!isValidAssetKind(kind)) return new NextResponse("Not found", { status: 404 });
  try {
    const r = await getAsset(kind);
    if (!r || !r.data) return new NextResponse("Not found", { status: 404 });
    const m = r.metadata || {};
    const versioned = new URL(req.url).searchParams.has("v");
    const headers = {
      "Content-Type": m.type || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": versioned ? "public, max-age=31536000, immutable" : "public, max-age=0, must-revalidate",
    };
    if (kind === "cv" || kind.startsWith("certificate-")) {
      headers["Content-Disposition"] = `inline; filename="${String(m.name || "document.pdf").replace(/[^A-Za-z0-9._-]/g, "_")}"`;
    }
    return new NextResponse(r.data, { headers });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}

export async function PUT(req, { params }) {
  const auth = await requireAdmin(req, { mutating: true });
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { kind } = await params;
  if (!isValidAssetKind(kind)) return NextResponse.json({ error: "Unknown file type." }, { status: 404 });

  const buf = await req.arrayBuffer();
  if (!buf.byteLength) return NextResponse.json({ error: "Empty file." }, { status: 400 });
  const limit = limitFor(kind);
  if (buf.byteLength > limit) {
    return NextResponse.json({ error: `File too large (max ${(limit / 1048576).toFixed(1)} MB).` }, { status: 413 });
  }
  const type = sniff(buf, kind);
  if (!type) {
    return NextResponse.json(
      { error: kind === "cv" ? "That is not a PDF." : "That is not a JPG, PNG or WebP image" + (kind === "photo" ? "." : " or PDF.") },
      { status: 400 }
    );
  }
  let name = String(req.headers.get("x-filename") || "").replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 100);
  if ((kind === "cv" || kind.startsWith("certificate-")) && type === "application/pdf" && !/\.pdf$/i.test(name)) name = "document.pdf";

  const meta = { type, size: buf.byteLength, updated: Date.now(), name };
  try {
    await putAsset(kind, buf, meta);
  } catch {
    return NextResponse.json({ error: "Storage unavailable. Check Netlify Blobs configuration." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, ...meta });
}

export async function DELETE(req, { params }) {
  const auth = await requireAdmin(req, { mutating: true });
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { kind } = await params;
  if (!isValidAssetKind(kind)) return NextResponse.json({ error: "Unknown file type." }, { status: 404 });
  try {
    await deleteAsset(kind);
  } catch {
    return NextResponse.json({ error: "Could not delete the file." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
