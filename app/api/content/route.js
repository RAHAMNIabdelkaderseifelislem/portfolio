import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getContent, getPublicContent, saveContent, resetContent, validateContentDetailed } from "../../../lib/content";
import { requireAdmin, optionalSession } from "../../../lib/auth";
import { ensureStudioDraftsForLecturing } from "../../../lib/studioSync";

export const dynamic = "force-dynamic";

const json = (data, status = 200) =>
  NextResponse.json(data, {
    status: typeof status === "number" ? status : status?.status || 200,
    headers: { "Cache-Control": "no-store" },
  });

/** Public by default (drafts/hidden records filtered out); full document only with an admin session. */
export async function GET(req) {
  const session = await optionalSession(req).catch(() => null);
  const content = session ? await getContent() : await getPublicContent();
  return json(content);
}

export async function POST() {
  return json({ error: "Sign in via POST /api/auth/login." }, { status: 405 });
}

export async function PUT(req) {
  const auth = await requireAdmin(req, { mutating: true });
  if (!auth.ok) return json({ error: auth.error }, { status: auth.status });
  let body;
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON." }, { status: 400 }); }
  try {
    await saveContent(body);
  } catch (e) {
    if (e?.validationErrors) return json({ error: e.validationErrors.join(" "), errors: e.validationErrors, issues: e.issues || validateContentDetailed(body) }, { status: 400 });
    return json({ error: "Could not save content. Check server logs / storage availability." }, { status: 500 });
  }
  try { await ensureStudioDraftsForLecturing(); } catch { /* studio drafts are best-effort */ }
  try { revalidatePath("/", "layout"); } catch { /* revalidation is best-effort off-Netlify */ }
  return json({ ok: true });
}

export async function DELETE(req) {
  const auth = await requireAdmin(req, { mutating: true });
  if (!auth.ok) return json({ error: auth.error }, { status: auth.status });
  try {
    await resetContent();
  } catch {
    return json({ error: "Could not reset content." }, { status: 500 });
  }
  try { revalidatePath("/", "layout"); } catch { /* best-effort */ }
  return json({ ok: true });
}
