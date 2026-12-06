"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useState, type FormEvent } from "react";
import { useData, useItemExceptions, useProjects } from "@/lib/data/provider";
import type { ItemInput } from "@/lib/data/actions";
import type { Item, ItemKind, OccurrenceChanges, RepeatRule } from "@/lib/data/types";
import { useToday } from "@/lib/hooks/use-today";
import { formatDay, isValidDate } from "@/lib/rules/dates";
import { GEAR_KINDS, KIND_LABELS, REPEAT_LABELS, expandOccurrences } from "@/lib/rules/items";
import { ConfirmDeleteButton, Field } from "./fields";

type Scope = "this" | "future";

type Draft = {
  title: string;
  kind: ItemKind;
  projectId: string;
  date: string;
  endDate: string;
  time: string;
  repeat: RepeatRule;
  until: string;
  gear: string;
  askedOn: string;
  note: string;
};

type Errors = Partial<Record<"title" | "date" | "endDate" | "until" | "askedOn" | "save", string>>;

const KIND_GROUPS: { label: string; kinds: ItemKind[] }[] = [
  { label: "Things to do", kinds: ["task", "deadline", "target_date"] },
  {
    label: "Bookings",
    kinds: ["session", "show", "rehearsal", "meeting", "lesson", "event", "travel"],
  },
  { label: "Other", kinds: ["question"] },
];

export type ItemFormDefaults = { projectId: string | null; kind: ItemKind | null; date: string | null };

function draftFrom(
  item: Item | null,
  shown: { title: string; date: string | null; timeLabel: string | null; note: string | null } | null,
  defaults: ItemFormDefaults,
  todayDate: string,
): Draft {
  const kind = item?.kind ?? defaults.kind ?? "task";
  return {
    title: shown?.title ?? item?.title ?? "",
    kind,
    projectId: item ? (item.project_id ?? "") : (defaults.projectId ?? ""),
    date: shown?.date ?? item?.date ?? (kind === "question" ? "" : (defaults.date ?? "")),
    endDate: item?.end_date ?? "",
    time: (shown ? shown.timeLabel : item?.time_label) ?? "",
    repeat: item?.repeat_rule ?? "none",
    until: item?.repeat_until ?? "",
    gear: (item?.gear ?? []).join("\n"),
    askedOn: item?.asked_on ?? (kind === "question" ? todayDate : ""),
    note: (shown ? shown.note : item?.note) ?? "",
  };
}

const text = (value: string) => value.trim() || null;

/**
 * Add a date (item = null) or change one. For a repeating item opened from a
 * particular date, `occurrenceDate` says which one.
 */
