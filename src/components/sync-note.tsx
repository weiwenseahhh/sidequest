"use client";

import { useSyncStatus } from "@/lib/data/provider";

/** A quiet note when changes are waiting to reach the server. */
export function SyncNote() {
  const status = useSyncStatus();
  if (!status || status.pending === 0) return null;
  const message = status.offline
    ? "Offline – your changes are saved here and will sync."
    : status.error
      ? "Couldn't reach the server – your changes are saved here and will sync."
      : null;
  if (!message) return null;
  return (
    <p role="status" className="rounded-lg bg-surface-2 px-3 py-2 text-sm text-muted">
      {message}
    </p>
  );
}
