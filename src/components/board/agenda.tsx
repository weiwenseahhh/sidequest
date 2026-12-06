"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { useData } from "@/lib/data/provider";
import type { Client, Project } from "@/lib/data/types";
import { clientColor } from "@/lib/palette";
import { agendaBadge, type Agenda } from "@/lib/rules/agenda";
import { countdown, formatDay, type ISODate } from "@/lib/rules/dates";
import type { Occurrence } from "@/lib/rules/items";
import { occurrenceHref } from "../occurrence-row";

export type Lookup = {
  projects: Map<string, Project>;
  clients: Map<string, Client>;
};

/** Today and Next 7 days, side by side on a wide screen. */
export function AgendaPanels({
  agenda,
  today,
  lookup,
}: {
  agenda: Agenda;
  today: ISODate;
  lookup: Lookup;
}) {
  // Next 7 days, grouped by day.
  const days: { date: ISODate; rows: Occurrence[] }[] = [];
  for (const o of agenda.next) {
    const last = days[days.length - 1];
    if (last && last.date === o.date) last.rows.push(o);
    else days.push({ date: o.date!, rows: [o] });
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Panel id="today" title="Today" note={formatDay(today, today)} count={agenda.today.length}>
        {agenda.today.length === 0 ? (
          <Empty>Nothing due or booked today.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {agenda.today.map((o) => (
              <AgendaRow key={o.key} o={o} today={today} lookup={lookup} showDate={o.date! < today} />
            ))}
          </ul>
        )}
      </Panel>
      <Panel id="next" title="Next 7 days" count={agenda.next.length}>
        {days.length === 0 ? (
          <Empty>Nothing in the next 7 days.</Empty>
        ) : (
          <div className="space-y-3">
            {days.map((d) => (
              <section key={d.date} aria-label={formatDay(d.date, today)}>
                <h3 className="text-sm font-semibold text-muted">
                  {formatDay(d.date, today)}
                  <span className="font-normal"> · {countdown(d.date, today)}</span>
                </h3>
                <ul className="divide-y divide-line">
                  {d.rows.map((o) => (
                    <AgendaRow key={o.key} o={o} today={today} lookup={lookup} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

function Panel({
  id,
  title,
  note,
  count,
  children,
}: {
  id: string;
  title: string;
  note?: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-heading`} className="rounded-xl border border-line bg-surface p-4">
      <h2 id={`${id}-heading`} className="flex items-baseline gap-2 font-heading text-lg font-semibold">
        {title}
        {count > 0 && <span className="text-sm font-normal text-muted tabular-nums">{count}</span>}
        {note && <span className="ml-auto text-sm font-normal text-muted">{note}</span>}
      </h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-2 text-muted">{children}</p>;
}

/** One row: tick box, time, what it is, client and project, and a badge. Tapping it opens the project. */
export function AgendaRow({
  o,
  today,
  lookup,
  showDate,
}: {
  o: Occurrence;
  today: ISODate;
  lookup: Lookup;
  showDate?: boolean;
}) {
  const { actions } = useData();
  const project = o.item.project_id ? lookup.projects.get(o.item.project_id) : undefined;
  const client = project?.client_id ? lookup.clients.get(project.client_id) : undefined;
  const badge = o.done ? { text: "done", red: false } : agendaBadge(o, today);
  const href = project ? `/projects/${project.id}` : occurrenceHref(o);
  const when = showDate ? formatDay(o.date!, today) : null;

  return (
    <li className="relative flex items-start gap-3 py-2 hover:bg-surface-2/60">
      <label className="relative z-10 -my-1 -ml-2 flex size-11 shrink-0 cursor-pointer items-center justify-center">
        <input
          type="checkbox"
          checked={o.done}
          onChange={(e) => void actions.setDone(o.item, o.occurrenceDate, e.target.checked)}
          className="size-5 accent-[var(--accent-text)]"
        />
        <span className="sr-only">
          {o.done ? "Mark as not done: " : "Mark as done: "}
          {o.title}
        </span>
      </label>
      <div className="min-w-0 flex-1 pt-1.5">
        <p className="flex items-start justify-between gap-2">
          <Link
            href={href}
            className={`font-medium no-underline after:absolute after:inset-0 after:content-[''] ${
              o.done ? "text-muted line-through" : "text-text"
            }`}
          >
            {o.title}
          </Link>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
              badge.red ? "bg-overdue text-overdue-ink" : "border border-line text-muted"
            }`}
          >
            {badge.text}
          </span>
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted">
          {(when || o.timeLabel) && (
            <span className="tabular-nums">{[when, o.timeLabel].filter(Boolean).join(" · ")}</span>
          )}
          {project ? (
            <span
              className="inline-flex min-w-0 items-center gap-1.5"
              style={{ "--chip": client ? clientColor(client.color) : "var(--muted)" } as CSSProperties}
            >
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-[var(--chip)]" />
              <span className="truncate">
                {client ? `${client.name} · ` : ""}
                {project.title}
              </span>
            </span>
          ) : (
            <span>No project</span>
          )}
        </p>
      </div>
    </li>
  );
}
