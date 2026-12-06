"use client";

import { useState, type CSSProperties } from "react";
import type { Project } from "@/lib/data/types";
import { stageInfo } from "@/lib/rules/projects";
import { NoteEditor } from "./note-editor";

/**
 * The project's stages in order: finished ones filled in the client's colour,
 * the current one marked "Now", with buttons to move back or on. Tap a stage
 * to see or write its note; the current stage's note shows by default.
 */
export function StageStepper({
  project,
  color,
  onMove,
  onSaveNote,
}: {
  project: Pick<Project, "id" | "stage" | "stages" | "stage_notes">;
  color: string;
  onMove: (stage: number) => void;
  onSaveNote?: (stage: number, note: string) => Promise<unknown>;
}) {
  const info = stageInfo(project);
  // The stage picked to read its note; none picked means the current one.
  const [picked, setPicked] = useState<number | null>(null);
  if (info.total === 0) return null;
  const next = project.stages[info.index + 1];
  const notes = project.stage_notes ?? [];
  const selected = picked !== null && picked < info.total ? picked : info.index;
  const selectedName = project.stages[selected];
  const move = (stage: number) => {
    setPicked(null);
    onMove(stage);
  };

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
          const hasNote = Boolean(notes[i]);
          const label = (
            <span className={`text-sm leading-snug ${current ? "font-semibold" : done ? "" : "text-muted"}`}>
              {name}
              {current && (
                <span className="ml-1.5 rounded bg-accent px-1.5 py-0.5 text-xs font-semibold text-accent-ink">
                  Now
                </span>
              )}
              {hasNote && (
                <span className="ml-1.5 text-muted" title="Has a note">
                  <NoteIcon />
                  <span className="sr-only"> (has a note)</span>
                </span>
              )}
              {done && <span className="sr-only"> (done)</span>}
            </span>
          );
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
              {onSaveNote ? (
                <button
                  type="button"
                  aria-pressed={selected === i}
                  aria-label={`${name}${current ? " (now)" : ""}${hasNote ? ", has a note" : ""}: show note`}
                  onClick={() => setPicked(i)}
                  className={`-mx-1 min-h-11 rounded-md px-1 text-left hover:bg-surface-2 ${
                    selected === i ? "bg-surface-2 underline decoration-2 underline-offset-4" : ""
                  }`}
                >
                  {label}
                </button>
              ) : (
                label
              )}
            </li>
          );
        })}
      </ol>

      {onSaveNote && (
        <div className="mt-4 rounded-lg border border-line px-3 py-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 className="text-sm font-semibold">
              Note · {selectedName}
              {selected === info.index && <span className="font-normal text-muted"> (now)</span>}
            </h3>
            {info.total > 1 && <p className="text-xs text-muted">Tap a stage to see its note</p>}
          </div>
          <NoteEditor
            key={`${project.id}-${selected}`}
            text={notes[selected] ?? ""}
            label={`Note for ${selectedName}`}
            addLabel={`+ Add a note for ${selectedName}`}
            placeholder="Anything to remember for this stage"
            onSave={(text) => onSaveNote(selected, text)}
          />
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {info.index > 0 && (
          <button type="button" className="btn-secondary" onClick={() => move(info.index - 1)}>
            ← Back a stage
          </button>
        )}
        {next !== undefined && (
          <button type="button" className="btn-primary" onClick={() => move(info.index + 1)}>
            Move to {next} →
          </button>
        )}
      </div>
    </section>
  );
}

function NoteIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className="inline size-3.5 align-[-2px]"
    >
      <path d="M3 2.5h7l3 3v8H3z" strokeLinejoin="round" />
      <path d="M5.5 7h5M5.5 9.5h5M5.5 12h3" strokeLinecap="round" />
    </svg>
  );
}
