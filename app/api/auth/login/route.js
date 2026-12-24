import { NextResponse } from "next/server";
import {
  checkPassword, passwordConfigured, createSession, sessionCookieHeader,
  rateLimited, recordFailure, clearFailures,
} from "../../../../lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req) {
  if (!passwordConfigured()) {
    return NextResponse.json({ error: "ADMIN_PASSWORD is not set on the server." }, { status: 503 });
  }
  if (rateLimited(req)) {
    return NextResponse.json(
      { error: "Too many failed attempts. Wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": "900" } }
    );
  }
  let body;
  try { body = await req.json(); } catch { body = {}; }
  const state = checkPassword(body?.password || "");
  if (state !== "ok") {
    recordFailure(req);
    return NextResponse.json({ error: "Wrong password." }, { status: 401 });
  }
  clearFailures(req);
  const { token } = createSession();
  return NextResponse.json(
    { ok: true },
    { headers: { "Set-Cookie": sessionCookieHeader(token), "Cache-Control": "no-store" } }
  );
}
