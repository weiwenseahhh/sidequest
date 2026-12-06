"use client";

import { useSyncStatus } from "@/lib/data/provider";

/** A quiet note while offline, or while changes are waiting to reach the server. */
export function SyncNote() {
  const status = useSyncStatus();
  if (!status) return null;
  const offline = status.offline;
  const waiting = status.pending;
  let message: string | null = null;
  if (offline) {
    message =
      waiting > 0
        ? `Offline – ${waiting === 1 ? "1 change is" : `${waiting} changes are`} saved here and will sync.`
        : "Offline – you can keep working. Changes save here and sync when you're back online.";
  } else if (status.error && waiting > 0) {
    message = "Couldn't reach the server – your changes are saved here and will sync.";
  }
  if (!message) return null;
  return (
    <p role="status" className="mb-4 rounded-lg bg-surface-2 px-3 py-2 text-sm text-muted">
      {message}
    </p>
  );
}
