#!/usr/bin/env node
// One-time helper to mint a Google Drive OAuth refresh token for Course
// Studio (deployment Mode B — see README ".env.example" / lib/drive.js).
//
// Prerequisites (Google Cloud Console, your own account):
//   1. A project with the Google Drive API enabled.
//   2. An OAuth consent screen (External; add your own email as a test
//      user while it is in "Testing" — note refresh tokens then expire
//      after 7 days; publish the app in Cloud Console to avoid that).
//   3. An OAuth client ID of type "Desktop app".
//
// Usage:
//   node scripts/get-drive-refresh-token.mjs url <CLIENT_ID>
//     -> prints the browser URL. Sign in, approve, then copy the `code=`
//        value from the (failing-to-load) localhost redirect URL.
//   node scripts/get-drive-refresh-token.mjs exchange <CLIENT_ID> <CLIENT_SECRET> <CODE>
//     -> prints the refresh token. Paste it ONLY into Netlify env vars
//        (GOOGLE_DRIVE_REFRESH_TOKEN), never into chat or git.

const SCOPE = "https://www.googleapis.com/auth/drive.readonly";
const REDIRECT_URI = "http://localhost";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const [cmd, clientId, clientSecret, code] = process.argv.slice(2);

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}

if (cmd === "url") {
  if (!clientId) fail("usage: node scripts/get-drive-refresh-token.mjs url <CLIENT_ID>");
  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
  });
  console.log("1. Open this URL in your browser and sign in / approve:\n");
  console.log(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
  console.log("\n2. The browser will try to load http://localhost and fail — that is expected.");
  console.log("3. Copy the `code=` value from the address bar (everything up to the next `&`).");
  console.log("4. Run:\n   node scripts/get-drive-refresh-token.mjs exchange <CLIENT_ID> <CLIENT_SECRET> <CODE>");
} else if (cmd === "exchange") {
  if (!clientId || !clientSecret || !code) {
    fail("usage: node scripts/get-drive-refresh-token.mjs exchange <CLIENT_ID> <CLIENT_SECRET> <CODE>");
  }
  try {
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: REDIRECT_URI,
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(20000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.refresh_token) {
      fail(`token exchange failed (HTTP ${res.status})${data.error ? `: ${data.error}` : ""}. Codes are single-use and expire quickly — generate a fresh one with the "url" command.`);
    }
    console.log("Refresh token (store ONLY in Netlify env var GOOGLE_DRIVE_REFRESH_TOKEN):\n");
    console.log(data.refresh_token);
    console.log("\nAlso set GOOGLE_DRIVE_CLIENT_ID and GOOGLE_DRIVE_CLIENT_SECRET in Netlify, then redeploy.");
  } catch (e) {
    fail(`token exchange request failed (${e.message}). Check your network connection and try again.`);
  }
} else {
  console.error("Usage:");
  console.error("  node scripts/get-drive-refresh-token.mjs url <CLIENT_ID>");
  console.error("  node scripts/get-drive-refresh-token.mjs exchange <CLIENT_ID> <CLIENT_SECRET> <CODE>");
  process.exit(1);
}
