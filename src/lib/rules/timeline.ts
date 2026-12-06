import type { Item, ItemException, Project } from "../data/types";
import { addDays, weekLabel, weekStart, type ISODate } from "./dates";
import { NEXT_DAYS } from "./agenda";
import { LOOKAHEAD_DAYS, byDate, expandOccurrences, isOverdue, type Occurrence } from "./items";

export type TimelineOptions = {
  /** Every future date, not just the next 7 days. */
  all: boolean;
  /** Include ticked-off dates and dates of finished projects. */
  finished: boolean;
};

export type TimelineDay = { date: ISODate; entries: Occurrence[] };
export type TimelineWeek = { monday: ISODate; label: string; days: TimelineDay[] };

/**
 * The Timeline: dates from today on, grouped by week (Monday first) and day.
 * Overdue tasks and things running across today appear on today.
 */
export function buildTimeline(
  items: Item[],
  exceptions: ItemException[],
  projects: Project[],
  todayDate: ISODate,
  options: TimelineOptions,
): TimelineWeek[] {
  const byId = new Map(projects.filter((p) => !p.deleted_at).map((p) => [p.id, p]));
  const usable = items.filter((i) => {
    if (i.deleted_at) return false;
    if (!i.project_id) return true;
    const project = byId.get(i.project_id);
    if (!project) return false;
    return project.status === "active" || options.finished;
  });
  const until = addDays(todayDate, options.all ? LOOKAHEAD_DAYS : NEXT_DAYS);

  const days = new Map<ISODate, { overdue: Occurrence[]; rest: Occurrence[] }>();
  const put = (date: ISODate, o: Occurrence, overdue: boolean) => {
    if (!days.has(date)) days.set(date, { overdue: [], rest: [] });
    days.get(date)![overdue ? "overdue" : "rest"].push(o);
  };

  for (const o of expandOccurrences(usable, exceptions, until)) {
    if (!o.date) continue;
    if (o.done && !options.finished) continue;
    if (isOverdue(o, todayDate)) put(todayDate, o, true);
    else if (o.date >= todayDate) put(o.date, o, false);
    else if ((o.endDate ?? o.date) >= todayDate) put(todayDate, o, false); // running across today
    // Anything else is in the past and not overdue: left off.
  }

  const weeks: TimelineWeek[] = [];
  for (const date of [...days.keys()].sort()) {
    const { overdue, rest } = days.get(date)!;
    const day = { date, entries: [...overdue.sort(byDate), ...rest.sort(byDate)] };
    const monday = weekStart(date);
    const last = weeks[weeks.length - 1];
    if (last && last.monday === monday) last.days.push(day);
    else weeks.push({ monday, label: weekLabel(monday, todayDate), days: [day] });
  }
  return weeks;
}
