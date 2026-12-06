"use client";

import { useState, type FormEvent } from "react";
import { deleteAllLocalData } from "@/lib/data/db";
import { clearSavedPages } from "./service-worker";

/** Signs out and removes this account's data from this device first. */
export function SignOutButton({ className }: { className?: string }) {
  const [busy, setBusy] = useState(false);

  async function signOut(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    await Promise.all([deleteAllLocalData(), clearSavedPages()]).catch(() => undefined);
    form.submit();
  }

  return (
    <form action="/auth/sign-out" method="post" onSubmit={signOut}>
      <button
        type="submit"
        disabled={busy}
        className={className ?? "min-h-11 rounded-lg px-2 text-muted hover:bg-surface-2 hover:text-text sm:px-3"}
      >
        Sign out
      </button>
    </form>
  );
}
