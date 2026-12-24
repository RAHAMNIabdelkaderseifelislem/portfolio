import { NextResponse } from "next/server";

// Content-Security-Policy with a per-request nonce (no 'unsafe-inline' for
// scripts in production). The nonce is stamped on the request headers as
// `x-nonce`; Next.js applies it to its own inline bootstrap/flight scripts,
// and the root layout reads it to nonce the pre-paint theme script.
// Development keeps 'unsafe-eval' + ws: because `next dev` (webpack eval
// devtool + HMR websocket) cannot run under the strict policy — production
// (`next start` / Netlify) is strict. If this middleware ever fails to run
// (unsupported runtime), responses simply omit CSP instead of breaking.
export function middleware(request) {
  const nonce = btoa(crypto.randomUUID());
  const isDev = process.env.NODE_ENV !== "production";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: blob: https:",
    `connect-src 'self'${isDev ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    "frame-src 'self' https://app.netlify.com",
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|favicon.svg).*)"],
};
