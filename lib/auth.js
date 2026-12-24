// Server-side single-admin authentication.
//
// Replaces the old design (password in sessionStorage, sent as a header on
// every request) with:
// - password checked only on the server, timing-safe comparison;
// - a signed, expiring session token in an HttpOnly cookie
//   (`admin_session`), so credentials never reach client-side JavaScript;
// - server-side revocation (logout invalidates the token id immediately);
// - per-IP rate limiting on login attempts;
// - CSRF defence for cookie-authenticated mutations: a custom header plus
//   an Origin/Host match. Simple cross-site form posts send neither.
//
// Secret: `ADMIN_SESSION_SECRET` if set, otherwise derived from
// `ADMIN_PASSWORD` with HMAC. Set a dedicated secret in production so
// rotating the password also rotates signing keys (documented in README).

import crypto from "node:crypto";
import { storeGetJson, storeSetJson } from "./store.js";

export const SESSION_COOKIE = "admin_session";
const REVOCATIONS_KEY = "auth:revoked";

export function sessionTtlSeconds() {
  const h = Number(process.env.ADMIN_SESSION_TTL_HOURS || 12);
  return Number.isFinite(h) && h > 0 ? Math.round(h * 3600) : 12 * 3600;
}

function sessionSecret() {
  return process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
}

function timingSafeEqualString(a, b) {
  const da = crypto.createHash("sha256").update(String(a)).digest();
  const db = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(da, db);
}

export function passwordConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD);
}

/** Constant-time password check. Returns "unset" | "ok" | "bad". */
export function checkPassword(candidate) {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return "unset";
  return timingSafeEqualString(candidate || "", pw) ? "ok" : "bad";
}

function b64url(buf) {
  return Buffer.from(buf).toString("base64url");
}

function sign(payloadB64) {
  return crypto.createHmac("sha256", sessionSecret()).update(payloadB64).digest("base64url");
}

export function createSession(nowMs = Date.now()) {
  const iat = Math.floor(nowMs / 1000);
  const exp = iat + sessionTtlSeconds();
  const jti = crypto.randomUUID();
  const payload = b64url(JSON.stringify({ sub: "admin", iat, exp, jti }));
  return { token: `${payload}.${sign(payload)}`, jti, exp };
}

async function loadRevocations() {
  try {
    const v = await storeGetJson("portfolio", REVOCATIONS_KEY);
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

async function saveRevocations(map) {
  // Prune expired entries so the record stays tiny.
  const now = Math.floor(Date.now() / 1000);
  const pruned = Object.fromEntries(Object.entries(map).filter(([, exp]) => Number(exp) > now));
  await storeSetJson("portfolio", REVOCATIONS_KEY, pruned);
}

export async function revokeSession(jti, exp) {
  if (!jti) return;
  const map = await loadRevocations();
  map[jti] = exp || Math.floor(Date.now() / 1000) + sessionTtlSeconds();
  await saveRevocations(map);
}

export function parseSessionToken(token, nowMs = Date.now()) {
  if (typeof token !== "string" || !token.includes(".")) return null;
  const [payloadB64, sig] = token.split(".");
  if (!payloadB64 || !sig || !sessionSecret()) return null;
  if (!timingSafeEqualString(sig, sign(payloadB64))) return null;
  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const now = Math.floor(nowMs / 1000);
  if (!payload || payload.sub !== "admin" || typeof payload.exp !== "number" || payload.exp <= now) return null;
  return payload;
}

export async function verifySessionToken(token, nowMs = Date.now()) {
  const payload = parseSessionToken(token, nowMs);
  if (!payload) return null;
  const revoked = await loadRevocations();
  if (payload.jti && revoked[payload.jti]) return null;
  return payload;
}

// --- Cookies ----------------------------------------------------------------

export function sessionCookieHeader(token) {
  const maxAge = sessionTtlSeconds();
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function clearedCookieHeader() {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`;
}

export function readSessionCookie(req) {
  const header = req.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === SESSION_COOKIE) {
      try { return decodeURIComponent(rest.join("=")); } catch { return rest.join("="); }
    }
  }
  return null;
}

// --- Rate limiting (per-process; adequate for a single-admin site) ----------

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 6;

function failuresMap() {
  if (!globalThis.__portfolioLoginFailures) globalThis.__portfolioLoginFailures = new Map();
  return globalThis.__portfolioLoginFailures;
}

export function clientIp(req) {
  const fwd = req.headers.get("x-forwarded-for") || "";
  return (fwd.split(",")[0] || "").trim() || req.headers.get("x-real-ip") || "unknown";
}

export function rateLimited(req, nowMs = Date.now()) {
  const key = clientIp(req);
  const list = (failuresMap().get(key) || []).filter((t) => nowMs - t < WINDOW_MS);
  failuresMap().set(key, list);
  return list.length >= MAX_FAILURES;
}

export function recordFailure(req, nowMs = Date.now()) {
  const key = clientIp(req);
  const list = failuresMap().get(key) || [];
  list.push(nowMs);
  failuresMap().set(key, list);
}

export function clearFailures(req) {
  failuresMap().delete(clientIp(req));
}

export function resetRateLimit() {
  failuresMap().clear();
}

// --- Request guards -----------------------------------------------------------

/**
 * Mutating cookie-authenticated requests must carry the custom header and a
 * same-origin Origin (when present). The expected host comes from the Host
 * header — NOT from req.url, whose host Next.js synthesises as
 * "localhost:<port>" under `next dev` even for 127.0.0.1 requests, which
 * previously made every browser save from a 127.0.0.1 origin fail here.
 * A cross-site attacker still cannot pass: their Origin is their own host,
 * which never equals the Host header of this site (and they cannot set the
 * custom header without a CORS preflight).
 */
export function csrfOk(req) {
  if (req.headers.get("x-admin-request") !== "1") return false;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const expectedHost = req.headers.get("host") || new URL(req.url).host;
    return new URL(origin).host === expectedHost;
  } catch {
    return false;
  }
}

/**
 * Returns { ok: true, session } or { ok: false, status, error }.
 * `mutating: true` additionally enforces the CSRF header.
 */
export async function requireAdmin(req, { mutating = false } = {}) {
  if (!passwordConfigured()) return { ok: false, status: 503, error: "ADMIN_PASSWORD is not set on the server." };
  const token = readSessionCookie(req);
  const session = token ? await verifySessionToken(token) : null;
  if (!session) return { ok: false, status: 401, error: "Sign in required." };
  if (mutating && !csrfOk(req)) return { ok: false, status: 403, error: "CSRF check failed. Reload the admin and try again." };
  return { ok: true, session };
}

export async function optionalSession(req) {
  const token = readSessionCookie(req);
  return token ? verifySessionToken(token) : null;
}
