"use client";

import { Loading } from "@/components/loading";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AgendaRow } from "@/components/board/agenda";
import { useClients, useItemExceptions, useItems, useProjects } from "@/lib/data/provider";
import { useToday } from "@/lib/hooks/use-today";
import { addDays, type ISODate } from "@/lib/rules/dates";
import { buildTimeline, type TimelineOptions } from "@/lib/rules/timeline";

const OPTIONS_KEY = "sidequest:timeline";
const DEFAULTS: TimelineOptions = { all: false, finished: false };

/** The toggles are remembered on this device. */
function useRememberedOptions() {
  const [options, setOptions] = useState<TimelineOptions>(DEFAULTS);
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(OPTIONS_KEY) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from this device's storage
      if (saved) setOptions({ all: Boolean(saved.all), finished: Boolean(saved.finished) });
    } catch {
      // Ignore anything unreadable.
    }
  }, []);
  const change = (patch: Partial<TimelineOptions>) =>
    setOptions((o) => {
      const next = { ...o, ...patch };
      window.localStorage.setItem(OPTIONS_KEY, JSON.stringify(next));
      return next;
    });
  return [options, change] as const;
}

const dayParts = (date: ISODate) => {
  const d = new Date(`${date}T00:00:00Z`);
  const part = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }).format(d);
  return { day: part({ day: "numeric" }), weekday: part({ weekday: "short" }), month: part({ month: "short" }) };
};

export function TimelineView() {
  const items = useItems();
  const exceptions = useItemExceptions();
  const projects = useProjects();
  const clients = useClients();
  const today = useToday();
  const [options, setOptions] = useRememberedOptions();

  const lookup = useMemo(
    () => ({
      projects: new Map((projects ?? []).map((p) => [p.id, p] as const)),
      clients: new Map((clients ?? []).map((c) => [c.id, c] as const)),
    }),
    [projects, clients],
  );
  const weeks = useMemo(
    () =>
      items && exceptions && projects
        ? buildTimeline(items, exceptions, projects, today, options)
        : null,
    [items, exceptions, projects, today, options],
  );

  const toggle = (key: keyof TimelineOptions, label: string) => (
    <button
      type="button"
      aria-pressed={options[key]}
      onClick={() => setOptions({ [key]: !options[key] })}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm font-medium ${
        options[key] ? "border-text bg-text text-bg" : "border-line bg-surface text-text hover:bg-surface-2"
      }`}
    >
      <span aria-hidden="true">{options[key] ? "✓" : "+"}</span>
      {label}
    </button>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">Timeline</h1>
        <div className="flex flex-wrap gap-2">
          {toggle("all", "Show all dates")}
          {toggle("finished", "Show finished")}
        </div>
      </div>
      <p className="text-sm text-muted">
        {options.all ? "Every date from today on." : "Today and the next 7 days."} Overdue tasks are shown on today.
      </p>

      {!weeks ? (
        <Loading what="your dates" />
      ) : weeks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-surface p-6">
          <p className="font-medium">{options.all ? "No dates coming up." : "Nothing in the next 7 days."}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {!options.all && (
              <button type="button" className="btn-secondary" onClick={() => setOptions({ all: true })}>
                Show all dates
              </button>
            )}
            <Link href="/dates/new" className="btn-secondary no-underline">
              + Add date
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {weeks.map((week) => (
            <section key={week.monday} aria-labelledby={`week-${week.monday}`}>
              <h2
                id={`week-${week.monday}`}
                className="border-b border-line py-2 font-heading text-lg font-semibold"
              >
                {week.label}
                <span className="ml-2 text-sm font-normal text-muted">
                  {dayParts(week.monday).day} {dayParts(week.monday).month} –{" "}
                  {dayParts(addDays(week.monday, 6)).day} {dayParts(addDays(week.monday, 6)).month}
                </span>
              </h2>
              <div className="divide-y divide-line">
                {week.days.map((day) => {
                  const parts = dayParts(day.date);
                  const isToday = day.date === today;
                  return (
                    <div
                      key={day.date}
                      aria-label={isToday ? `Today, ${parts.weekday} ${parts.day} ${parts.month}` : `${parts.weekday} ${parts.day} ${parts.month}`}
                      role="group"
                      className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-3 py-3 sm:grid-cols-[5rem_minmax(0,1fr)]"
                    >
                      <div className="pt-1 text-center">
                        <div
                          className={`font-heading text-3xl leading-none font-semibold tabular-nums ${isToday ? "text-accent-text" : ""}`}
                        >
                          {parts.day}
                        </div>
                        <div className="mt-1 text-xs text-muted uppercase">
                          {isToday ? "Today" : parts.weekday}
                          <span className="hidden sm:inline"> · {parts.month}</span>
                        </div>
                      </div>
                      <ul className="divide-y divide-line rounded-xl border border-line bg-surface px-3">
                        {day.entries.map((o) => (
                          <AgendaRow key={o.key} o={o} today={today} lookup={lookup} showDate={o.date! < today} />
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
