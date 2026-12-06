"use client";

import Link from "next/link";
import { useData } from "@/lib/data/provider";
import { countdown, formatDay, type ISODate } from "@/lib/rules/dates";
import { KIND_BADGES, REPEAT_LABELS, isOverdue, isTasky, type Occurrence } from "@/lib/rules/items";

/** Where to change one date (for a repeating item, this particular one). */
export function occurrenceHref(o: Occurrence) {
  const base = `/dates/${o.item.id}/edit`;
  return o.repeating && o.occurrenceDate ? `${base}?occurrence=${o.occurrenceDate}` : base;
}

/** One date in a list: a tick box, what it is, when, and the details. */
export function OccurrenceRow({ occurrence: o, today }: { occurrence: Occurrence; today: ISODate }) {
  const { actions } = useData();
  const overdue = isOverdue(o, today);
  const booking = !isTasky(o.item.kind);
  const when = o.date
    ? o.endDate
      ? `${formatDay(o.date, today)} – ${formatDay(o.endDate, today)}`
      : formatDay(o.date, today)
    : null;

  return (
    <li className="relative flex gap-3 py-3">
      <label className="relative z-10 -m-2 flex size-11 shrink-0 cursor-pointer items-center justify-center">
        <input
          type="checkbox"
          checked={o.done}
          onChange={(e) => void actions.setDone(o.item, o.occurrenceDate, e.target.checked)}
          className="size-5 accent-[var(--accent-text)]"
        />
        <span className="sr-only">
          {o.done ? "Mark as not done: " : "Mark as done: "}
          {o.title}
          {when ? `, ${when}` : ""}
        </span>
      </label>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link
            href={occurrenceHref(o)}
            className={`font-medium text-text after:absolute after:inset-0 after:content-[''] ${o.done ? "text-muted line-through" : ""}`}
          >
            {o.title}
          </Link>
          {booking && (
            <span className="rounded border border-line px-1.5 text-xs text-muted">
              {KIND_BADGES[o.item.kind]}
            </span>
          )}
        </p>
        <p className={`text-sm ${overdue ? "font-medium text-overdue" : "text-muted"}`}>
          {[
            when,
            o.timeLabel,
            o.date && !o.done && (!booking || (o.endDate ?? o.date) >= today)
              ? countdown(o.date, today)
              : null,
            o.repeating ? `↻ ${REPEAT_LABELS[o.item.repeat_rule].toLowerCase()}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {o.item.gear.length > 0 && !o.done && (
          <p className="text-sm">
            <span className="text-muted">Bring: </span>
            {o.item.gear.join(", ")}
          </p>
        )}
        {o.note && <p className="mt-0.5 text-sm whitespace-pre-line">{o.note}</p>}
      </div>
    </li>
  );
}
