/*
 * Sidequest's service worker: lets the app open with bad or no signal.
 *
 * - App files (/_next/static/...) never change once built, so they're kept
 *   and served from the device.
 * - Pages are fetched fresh when there's a connection and saved; with no
 *   connection, the saved copy is shown. Your data isn't in these pages: it
 *   lives in the app's own on-device database and syncs separately.
 * - Pages for one project, date or client (/projects/<id> ...) all look the
 *   same until the app fills them in from the address, so one saved copy
 *   serves every project, even one created offline.
 * - A page that was never saved shows a short "you're offline" note.
 *
 * Bump VERSION to throw away everything saved by an older version.
 */
const VERSION = "v1";
const PAGES = `sidequest-pages-${VERSION}`;
const STATIC = `sidequest-static-${VERSION}`;

// The main screens, saved as soon as the app is installed.
const APP_PAGES = ["/board", "/clients", "/timeline", "/search", "/settings", "/projects/new", "/dates/new", "/privacy"];
// One saved copy for every id. Fetched with a made-up id when installing.
const PATTERNS = [
  [/^\/projects\/(?!new$)[^/]+$/, "/projects/:id"],
  [/^\/projects\/[^/]+\/edit$/, "/projects/:id/edit"],
  [/^\/dates\/(?!new$)[^/]+\/edit$/, "/dates/:id/edit"],
  [/^\/clients\/(?!new$)[^/]+\/edit$/, "/clients/:id/edit"],
];
const SAMPLE_ID = "00000000-0000-4000-8000-000000000000";
const patternOf = (path) => (PATTERNS.find(([re]) => re.test(path)) || [])[1];

// Never saved: signing in and out must always reach the server.
const NEVER = [/^\/auth\//, /^\/sign-in/, /^\/sw\.js$/];
const PAGE_TIMEOUT_MS = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil(precache());
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([PAGES, STATIC]);
      for (const key of await caches.keys()) {
        if (key.startsWith("sidequest-") && !keep.has(key)) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  // When someone signs out or deletes their account.
  if (event.data === "clear-pages") event.waitUntil(caches.delete(PAGES));
  // Each time the app opens signed in: put back any main page that's missing
  // (signing out removes them all), and refresh them all once a day so the
  // saved copies don't fall behind app updates.
  if (event.data === "save-pages") event.waitUntil(savePagesIfNeeded());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (NEVER.some((re) => re.test(url.pathname))) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(staticFirst(request));
  } else if (request.mode === "navigate") {
    event.respondWith(page(request, url));
  }
});

async function staticFirst(request) {
  const cache = await caches.open(STATIC);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

/** Fresh page when possible (and save it); the saved one when offline. */
async function page(request, url) {
  const cache = await caches.open(PAGES);
  const key = url.pathname;
  try {
    const response = await withTimeout(fetch(request), PAGE_TIMEOUT_MS);
    if (isSaveable(response)) {
      await cache.put(key, response.clone());
      const pattern = patternOf(key);
      if (pattern) await cache.put(pattern, response.clone());
      void saveFilesFor(response.clone());
    }
    return response;
  } catch {
    const pattern = patternOf(key);
    const saved = (await cache.match(key)) || (pattern && (await cache.match(pattern)));
    if (saved) return saved;
    return offlinePage();
  }
}

function isSaveable(response) {
  if (!response.ok || response.redirected || response.type !== "basic") return false;
  const path = new URL(response.url).pathname;
  return !NEVER.some((re) => re.test(path)) && (response.headers.get("content-type") || "").includes("text/html");
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

const SAVED_AT = "/__saved-at";
const REFRESH_EVERY_MS = 24 * 60 * 60 * 1000;

async function savePagesIfNeeded() {
  const cache = await caches.open(PAGES);
  const stamp = await cache.match(SAVED_AT);
  const savedAt = stamp ? Number(await stamp.text()) : 0;
  await precache({ onlyMissing: Date.now() - savedAt < REFRESH_EVERY_MS });
}

async function precache({ onlyMissing = false } = {}) {
  const cache = await caches.open(PAGES);
  const pages = [
    ...APP_PAGES.map((path) => [path, path]),
    ...PATTERNS.map(([, pattern]) => [pattern.replace(":id", SAMPLE_ID), pattern]),
  ];
  let complete = true;
  await Promise.all(
    pages.map(async ([path, key]) => {
      if (onlyMissing && (await cache.match(key))) return;
      try {
        const response = await fetch(path, { credentials: "same-origin" });
        if (!isSaveable(response)) {
          complete = false; // e.g. signed out: sent to sign-in instead
          return;
        }
        await cache.put(key, response.clone());
        await saveFilesFor(response);
      } catch {
        complete = false; // No connection right now: tried again next time.
      }
    }),
  );
  if (complete && !onlyMissing) await cache.put(SAVED_AT, new Response(String(Date.now())));
}

/** Save the app files a page needs, so it can start up offline. */
async function saveFilesFor(response) {
  try {
    const html = await response.text();
    const files = new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || []);
    const cache = await caches.open(STATIC);
    await Promise.all(
      [...files].map(async (file) => {
        if (await cache.match(file)) return;
        const r = await fetch(file);
        if (r.ok) await cache.put(file, r);
      }),
    );
  } catch {
    // Best effort only.
  }
}

function offlinePage() {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline · Sidequest</title>
<style>
  :root { color-scheme: light dark; }
  body { font: 16px/1.5 system-ui, sans-serif; margin: 0; padding: 2rem 1rem; background: #f7f6f3; color: #1c1b19; }
  @media (prefers-color-scheme: dark) { body { background: #141412; color: #ecebe6; } a { color: #f4b740; } }
  main { max-width: 28rem; margin: 0 auto; }
  h1 { font-size: 1.4rem; margin: 0 0 .5rem; }
  a { display: inline-block; margin-top: 1rem; min-height: 44px; line-height: 44px; color: #8a5a00; font-weight: 600; }
</style></head><body><main>
<h1>You're offline</h1>
<p>This page hasn't been saved on this device yet, so it needs a connection the first time.
Everything you've already opened, and all your data, still works.</p>
<a href="/board">Go to the Board</a>
</main></body></html>`;
  return new Response(html, { status: 503, headers: { "content-type": "text/html; charset=utf-8" } });
}
