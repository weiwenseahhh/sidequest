"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useStageTemplates } from "@/lib/data/provider";
import {
  STAGE_TEMPLATES,
  TEMPLATE_GROUPS,
  matchTemplate,
  ownTemplates,
  templateById,
} from "@/lib/rules/stage-templates";

/** A stage being edited, with its note and whether it's the project's current
 *  stage (both kept with it when stages move). */
export type StageRow = { key: string; name: string; note: string; current?: boolean };

let rowKey = 0;
export const toRows = (stages: string[], notes: string[] = []): StageRow[] =>
  stages.map((name, i) => ({ key: `stage-${++rowKey}`, name, note: notes[i] ?? "" }));

/** Switch to another set of stages, keeping notes on stages with the same name. */
export function switchStages(rows: StageRow[], stages: string[]): StageRow[] | null {
  const notes = new Map(rows.filter((r) => r.note).map((r) => [r.name.trim().toLowerCase(), r.note]));
  const next = toRows(stages, stages.map((s) => notes.get(s.trim().toLowerCase()) ?? ""));
  const lost = notes.size - next.filter((r) => r.note).length;
  if (
    lost > 0 &&
    !window.confirm(
      lost === 1
        ? "One stage note is on a stage that isn't in this list, so it will be deleted. Carry on?"
        : `${lost} stage notes are on stages that aren't in this list, so they will be deleted. Carry on?`,
    )
  ) {
    return null;
  }
  return next;
}

const CUSTOM = "custom";
/** How many empty stages "Custom" starts with. */
const CUSTOM_START = 3;

/**
 * Stages for a project: pick a template in one go, or open the editor to
 * rename, reorder, add or remove stages.
 */
export function StagePicker({
  rows,
  onChange,
  error,
}: {
  rows: StageRow[];
  onChange: (rows: StageRow[]) => void;
  error?: string;
}) {
  const selectId = useId();
  const saved = useStageTemplates();
  const own = useMemo(() => ownTemplates(saved), [saved]);
  const [editing, setEditing] = useState(false);
  // Pages stay alive in the background after you leave them: close the editor on the way out.
  useLayoutEffect(() => () => setEditing(false), []);
  const firstInput = useRef<HTMLInputElement>(null);
  // After choosing "Custom", put the cursor in the first stage.
  const wantFocus = useRef(false);
  useEffect(() => {
    if (!wantFocus.current) return;
    wantFocus.current = false;
    firstInput.current?.focus();
  }, [editing, rows]);
  const names = rows.map((r) => r.name.trim()).filter(Boolean);
  const template = matchTemplate(names, own);

  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">Stages</legend>
      <div className="space-y-1.5">
        <label htmlFor={selectId} className="block font-medium">
          Stages
        </label>
        <select
          id={selectId}
          className="input"
          value={template?.id ?? CUSTOM}
          onChange={(e) => {
            if (e.target.value === CUSTOM) {
              // Start from empty stages and open the editor to type them in.
              const empty = switchStages(rows, Array.from({ length: CUSTOM_START }, () => ""));
              if (!empty) return;
              onChange(empty);
              setEditing(true);
              wantFocus.current = true;
              return;
            }
            const picked = templateById(e.target.value, own);
            const next = picked && switchStages(rows, picked.stages);
            if (next) onChange(next);
          }}
        >
          {TEMPLATE_GROUPS.map((group) => (
            <optgroup key={group} label={group}>
              {STAGE_TEMPLATES.filter((t) => t.group === group).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </optgroup>
          ))}
          <optgroup label="Your own">
            {own.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
            <option value={CUSTOM}>Custom – type your own stages</option>
          </optgroup>
        </select>
      </div>

      {!editing ? (
        <div className="rounded-lg border border-line bg-surface px-3 py-2">
          <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
            {names.map((name, i) => (
              <li key={`${i}-${name}`} className="flex items-center gap-1.5">
                {i > 0 && (
                  <span aria-hidden="true" className="text-muted">
                    →
                  </span>
                )}
                {name}
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="mt-1 min-h-11 font-medium text-accent-text underline-offset-2 hover:underline"
            onClick={() => setEditing(true)}
          >
            Change stages
          </button>
        </div>
      ) : (
        <div className="space-y-2 rounded-lg border border-line bg-surface p-3">
          <StageEditor rows={rows} onChange={onChange} firstInput={firstInput} />
          <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>
            Done
          </button>
        </div>
      )}
      {error && <p className="text-sm text-overdue">{error}</p>}
    </fieldset>
  );
}

/** Rename, reorder, add and remove stages. */
export function StageEditor({
  rows,
  onChange,
  firstInput,
}: {
  rows: StageRow[];
  onChange: (rows: StageRow[]) => void;
  firstInput?: RefObject<HTMLInputElement | null>;
}) {
  const update = (key: string, name: string) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, name } : r)));
  const move = (index: number, by: -1 | 1) => {
    const next = [...rows];
    const [row] = next.splice(index, 1);
    next.splice(index + by, 0, row);
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <ol className="space-y-2">
        {rows.map((row, i) => (
          <li key={row.key} className="space-y-1">
            <div className="flex items-center gap-1.5">
              <span className="w-6 shrink-0 text-right text-sm text-muted">{i + 1}</span>
              <label htmlFor={row.key} className="sr-only">
                Stage {i + 1}
              </label>
              <input
                ref={i === 0 ? firstInput : undefined}
                id={row.key}
                placeholder={`Stage ${i + 1}`}
                className="input min-w-0 flex-1"
                value={row.name}
                onChange={(e) => update(row.key, e.target.value)}
              />
              <IconButton label={`Move stage ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                ↑
              </IconButton>
              <IconButton
                label={`Move stage ${i + 1} down`}
                disabled={i === rows.length - 1}
                onClick={() => move(i, 1)}
              >
                ↓
              </IconButton>
              <IconButton
                label={`Remove stage ${i + 1}`}
                disabled={rows.length === 1}
                onClick={() => {
                  if (row.note && !window.confirm(`Stage ${i + 1} has a note. Remove the stage and its note?`)) return;
                  onChange(rows.filter((r) => r.key !== row.key));
                }}
              >
                ✕
              </IconButton>
            </div>
            {row.note && (
              <p className="ml-7.5 truncate text-sm text-muted" title={row.note}>
                <span className="font-medium">Note:</span> {row.note}
              </p>
            )}
          </li>
        ))}
      </ol>
      <button type="button" className="btn-secondary" onClick={() => onChange([...rows, ...toRows([""])])}>
        + Add stage
      </button>
    </div>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-line text-lg hover:bg-surface-2 disabled:opacity-30"
    >
      <span aria-hidden="true">{children}</span>
    </button>
  );
}
