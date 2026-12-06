"use client";

import { usePathname } from "next/navigation";

/**
 * The id in the page address: /projects/<id>, /projects/<id>/edit,
 * /dates/<id>/edit or /clients/<id>/edit.
 *
 * Those addresses are all served by one fixed page each (see "rewrites" in
 * next.config.ts and src/app/(app)/view), which reads the id from the
 * address. That way a single saved copy of the page works offline for every
 * project, date and client, even ones created offline.
 */
export function useRouteId() {
  const pathname = usePathname();
  return decodeURIComponent(pathname.split("/")[2] ?? "");
}
