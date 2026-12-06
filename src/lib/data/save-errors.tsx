"use client";

import { useEffect, useState } from "react";
import type { DataActions } from "./actions";

const MARK = Symbol.for("sidequest.saveError");

/**
 * Every change goes through DataActions. Forms catch their own errors and
 * show them next to what was typed. Quick buttons (tick, move stage, mark
 * paid...) don't, so a failure there would otherwise vanish: mark errors
 * from actions, and SaveErrorNotice shows any that nobody handled.
 */
export function reportingFailures(actions: DataActions): DataActions {
  return new Proxy(actions, {
    get(target, key, receiver) {
      const value = Reflect.get(target, key, receiver);
      if (typeof value !== "function") return value;
      return (...args: unknown[]) => {
        const result = value.apply(target, args);
        if (result instanceof Promise) {
          return result.catch((error: unknown) => {
            const marked = error instanceof Error ? error : new Error(String(error));
            (marked as Error & { [MARK]?: boolean })[MARK] = true;
            throw marked;
          });
        }
        return result;
      };
    },
  });
}

/** A short message at the bottom of the screen when a change couldn't be saved. */
export function SaveErrorNotice() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const onRejection = (event: PromiseRejectionEvent) => {
      const error = event.reason as (Error & { [MARK]?: boolean }) | undefined;
      if (!error || !error[MARK]) return;
      event.preventDefault();
      // Sidequest's own messages are plain ("That project no longer exists.");
      // anything else comes from the browser's storage and is too technical.
      setMessage(
        error.name === "Error" && error.message
          ? error.message
          : "This device didn't let Sidequest save it. Try again, or reload the page.",
      );
    };
    window.addEventListener("unhandledrejection", onRejection);
    return () => window.removeEventListener("unhandledrejection", onRejection);
  }, []);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 8000);
    return () => clearTimeout(t);
  }, [message]);

  if (!message) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-3">
      <div
        role="alert"
        className="pointer-events-auto flex max-w-md items-start gap-3 rounded-xl border border-overdue bg-surface px-4 py-3 shadow-lg"
      >
        <p className="text-sm">
          <span className="font-semibold">Couldn&apos;t save that change.</span> {message}
        </p>
        <button
          type="button"
          className="-my-2 min-h-11 shrink-0 rounded-lg px-2 text-sm font-medium text-muted hover:bg-surface-2"
          onClick={() => setMessage(null)}
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
