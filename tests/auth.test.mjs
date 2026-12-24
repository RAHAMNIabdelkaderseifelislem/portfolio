// Authentication unit tests (lib/auth.js).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

process.env.ADMIN_PASSWORD = "unit-test-password";
process.env.ADMIN_SESSION_SECRET = "unit-test-secret";

const auth = await import("../lib/auth.js");

beforeEach(() => auth.resetRateLimit());

test("password check is timing-safe and reports unset state", () => {
  assert.equal(auth.checkPassword("unit-test-password"), "ok");
  assert.equal(auth.checkPassword("wrong"), "bad");
  assert.equal(auth.checkPassword(""), "bad");
  const saved = process.env.ADMIN_PASSWORD;
  delete process.env.ADMIN_PASSWORD;
  assert.equal(auth.checkPassword("x"), "unset");
  process.env.ADMIN_PASSWORD = saved;
});

test("sessions sign, verify, expire and reject tampering", async () => {
  const { token, jti } = auth.createSession();
  const payload = auth.parseSessionToken(token);
  assert.equal(payload.jti, jti);
  assert.equal(payload.sub, "admin");
  assert.ok(await auth.verifySessionToken(token));

  const tampered = `${token.slice(0, -2)}aa`;
  assert.equal(auth.parseSessionToken(tampered), null);

  const future = Date.now() + (auth.sessionTtlSeconds() + 10) * 1000;
  assert.equal(auth.parseSessionToken(token, future), null);
});

test("revoked sessions no longer verify (logout revocation)", async () => {
  const { token, jti, exp } = auth.createSession();
  assert.ok(await auth.verifySessionToken(token));
  await auth.revokeSession(jti, exp);
  assert.equal(await auth.verifySessionToken(token), null);
});

test("cookies are HttpOnly with SameSite and expiry; clearing zeroes Max-Age", () => {
  const { token } = auth.createSession();
  const header = auth.sessionCookieHeader(token);
  assert.match(header, /HttpOnly/);
  assert.match(header, /SameSite=Lax/);
  assert.match(header, /admin_session=/);
  assert.match(header, /Max-Age=\d+/);
  assert.match(auth.clearedCookieHeader(), /Max-Age=0/);
});

test("login failures are rate-limited per client", () => {
  const req = { headers: new Headers({ "x-forwarded-for": "203.0.113.9" }) };
  assert.equal(auth.rateLimited(req), false);
  for (let i = 0; i < 6; i += 1) auth.recordFailure(req);
  assert.equal(auth.rateLimited(req), true);
  auth.clearFailures(req);
  assert.equal(auth.rateLimited(req), false);
});

test("CSRF guard requires the custom header and a same-origin Origin", () => {
  const mk = (headers) => ({ headers: new Headers(headers), url: "https://aekrahmani.netlify.app/api/content" });
  assert.equal(auth.csrfOk(mk({ "x-admin-request": "1", origin: "https://aekrahmani.netlify.app" })), true);
  assert.equal(auth.csrfOk(mk({ origin: "https://aekrahmani.netlify.app" })), false); // no custom header
  assert.equal(auth.csrfOk(mk({ "x-admin-request": "1", origin: "https://evil.example" })), false);
  assert.equal(auth.csrfOk(mk({ "x-admin-request": "1" })), true); // no Origin (non-browser) tolerated
  // Next dev synthesises req.url with a localhost host; the Host header is authoritative.
  const devReq = {
    headers: new Headers({ "x-admin-request": "1", origin: "http://127.0.0.1:3100", host: "127.0.0.1:3100" }),
    url: "http://localhost:3100/api/content",
  };
  assert.equal(auth.csrfOk(devReq), true);
  const crossSite = {
    headers: new Headers({ "x-admin-request": "1", origin: "https://evil.example", host: "127.0.0.1:3100" }),
    url: "http://localhost:3100/api/content",
  };
  assert.equal(auth.csrfOk(crossSite), false);
});