export function ItemForm({
  item,
  occurrenceDate,
  defaults,
}: {
  item: Item | null;
  occurrenceDate: string | null;
  defaults: ItemFormDefaults;
}) {
  const router = useRouter();
  const { actions } = useData();
  const projects = useProjects();
  const exceptions = useItemExceptions();
  const todayDate = useToday();

  const repeating = Boolean(item && item.repeat_rule !== "none" && item.date);
  const occurrence = useMemo(() => {
    if (!item || !repeating || !occurrenceDate || !exceptions) return null;
    return (
      expandOccurrences([item], exceptions, occurrenceDate).find(
        (o) => o.occurrenceDate === occurrenceDate,
      ) ?? null
    );
  }, [item, repeating, occurrenceDate, exceptions]);
  // Only a real date of the series can be changed on its own.
  const canPickScope = repeating && occurrence !== null;

  const [scope, setScope] = useState<Scope>("this");
  const onlyThisOne = canPickScope && scope === "this";

  const [draft, setDraft] = useState<Draft>(() => draftFrom(item, occurrence, defaults, todayDate));
  const [touched, setTouched] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Data loads a moment after the form appears: fill in what arrived, unless
  // the person has already started typing.
  useEffect(() => {
    if (touched) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync the untouched form with loaded data
    setDraft(draftFrom(item, occurrence, defaults, todayDate));
  }, [item, occurrence, defaults, todayDate, touched]);

  // This page is kept in the background after leaving it: start clean next time.
  useLayoutEffect(
    () => () => {
      setTouched(false);
      setErrors({});
      setScope("this");
      setConfirmDelete(false);
    },
    [],
  );

  useEffect(() => {
    if (!confirmDelete) return;
    const t = setTimeout(() => setConfirmDelete(false), 4000);
    return () => clearTimeout(t);
  }, [confirmDelete]);

  const projectOptions = useMemo(
    () =>
      (projects ?? [])
        .filter((p) => p.status === "active" || p.id === item?.project_id || p.id === defaults.projectId)
        .sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" })),
    [projects, item?.project_id, defaults.projectId],
  );

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setTouched(true);
    setDraft((d) => {
      const next = { ...d, [key]: value };
      // A question starts its "waiting" count today.
      if (key === "kind" && value === "question" && !d.askedOn) next.askedOn = todayDate;
      return next;
    });
    setErrors((e) => {
      if (!(key in e) && !e.save) return e;
      const next = { ...e };
      delete next[key as keyof Errors];
      delete next.save;
      return next;
    });
  };

  const isQuestion = draft.kind === "question";
  const showGear = GEAR_KINDS.includes(draft.kind) || draft.gear.trim() !== "";

  function validate() {
    const next: Errors = {};
    if (!draft.title.trim()) next.title = "Say what it is.";
    if (draft.date && !isValidDate(draft.date)) next.date = "Pick a date.";
    else if (!draft.date && !isQuestion) next.date = "Pick a date.";
    if (!onlyThisOne) {
      if (draft.endDate) {
        if (!isValidDate(draft.endDate)) next.endDate = "Pick a date.";
        else if (!draft.date || draft.endDate < draft.date) next.endDate = "The end can't be before the start.";
      }
      if (draft.repeat !== "none" && draft.until) {
        if (!isValidDate(draft.until)) next.until = "Pick a date.";
        else if (draft.date && draft.until < draft.date) next.until = "Pick a date after the first one.";
      }
      if (draft.repeat !== "none" && !draft.date) next.date = "A repeating date needs a first date.";
      if (draft.askedOn && !isValidDate(draft.askedOn)) next.askedOn = "Pick a date.";
    }
    return next;
  }

  function fields(): ItemInput {
    const hasDate = Boolean(draft.date);
    return {
      title: draft.title,
      kind: draft.kind,
      project_id: draft.projectId || null,
      date: draft.date || null,
      end_date: hasDate && draft.endDate && draft.endDate !== draft.date ? draft.endDate : null,
      time_label: text(draft.time),
      note: text(draft.note),
      gear: draft.gear
        .split("\n")
        .map((g) => g.trim())
        .filter(Boolean),
      asked_on: isQuestion ? draft.askedOn || todayDate : null,
      repeat_rule: hasDate && !isQuestion ? draft.repeat : "none",
      repeat_until: hasDate && !isQuestion && draft.repeat !== "none" ? draft.until || null : null,
    };
  }

  function leave(projectId: string | null) {
    // Start fresh next time this page is opened.
    setTouched(false);
    setScope("this");
    setDraft(draftFrom(null, null, { projectId: null, kind: null, date: null }, todayDate));
    router.push(projectId ? `/projects/${projectId}` : "/board");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const input = fields();
      if (!item) {
        await actions.createItem(input);
      } else if (onlyThisOne && occurrence) {
        // Store only what differs from the rest of the series.
        const changes: OccurrenceChanges = {};
        const title = draft.title.trim();
        if (title !== item.title) changes.title = title;
        if (draft.date !== occurrence.occurrenceDate) changes.date = draft.date;
        if (input.time_label !== item.time_label) changes.time_label = input.time_label;
        if (input.note !== item.note) changes.note = input.note;
        await actions.editOccurrence(item, occurrence.occurrenceDate!, changes);
      } else if (canPickScope && occurrence) {
        await actions.editFuture(item, occurrence.occurrenceDate!, input);
      } else {
        await actions.updateItem(item.id, input);
      }
      leave(input.project_id ?? null);
    } catch (e) {
      setErrors({ save: `Couldn't save: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!item) return;
    if (canPickScope && occurrence) {
      if (scope === "this") await actions.skipOccurrence(item, occurrence.occurrenceDate!);
      else await actions.deleteFuture(item, occurrence.occurrenceDate!);
    } else {
      await actions.deleteItem(item.id);
    }
    leave(item.project_id);
  }

  const deleteLabel = !canPickScope
    ? "Delete"
    : scope === "this"
      ? "Delete this one"
      : "Delete this and all future ones";

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      {canPickScope && occurrence && (
        <fieldset className="space-y-2 rounded-xl border border-line bg-surface p-4">
          <legend className="px-1 font-medium">
            This repeats {REPEAT_LABELS[item!.repeat_rule].toLowerCase()}. Change…
          </legend>
          {(
            [
              ["this", `Only ${formatDay(occurrence.occurrenceDate!, todayDate)}`],
              ["future", `${formatDay(occurrence.occurrenceDate!, todayDate)} and all future ones`],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="radio"
                name="scope"
                value={value}
                checked={scope === value}
                onChange={() => {
                  setScope(value);
                  setConfirmDelete(false);
                }}
                className="size-5 accent-[var(--accent-text)]"
              />
              {label}
            </label>
          ))}
        </fieldset>
      )}

      <Field label="What is it?" error={errors.title}>
        {(p) => (
          <input
            {...p}
            className="input"
            value={draft.title}
            onChange={(e) => set("title", e.target.value)}
            autoComplete="off"
            required
          />
        )}
      </Field>

      {!onlyThisOne && (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Type">
            {(p) => (
              <select
                {...p}
                className="input"
                value={draft.kind}
                onChange={(e) => set("kind", e.target.value as ItemKind)}
              >
                {KIND_GROUPS.map((g) => (
                  <optgroup key={g.label} label={g.label}>
                    {g.kinds.map((k) => (
                      <option key={k} value={k}>
                        {KIND_LABELS[k]}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            )}
          </Field>
          <Field label="Project">
            {(p) => (
              <select
                {...p}
                className="input"
                value={draft.projectId}
                onChange={(e) => set("projectId", e.target.value)}
              >
                <option value="">No project</option>
                {projectOptions.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.title}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label={isQuestion ? "Follow up on (optional)" : "Date"}
          error={errors.date}
        >
          {(p) => (
            <input
              {...p}
              type="date"
              className="input"
              value={draft.date}
              onChange={(e) => set("date", e.target.value)}
              required={!isQuestion}
            />
          )}
        </Field>
        {!onlyThisOne && !isQuestion && (
          <Field label="End date (optional)" hint="For things that run over several days." error={errors.endDate}>
            {(p) => (
              <input
                {...p}
                type="date"
                className="input"
                min={draft.date || undefined}
                value={draft.endDate}
                onChange={(e) => set("endDate", e.target.value)}
              />
            )}
          </Field>
        )}
        {isQuestion && !onlyThisOne && (
          <Field label="Asked on" hint="Used to show how long you've been waiting." error={errors.askedOn}>
            {(p) => (
              <input
                {...p}
                type="date"
                className="input"
                value={draft.askedOn}
                onChange={(e) => set("askedOn", e.target.value)}
              />
            )}
          </Field>
        )}
      </div>

      {!isQuestion && (
        <Field label="Time (optional)" hint="Any way you like, e.g. 7pm–10pm, load-in 3pm.">
          {(p) => (
            <input
              {...p}
              className="input"
              value={draft.time}
              onChange={(e) => set("time", e.target.value)}
              autoComplete="off"
            />
          )}
        </Field>
      )}

      {!onlyThisOne && !isQuestion && (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Repeat">
            {(p) => (
              <select
                {...p}
                className="input"
                value={draft.repeat}
                onChange={(e) => set("repeat", e.target.value as RepeatRule)}
              >
                {Object.entries(REPEAT_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </Field>
          {draft.repeat !== "none" && (
            <Field label="Until (optional)" hint="Leave empty to keep repeating." error={errors.until}>
              {(p) => (
                <input
                  {...p}
                  type="date"
                  className="input"
                  min={draft.date || undefined}
                  value={draft.until}
                  onChange={(e) => set("until", e.target.value)}
                />
              )}
            </Field>
          )}
        </div>
      )}

      {!onlyThisOne && showGear && (
        <Field label="Bring (optional)" hint="One thing per line, e.g. in-ear monitors, DI box, set list.">
          {(p) => (
            <textarea
              {...p}
              rows={3}
              className="input py-2"
              value={draft.gear}
              onChange={(e) => set("gear", e.target.value)}
            />
          )}
        </Field>
      )}

      <Field label="Notes (optional)">
        {(p) => (
          <textarea
            {...p}
            rows={3}
            className="input py-2"
            value={draft.note}
            onChange={(e) => set("note", e.target.value)}
          />
        )}
      </Field>

      {onlyThisOne && (
        <p className="text-sm text-muted">
          To change the type, project, repeat or bring list, choose &ldquo;and all future ones&rdquo; above.
        </p>
      )}

      {errors.save && (
        <p role="alert" className="text-overdue">
          {errors.save}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? "Saving…" : item ? "Save changes" : "Add"}
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => router.back()}
        >
          Cancel
        </button>
        {item && (
          <div className="ml-auto">
            <ConfirmDeleteButton
              label={deleteLabel}
              confirmLabel="Tap again to delete"
              armed={confirmDelete}
              onArm={() => setConfirmDelete(true)}
              onConfirm={remove}
            />
          </div>
        )}
      </div>
    </form>
  );
}
