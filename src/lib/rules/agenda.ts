import type { Item, ItemException, Project } from "../data/types";
import { addDays, countdown, daysBetween, formatShortDay, type ISODate } from "./dates";
import { KIND_BADGES, byDate, expandOccurrences, isOverdue, isTasky, type Occurrence } from "./items";

export const NEXT_DAYS = 7;

/**
 * Dates that count for Today and Next 7 days: not deleted, and either not
 * linked to a project or linked to an active one (a finished or deleted
 * project's leftover dates don't nag).
 */
function liveItems(items: Item[], projects: Project[]) {
  const active = new Set(
    projects.filter((p) => !p.deleted_at && p.status === "active").map((p) => p.id),
  );
  return items.filter((i) => !i.deleted_at && (!i.project_id || active.has(i.project_id)));
}

export type Agenda = {
  /** Every overdue task (oldest first), then everything due or happening today. */
  today: Occurrence[];
  /** Open dated things from tomorrow to 7 days from today, by date. */
  next: Occurrence[];
};

export function buildAgenda(
  items: Item[],
  exceptions: ItemException[],
  projects: Project[],
  todayDate: ISODate,
): Agenda {
  const open = expandOccurrences(
    liveItems(items, projects),
    exceptions,
    addDays(todayDate, NEXT_DAYS),
  ).filter((o) => !o.done && o.date !== null);

  const today = open
    .filter(
      (o) => isOverdue(o, todayDate) || (o.date! <= todayDate && (o.endDate ?? o.date!) >= todayDate),
    )
    .sort(byDate);
  const last = addDays(todayDate, NEXT_DAYS);
  const next = open.filter((o) => o.date! > todayDate && o.date! <= last).sort(byDate);
  return { today, next };
}

export type Badge = { text: string; red: boolean };

/** The badge on a Today or Next 7 days row. */
export function agendaBadge(o: Occurrence, todayDate: ISODate): Badge {
  if (isOverdue(o, todayDate)) return { text: countdown(o.endDate ?? o.date!, todayDate), red: true };
  const tasky = isTasky(o.item.kind);
  if (o.date! <= todayDate) {
    // Today, or a multi-day thing that is running today.
    if (!tasky) return { text: KIND_BADGES[o.item.kind], red: false };
    const end = o.endDate ?? o.date!;
    return end === todayDate
      ? { text: "due today", red: true }
      : { text: `due ${formatShortDay(end, todayDate)}`, red: false };
  }
  const days = daysBetween(todayDate, o.date!);
  return { text: countdown(o.date!, todayDate), red: tasky && days <= 3 };
}

export type BoardFigures = {
  activeProjects: number;
  clientsWithOpenWork: number;
  overdue: number;
  dueNext7: number;
  waiting: number;
  awaitingPayment: number;
};

/** The six numbers at the top of the Board. */
export function boardFigures(
  agenda: Agenda,
  items: Item[],
  projects: Project[],
  todayDate: ISODate,
): BoardFigures {
  const active = projects.filter((p) => !p.deleted_at && p.status === "active");
  const questions = liveItems(items, projects).filter(
    (i) => i.kind === "question" && i.status !== "done",
  );
  return {
    activeProjects: active.length,
    clientsWithOpenWork: new Set(active.map((p) => p.client_id).filter(Boolean)).size,
    overdue: agenda.today.filter((o) => isOverdue(o, todayDate)).length,
    dueNext7: agenda.next.filter((o) => isTasky(o.item.kind)).length,
    waiting: questions.length,
    awaitingPayment: projects.filter((p) => !p.deleted_at && p.payment_status === "invoiced").length,
  };
}
