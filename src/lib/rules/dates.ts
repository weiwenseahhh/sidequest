/**
 * Calendar dates as plain "YYYY-MM-DD" text. No times and no time zones, so
 * a deadline on 23 Dec is 23 Dec wherever you are. "Today" is the date on
 * the device's own clock.
 */

export type ISODate = string;

const MS_PER_DAY = 86_400_000;

function toUTC(date: ISODate) {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUTC(ms: number): ISODate {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Today's date on this device. */
export function today(now = new Date()): ISODate {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(date: ISODate, days: number): ISODate {
  return fromUTC(toUTC(date) + days * MS_PER_DAY);
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: ISODate, to: ISODate) {
  return Math.round((toUTC(to) - toUTC(from)) / MS_PER_DAY);
}

/** Same day of the month, n months later; the 31st becomes the month's last day. */
export function addMonths(date: ISODate, months: number): ISODate {
  const [y, m, d] = date.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return fromUTC(target.getTime());
}

export function isValidDate(value: string | null | undefined): value is ISODate {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return fromUTC(toUTC(value)) === value;
}

function formatParts(date: ISODate, todayDate: ISODate, weekday: boolean) {
  const sameYear = date.slice(0, 4) === todayDate.slice(0, 4);
  const parts = new Intl.DateTimeFormat("en-GB", {
    ...(weekday ? { weekday: "short" as const } : {}),
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" as const }),
    timeZone: "UTC",
  }).formatToParts(new Date(toUTC(date)));
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return [get("weekday"), get("day"), get("month"), get("year")].filter(Boolean).join(" ");
}

/** "Tue 23 Dec" (adds the year when it isn't this year). */
export function formatDay(date: ISODate, todayDate: ISODate = today()) {
  return formatParts(date, todayDate, true);
}

/** "23 Dec" (adds the year when it isn't this year). */
export function formatShortDay(date: ISODate, todayDate: ISODate = today()) {
  return formatParts(date, todayDate, false);
}

/** The brief's countdown wording: "today", "tomorrow", "in 4d", "3d overdue". */
export function countdown(date: ISODate, todayDate: ISODate = today()) {
  const days = daysBetween(todayDate, date);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days > 1) return `in ${days}d`;
  return `${-days}d overdue`;
}

/** The Monday of the week a date falls in (weeks start on Monday). */
export function weekStart(date: ISODate): ISODate {
  const day = new Date(toUTC(date)).getUTCDay(); // 0 = Sunday
  return addDays(date, -((day + 6) % 7));
}

/** "This week", "Next week", "Last week" or "Week of 21 Dec". */
export function weekLabel(monday: ISODate, todayDate: ISODate = today()) {
  const weeks = Math.round(daysBetween(weekStart(todayDate), monday) / 7);
  if (weeks === 0) return "This week";
  if (weeks === 1) return "Next week";
  if (weeks === -1) return "Last week";
  return `Week of ${formatShortDay(monday, todayDate)}`;
}
