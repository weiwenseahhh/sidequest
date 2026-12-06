import type { Item, ItemException, ItemKind, Project, RepeatRule } from "../data/types";
import { addDays, addMonths, countdown, daysBetween, formatShortDay, type ISODate } from "./dates";

export const KIND_LABELS: Record<ItemKind, string> = {
  task: "Task",
  deadline: "Deadline",
  target_date: "Target date",
  session: "Studio session",
  show: "Show or gig",
  rehearsal: "Rehearsal",
  meeting: "Meeting",
  lesson: "Lesson",
  event: "Event",
  travel: "Travel",
  question: "Waiting on an answer",
};

/** Short badge text for bookings ("session", "show"). */
export const KIND_BADGES: Record<ItemKind, string> = {
  task: "task",
  deadline: "deadline",
  target_date: "target",
  session: "session",
  show: "show",
  rehearsal: "rehearsal",
  meeting: "meeting",
  lesson: "lesson",
  event: "event",
  travel: "travel",
  question: "question",
};

export const REPEAT_LABELS: Record<RepeatRule, string> = {
  none: "Doesn't repeat",
  weekly: "Every week",
  biweekly: "Every 2 weeks",
  monthly: "Every month",
};

/** Task, deadline and target date can be overdue. Everything else is a booking. */
export const TASKY_KINDS: ItemKind[] = ["task", "deadline", "target_date"];
export const isTasky = (kind: ItemKind) => TASKY_KINDS.includes(kind);

/** Kinds that usually come with a "bring" list. */
export const GEAR_KINDS: ItemKind[] = ["session", "show", "rehearsal", "event", "travel"];

/** One appearance of an item on a date (repeating items have many). */
export type Occurrence = {
  /** Unique per occurrence: item id + the date it would normally fall on. */
  key: string;
  item: Item;
  /** The date this occurrence would normally fall on (identifies it). */
  occurrenceDate: ISODate | null;
  /** The date it actually happens (differs if this one was moved). */
  date: ISODate | null;
  endDate: ISODate | null;
  title: string;
  timeLabel: string | null;
  note: string | null;
  done: boolean;
  repeating: boolean;
};

const MAX_OCCURRENCES = 2000;

/** The dates a repeating item falls on, from its start up to `until` (inclusive). */
export function seriesDates(item: Pick<Item, "date" | "repeat_rule" | "repeat_until">, until: ISODate) {
  if (!item.date) return [];
  if (item.repeat_rule === "none") return item.date <= until ? [item.date] : [];
  const last = item.repeat_until && item.repeat_until < until ? item.repeat_until : until;
  const dates: ISODate[] = [];
  for (let i = 0; dates.length < MAX_OCCURRENCES; i++) {
    const date =
      item.repeat_rule === "monthly"
        ? addMonths(item.date, i)
        : addDays(item.date, i * (item.repeat_rule === "weekly" ? 7 : 14));
    if (date > last) break;
    dates.push(date);
  }
  return dates;
}

/**
 * Every occurrence of the given items up to `until`, with ticks, skips and
 * one-off changes applied. Undated items (questions) appear once with no date.
 */
export function expandOccurrences(
  items: Item[],
  exceptions: ItemException[],
  until: ISODate,
): Occurrence[] {
  const byItem = new Map<string, Map<string, ItemException>>();
  for (const e of exceptions) {
    if (e.deleted_at) continue;
    if (!byItem.has(e.item_id)) byItem.set(e.item_id, new Map());
    byItem.get(e.item_id)!.set(e.occurrence_date, e);
  }

  const out: Occurrence[] = [];
  for (const item of items) {
    if (item.deleted_at) continue;
    if (!item.date) {
      out.push({
        key: `${item.id}:`,
        item,
        occurrenceDate: null,
        date: null,
        endDate: null,
        title: item.title,
        timeLabel: item.time_label,
        note: item.note,
        done: item.status === "done",
        repeating: false,
      });
      continue;
    }
    const repeating = item.repeat_rule !== "none";
    const span = item.end_date ? daysBetween(item.date, item.end_date) : null;
    const exceptionsForItem = byItem.get(item.id);
    for (const occurrenceDate of seriesDates(item, until)) {
      const ex = repeating ? exceptionsForItem?.get(occurrenceDate) : undefined;
      if (ex?.status === "skipped") continue;
      const date = ex?.changes.date ?? occurrenceDate;
      out.push({
        key: `${item.id}:${occurrenceDate}`,
        item,
        occurrenceDate,
        date,
        endDate: span !== null ? addDays(date, span) : null,
        title: ex?.changes.title ?? item.title,
        timeLabel: ex?.changes.time_label !== undefined ? ex.changes.time_label : item.time_label,
        note: ex?.changes.note !== undefined ? ex.changes.note : item.note,
        done: repeating ? ex?.status === "done" : item.status === "done",
        repeating,
      });
    }
  }
  return out;
}

