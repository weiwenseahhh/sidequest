"use client";

import { useEffect, useState } from "react";

const SLOW_MS = 10_000;

/**
 * "Loading your projects…", and after 10 seconds a calm note instead of
 * waiting forever.
 */
export function Loading({ what }: { what: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(t);
  }, []);

  return (
    <div role="status" className="space-y-3">
      <p className="text-muted">Loading {what}…</p>
      {slow && (
        <p className="max-w-prose rounded-lg bg-surface-2 px-3 py-2 text-sm">
          This is taking longer than usual. Sidequest needs a connection the first time you use it on a
          device; after that, it works offline. Check your signal, or try again in a moment.
        </p>
      )}
    </div>
  );
}
