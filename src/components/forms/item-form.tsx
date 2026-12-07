"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useData, useItemExceptions, useProjects } from "@/lib/data/provider";
import type { ItemInput } from "@/lib/data/actions";
import type { Item, ItemKind, OccurrenceChanges, RepeatRule } from "@/lib/data/types";
import { useToday } from "@/lib/hooks/use-today";
import { addDays, daysBetween, formatDay, isValidDate } from "@/lib/rules/dates";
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
  /** More dates for the same thing (new dates only), e.g. every night of a run of shows. */
  more: MoreDate[];
};

type MoreDate = { key: string; date: string; time: string };

let moreKey = 0;
const newMoreKey = () => `more-${++moreKey}`;

type Errors = Partial<Record<"title" | "date" | "endDate" | "until" | "askedOn" | "more" | "save", string>>;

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
    more: [],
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
  // A ref, not state: the fill-in below can run a moment after the first
  // keystroke, and must already see that typing has started.
  const touched = useRef(false);
  const setTouched = (value: boolean) => {
    touched.current = value;
  };
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  // Data loads a moment after the form appears: fill in what arrived, unless
  // the person has already started typing.
  useEffect(() => {
    if (touched.current) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync the untouched form with loaded data
    setDraft(draftFrom(item, occurrence, defaults, todayDate));
  }, [item, occurrence, defaults, todayDate]);

  // This page is kept in the background after leaving it: start clean next time.
  useLayoutEffect(
    () => () => {
      setTouched(false);
      setErrors({});
      setScope("this");
      setConfirmDelete(false);
      setNotice(null);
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
    setNotice(null);
    setErrors((e) => {
      if (!(key in e) && !e.save) return e;
      const next = { ...e };
      delete next[key as keyof Errors];
      delete next.save;
      return next;
    });
  };

  const isQuestion = draft.kind === "question";
  // Several dates at once: only when adding, and not for questions or repeats.
  const canAddMore = !item && !isQuestion && draft.repeat === "none";
  const more = canAddMore ? draft.more : [];

  const setMore = (rows: MoreDate[]) => {
    setTouched(true);
    setNotice(null);
    setErrors((e) => {
      if (!e.more && !e.save) return e;
      const next = { ...e };
      delete next.more;
      delete next.save;
      return next;
    });
    setDraft((d) => ({ ...d, more: rows }));
  };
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
      const missing = more.findIndex((r) => !isValidDate(r.date) && (r.date || r.time.trim()));
      if (missing >= 0) next.more = `Pick a date for date ${missing + 2}, or remove it.`;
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
    setNotice(null);
    setScope("this");
    setDraft(draftFrom(null, null, { projectId: null, kind: null, date: null }, todayDate));
    router.push(projectId ? `/projects/${projectId}` : "/board");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const another =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "another";
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const input = fields();
      if (!item) {
        await actions.createItem(input);
        // The other dates: same details, their own date and time.
        const span = input.end_date && input.date ? daysBetween(input.date, input.end_date) : null;
        const extra = more.filter((r) => isValidDate(r.date));
        for (const r of extra) {
          await actions.createItem({
            ...input,
            date: r.date,
            end_date: span !== null ? addDays(r.date, span) : null,
            time_label: text(r.time),
          });
        }
        if (another) {
          // Keep the project, type, time and bring list; clear what changes.
          const count = extra.length + 1;
          setNotice(
            `Added “${input.title.trim()}”${count > 1 ? ` on ${count} dates` : ""}. Add the next one below.`,
          );
          setErrors({});
          setDraft((d) => ({ ...d, title: "", date: "", endDate: "", note: "", more: [] }));
          titleRef.current?.focus();
          return;
        }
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

      {notice && (
        <p role="status" className="rounded-lg border border-line bg-surface px-4 py-3 font-medium">
          ✓ {notice}
        </p>
      )}

      <Field label="What is it?" error={errors.title}>
        {(p) => (
          <input
            {...p}
            ref={titleRef}
            className="input"
            value={draft.title}
            onChange={(e) => set("title", e.target.value)}
            autoComplete="off"
            required
          />
        )}
      </Field>

      {!onlyThisOne && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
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

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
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

      {canAddMore && (
        <MoreDates
          rows={draft.more}
          error={errors.more}
          onChange={setMore}
          newRow={() => ({ key: newMoreKey(), date: "", time: draft.time })}
        />
      )}

      {!onlyThisOne && !isQuestion && more.length === 0 && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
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
          {saving ? "Saving…" : item ? "Save changes" : more.some((r) => r.date) ? `Add ${more.filter((r) => r.date).length + 1} dates` : "Add"}
        </button>
        {!item && (
          <button type="submit" value="another" className="btn-secondary" disabled={saving}>
            Save and add another
          </button>
        )}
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

/** Extra dates for the same thing, each with its own time. */
function MoreDates({
  rows,
  error,
  onChange,
  newRow,
}: {
  rows: MoreDate[];
  error?: string;
  onChange: (rows: MoreDate[]) => void;
  newRow: () => MoreDate;
}) {
  const lastDateRef = useRef<HTMLInputElement>(null);
  const wantFocus = useRef(false);
  useEffect(() => {
    if (!wantFocus.current) return;
    wantFocus.current = false;
    lastDateRef.current?.focus();
  }, [rows.length]);

  const update = (key: string, patch: Partial<MoreDate>) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <div className="space-y-2">
      {rows.length > 0 && (
        <fieldset className="space-y-3 rounded-xl border border-line bg-surface p-4">
          <legend className="px-1 font-medium">Also on</legend>
          {rows.map((r, i) => (
            <div key={r.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
              <label className="space-y-1">
                <span className="block text-sm text-muted">Date {i + 2}</span>
                <input
                  ref={i === rows.length - 1 ? lastDateRef : undefined}
                  type="date"
                  className="input"
                  value={r.date}
                  onChange={(e) => update(r.key, { date: e.target.value })}
                />
              </label>
              <label className="col-start-1 row-start-2 space-y-1 sm:col-start-auto sm:row-start-auto">
                <span className="block text-sm text-muted">Time {i + 2}</span>
                <input
                  className="input"
                  value={r.time}
                  onChange={(e) => update(r.key, { time: e.target.value })}
                  autoComplete="off"
                />
              </label>
              <button
                type="button"
                aria-label={`Remove date ${i + 2}`}
                onClick={() => onChange(rows.filter((x) => x.key !== r.key))}
                className="col-start-2 row-span-2 row-start-1 inline-flex size-11 items-center justify-center self-end rounded-lg border border-line text-muted hover:bg-surface-2 sm:col-start-auto sm:row-span-1 sm:row-start-auto"
              >
                ✕
              </button>
            </div>
          ))}
        </fieldset>
      )}
      {error && <p className="text-sm text-overdue">{error}</p>}
      <button
        type="button"
        className="btn-secondary"
        onClick={() => {
          wantFocus.current = true;
          onChange([...rows, newRow()]);
        }}
      >
        + Add another date
      </button>
      {rows.length === 0 && (
        <p className="text-sm text-muted">For a run of shows or a block of sessions: same details, different dates.</p>
      )}
    </div>
  );
}