/** Overdue: a tasky occurrence that isn't done and whose date has passed. Bookings never are. */
export function isOverdue(o: Occurrence, todayDate: ISODate) {
  return isTasky(o.item.kind) && !o.done && o.date !== null && (o.endDate ?? o.date) < todayDate;
}

/** Still ahead (or happening today, or running across today). */
export function isUpcoming(o: Occurrence, todayDate: ISODate) {
  return !o.done && o.date !== null && (o.endDate ?? o.date) >= todayDate;
}

export const byDate = (a: Occurrence, b: Occurrence) =>
  (a.date ?? "").localeCompare(b.date ?? "") || a.title.localeCompare(b.title);

/** How far ahead to look when working out what's next. */
export const LOOKAHEAD_DAYS = 400;

export type ProjectSummary = {
  overdue: Occurrence[];
  /** Open dated things from today on; for repeating items only the next one. */
  upcoming: Occurrence[];
  done: Occurrence[];
  /** Bookings whose date has passed without being ticked (never overdue). */
  past: Occurrence[];
  questions: Occurrence[];
  /** The brief's "next item": oldest overdue, else first tasky within 14 days, else next upcoming. */
  next: Occurrence | null;
  /** The next deadline or show, for the card footer. */
  keyDate: Occurrence | null;
  overdueCount: number;
  nextDate: ISODate | null;
};

/** Everything about one project's dates, worked out for a given "today". */
export function summarizeProject(occurrences: Occurrence[], todayDate: ISODate): ProjectSummary {
  const dated = occurrences.filter((o) => o.item.kind !== "question");
  const overdue = dated.filter((o) => isOverdue(o, todayDate)).sort(byDate);

  const upcomingAll = dated.filter((o) => isUpcoming(o, todayDate)).sort(byDate);
  const seen = new Set<string>();
  const upcoming = upcomingAll.filter((o) => {
    if (!o.repeating) return true;
    if (seen.has(o.item.id)) return false;
    seen.add(o.item.id);
    return true;
  });

  const done = dated
    .filter((o) => o.done)
    .sort((a, b) => byDate(b, a));

  const past = dated
    .filter((o) => !o.done && !isTasky(o.item.kind) && !isUpcoming(o, todayDate))
    .sort((a, b) => byDate(b, a));

  const questions = occurrences
    .filter((o) => o.item.kind === "question" && !o.done)
    .sort((a, b) => (a.item.asked_on ?? "").localeCompare(b.item.asked_on ?? ""));

  const soonTasky = upcoming.find(
    (o) => isTasky(o.item.kind) && daysBetween(todayDate, o.date!) <= 14,
  );
  const next = overdue[0] ?? soonTasky ?? upcoming[0] ?? null;
  const keyDate =
    upcoming.find((o) => o.item.kind === "deadline" || o.item.kind === "show") ?? null;

  return {
    overdue,
    upcoming,
    done,
    past,
    questions,
    next,
    keyDate,
    overdueCount: overdue.length,
    nextDate: next?.date ?? null,
  };
}

/** Summaries for every project, keyed by project id. */
export function summarizeProjects(
  projects: Project[],
  items: Item[],
  exceptions: ItemException[],
  todayDate: ISODate,
) {
  const occurrences = expandOccurrences(
    items.filter((i) => i.project_id),
    exceptions,
    addDays(todayDate, LOOKAHEAD_DAYS),
  );
  const byProject = new Map<string, Occurrence[]>();
  for (const o of occurrences) {
    const id = o.item.project_id!;
    if (!byProject.has(id)) byProject.set(id, []);
    byProject.get(id)!.push(o);
  }
  return new Map(projects.map((p) => [p.id, summarizeProject(byProject.get(p.id) ?? [], todayDate)]));
}

/** Card footer: "Due 23 Dec · in 17d" (or "Show …"), and how urgent it looks. */
export function keyDateLabel(o: Occurrence, todayDate: ISODate) {
  const verb = o.item.kind === "show" ? "Show" : "Due";
  const days = daysBetween(todayDate, o.date!);
  const tone: "red" | "grey" | "blue" = days <= 3 ? "red" : days <= 7 ? "grey" : "blue";
  return { text: `${verb} ${formatShortDay(o.date!, todayDate)} · ${countdown(o.date!, todayDate)}`, tone };
}

/** "waiting 9 days" for a question, and whether it's been more than 7 days. */
export function waitingDays(item: Pick<Item, "asked_on" | "created_at">, todayDate: ISODate) {
  const asked = item.asked_on ?? item.created_at.slice(0, 10);
  const days = Math.max(0, daysBetween(asked, todayDate));
  return { days, label: days === 0 ? "asked today" : days === 1 ? "waiting 1 day" : `waiting ${days} days`, late: days > 7 };
}
