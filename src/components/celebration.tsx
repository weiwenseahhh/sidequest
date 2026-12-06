"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useProjects } from "@/lib/data/provider";
import { finishedThisYear } from "@/lib/rules/projects";

const EVENT = "sidequest:quest-complete";
const SHOW_MS = 4500;
const PIECES = 18;

/** Call after marking a project finished. */
export function celebrate(title: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { title } }));
}

/**
 * A small moment when a project is finished: a burst of the client colours
 * and "Quest complete!". With reduced motion on, just the message.
 */
export function Celebration() {
  const [title, setTitle] = useState<string | null>(null);
  const [run, setRun] = useState(0);
  const projects = useProjects();
  const count = projects ? finishedThisYear(projects) : null;

  useEffect(() => {
    const on = (e: Event) => {
      setTitle((e as CustomEvent<{ title: string }>).detail.title);
      setRun((n) => n + 1);
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);

  useEffect(() => {
    if (!title) return;
    const t = setTimeout(() => setTitle(null), SHOW_MS);
    return () => clearTimeout(t);
  }, [title, run]);

  // Spread the pieces evenly around a circle, with a little variety.
  const pieces = useMemo(
    () =>
      Array.from({ length: PIECES }, (_, i) => {
        const angle = (i / PIECES) * Math.PI * 2 + (run % 3) * 0.2;
        const distance = 70 + ((i * 37) % 50);
        return {
          "--dx": `${Math.cos(angle) * distance}px`,
          "--dy": `${Math.sin(angle) * distance}px`,
          "--r": `${(i % 2 ? 1 : -1) * (180 + i * 20)}deg`,
          backgroundColor: `var(--client-${i % 8})`,
          animationDelay: `${(i % 4) * 30}ms`,
        } as CSSProperties;
      }),
    [run],
  );

  if (!title) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-3">
      <div
        key={run}
        role="status"
        className="celebrate-pop pointer-events-auto relative flex max-w-sm items-center gap-3 rounded-xl border-2 border-accent bg-surface px-4 py-3 shadow-lg"
      >
        <span aria-hidden="true" className="absolute top-1/2 left-1/2">
          {pieces.map((style, i) => (
            <span key={i} className="celebrate-piece" style={style} />
          ))}
        </span>
        <span aria-hidden="true" className="text-2xl">
          🏁
        </span>
        <div className="min-w-0">
          <p className="font-heading text-lg font-semibold">Quest complete!</p>
          <p className="truncate text-sm text-muted">
            {title}
            {count ? ` · ${count === 1 ? "1 quest" : `${count} quests`} this year` : ""}
          </p>
        </div>
        <button
          type="button"
          className="ml-1 min-h-11 min-w-11 shrink-0 rounded-lg px-2 text-sm text-muted hover:bg-surface-2"
          onClick={() => setTitle(null)}
        >
          <span className="sr-only">Close</span>
          <span aria-hidden="true">✕</span>
        </button>
      </div>
    </div>
  );
}
