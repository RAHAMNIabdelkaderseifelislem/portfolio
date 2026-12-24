import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { listBackups, listRevisions, createBackup, restoreSnapshot, deleteSnapshot } from "../../../lib/content";
import { requireAdmin } from "../../../lib/auth";

export const dynamic = "force-dynamic";

const json = (data, status = 200) =>
  NextResponse.json(data, {
    status: typeof status === "number" ? status : status?.status || 200,
    headers: { "Cache-Control": "no-store" },
  });

async function guard(req) {
  const auth = await requireAdmin(req, { mutating: req.method !== "GET" });
  return auth.ok ? null : json({ error: auth.error }, { status: auth.status });
}

export async function GET(req) {
  const denied = await guard(req);
  if (denied) return denied;
  const [backups, revisions] = await Promise.all([listBackups(), listRevisions()]);
  return json({ backups, revisions });
}

/** Body: { label? } creates a backup; { action: "restore"|"delete", id } manages a snapshot. */
export async function POST(req) {
  const denied = await guard(req);
  if (denied) return denied;
  let body;
  try { body = await req.json(); } catch { body = {}; }
  try {
    if (body.action === "restore") {
      await restoreSnapshot(body.id);
      try { revalidatePath("/", "layout"); } catch { /* best-effort */ }
      return json({ ok: true });
    }
    if (body.action === "delete") {
      await deleteSnapshot(body.id);
      return json({ ok: true });
    }
    const id = await createBackup(String(body.label || "").slice(0, 120));
    return json({ ok: true, id });
  } catch (e) {
    return json({ error: e?.message || "Backup operation failed." }, { status: 400 });
  }
}
