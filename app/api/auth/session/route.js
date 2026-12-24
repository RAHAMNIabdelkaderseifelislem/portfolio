import { NextResponse } from "next/server";
import { optionalSession } from "../../../../lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const session = await optionalSession(req);
  return NextResponse.json(
    session ? { ok: true, expiresAt: new Date(session.exp * 1000).toISOString() } : { ok: false },
    { headers: { "Cache-Control": "no-store" } }
  );
}
