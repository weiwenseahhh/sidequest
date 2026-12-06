"use client";

import type { CSSProperties } from "react";
import type { Project } from "@/lib/data/types";
import { stageInfo } from "@/lib/rules/projects";

/**
 * The project's stages in order: finished ones filled in the client's colour,
 * the current one marked "Now", with buttons to move back or on.
 */
export function StageStepper({
  project,
  color,
  onMove,
}: {
  project: Pick<Project, "stage" | "stages">;
  color: string;
  onMove: (stage: number) => void;
}) {
  const info = stageInfo(project);
  if (info.total === 0) return null;
  const next = project.stages[info.index + 1];

  return (
    <section aria-labelledby="stages-heading" className="rounded-xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="stages-heading" className="font-heading text-lg font-semibold">
          Stages
        </h2>
        <span className="text-sm text-muted">{info.label}</span>
      </div>
      <ol
        className="mt-3 flex flex-col gap-2 sm:flex-row sm:gap-1"
        style={{ "--stage": color } as CSSProperties}
      >
        {project.stages.map((name, i) => {
          const done = i < info.index;
          const current = i === info.index;
          return (
            <li
              key={`${i}-${name}`}
              aria-current={current ? "step" : undefined}
              className="flex items-center gap-2 sm:flex-1 sm:flex-col sm:items-stretch sm:gap-1.5"
            >
              <span
                aria-hidden="true"
                className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold sm:h-2 sm:w-auto sm:rounded-full sm:border-0 ${
                  done || current ? "border-[var(--stage)] bg-[var(--stage)] text-surface" : "border-line"
                }`}
                style={
                  !done && !current
                    ? { backgroundColor: "color-mix(in srgb, var(--muted) 18%, transparent)" }
                    : undefined
                }
              >
                <span className="sm:hidden">{done ? "✓" : ""}</span>
              </span>
              <span className={`text-sm leading-snug ${current ? "font-semibold" : done ? "" : "text-muted"}`}>
                {name}
                {current && (
                  <span className="ml-1.5 rounded bg-accent px-1.5 py-0.5 text-xs font-semibold text-accent-ink">
                    Now
                  </span>
                )}
                {done && <span className="sr-only"> (done)</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="mt-4 flex flex-wrap gap-2">
        {info.index > 0 && (
          <button type="button" className="btn-secondary" onClick={() => onMove(info.index - 1)}>
            ← Back a stage
          </button>
        )}
        {next !== undefined && (
          <button type="button" className="btn-primary" onClick={() => onMove(info.index + 1)}>
            Move to {next} →
          </button>
        )}
      </div>
    </section>
  );
}
