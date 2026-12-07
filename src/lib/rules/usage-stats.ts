/**
 * What the usage stats are allowed to see: which kind of page was opened,
 * nothing else. Before a page view is counted, its address is cleaned:
 *
 * - search words, sign-in codes and anything else after "?" or "#" go;
 * - the id in /projects/<id>, /clients/<id>/edit, /dates/<id>/edit becomes
 *   ":id", so no one can tell which project it was.
 *
 * People whose browser says "Do Not Track" or "Global Privacy Control"
 * aren't counted at all.
 */

const ID_AFTER = new Set(["projects", "clients", "dates"]);
const NOT_IDS = new Set(["new"]);

/** The page's address with personal bits removed, e.g. https://x/projects/:id */
export function cleanStatsUrl(url: string): string {
  const parsed = new URL(url);
  const parts = parsed.pathname.split("/");
  for (let i = 1; i < parts.length; i++) {
    const segment = parts[i];
    if (segment && ID_AFTER.has(parts[i - 1]) && !NOT_IDS.has(segment)) parts[i] = ":id";
  }
  return `${parsed.origin}${parts.join("/")}`;
}

type PrivacySignals = { doNotTrack?: string | null; globalPrivacyControl?: boolean };

/** True when the browser asks not to be tracked. */
export function asksNotToBeTracked(signals: PrivacySignals): boolean {
  return signals.globalPrivacyControl === true || signals.doNotTrack === "1" || signals.doNotTrack === "yes";
}
