"use client";

import { useId, useLayoutEffect, useState } from "react";
import {
  STAGE_TEMPLATES,
  TEMPLATE_GROUPS,
  matchTemplate,
  templateById,
} from "@/lib/rules/stage-templates";

export type StageRow = { key: string; name: string };

let rowKey = 0;
export const toRows = (stages: string[]): StageRow[] =>
  stages.map((name) => ({ key: `stage-${++rowKey}`, name }));

const CUSTOM = "custom";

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
  const [editing, setEditing] = useState(false);
  // Pages stay alive in the background after you leave them: close the editor on the way out.
  useLayoutEffect(() => () => setEditing(false), []);
  const names = rows.map((r) => r.name.trim()).filter(Boolean);
  const template = matchTemplate(names);

  const update = (key: string, name: string) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, name } : r)));
  const move = (index: number, by: -1 | 1) => {
    const next = [...rows];
    const [row] = next.splice(index, 1);
    next.splice(index + by, 0, row);
    onChange(next);
  };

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
            const picked = templateById(e.target.value);
            if (picked) onChange(toRows(picked.stages));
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
          {!template && <option value={CUSTOM}>Your own stages</option>}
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
          <ol className="space-y-2">
            {rows.map((row, i) => (
              <li key={row.key} className="flex items-center gap-1.5">
                <span className="w-6 shrink-0 text-right text-sm text-muted">{i + 1}</span>
                <label htmlFor={row.key} className="sr-only">
                  Stage {i + 1}
                </label>
                <input
                  id={row.key}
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
                  onClick={() => onChange(rows.filter((r) => r.key !== row.key))}
                >
                  ✕
                </IconButton>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onChange([...rows, ...toRows([""])])}
            >
              + Add stage
            </button>
            <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>
              Done
            </button>
          </div>
        </div>
      )}
      {error && <p className="text-sm text-overdue">{error}</p>}
    </fieldset>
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
