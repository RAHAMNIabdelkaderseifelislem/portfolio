"use client";
import { useEffect } from "react";

/**
 * Registers the conservative service worker (public/sw.js) in production
 * builds only. The worker is network-first for navigations and never
 * intercepts /admin or /api — it exists for PWA installability and fast
 * repeat loads of hashed static assets, not offline document serving.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* registration is best-effort; the site works without it */
    });
  }, []);
  return null;
}
