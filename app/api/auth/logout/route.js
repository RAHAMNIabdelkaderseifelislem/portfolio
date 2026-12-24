import { NextResponse } from "next/server";
import { readSessionCookie, parseSessionToken, revokeSession, clearedCookieHeader } from "../../../../lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req) {
  const token = readSessionCookie(req);
  const session = token ? parseSessionToken(token) : null;
  if (session?.jti) {
    try { await revokeSession(session.jti, session.exp); } catch { /* cookie is cleared regardless */ }
  }
  return NextResponse.json(
    { ok: true },
    { headers: { "Set-Cookie": clearedCookieHeader(), "Cache-Control": "no-store" } }
  );
}
