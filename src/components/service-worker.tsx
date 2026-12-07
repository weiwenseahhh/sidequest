"use client";

import { useEffect } from "react";

/** Installs the service worker (public/sw.js) so the app opens without signal. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
    // Save the main pages again if they're missing (signing out removes them),
    // so they open with no signal even if they haven't been visited since.
    void navigator.serviceWorker.ready.then((reg) => reg.active?.postMessage("save-pages"));
  }, []);
  return null;
}

/** Forget the saved pages (on sign out and account deletion). App files stay. */
export async function clearSavedPages() {
  if (!("caches" in window)) return;
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k.startsWith("sidequest-pages-")).map((k) => caches.delete(k)));
}
