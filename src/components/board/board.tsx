"use client";

import { Loading } from "@/components/loading";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ProjectCard } from "@/components/project-card";
import { ALL_CLIENTS, BOARD_FILTER_KEY } from "@/lib/board-filter";
import { AgendaPanels } from "./agenda";
import { Figures } from "./figures";
import { useClients, useData, useProfile, useSyncStatus } from "@/lib/data/provider";
import type { Client } from "@/lib/data/types";
import { clientColor } from "@/lib/palette";
import { useProjectSummaries } from "@/lib/hooks/use-summaries";
import { paymentBadge } from "@/lib/rules/money";
import { finishedThisYear } from "@/lib/rules/projects";

const FILTER_KEY = BOARD_FILTER_KEY;
const ALL = ALL_CLIENTS;

/** The client filter is remembered on this device. */
function useRememberedFilter() {
  const [filter, setFilter] = useState<string>(ALL);
  useEffect(() => {
    const saved = window.localStorage.getItem(FILTER_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from this device's storage
    if (saved) setFilter(saved);
  }, []);
  const choose = (value: string) => {
    setFilter(value);
    window.localStorage.setItem(FILTER_KEY, value);
  };
  return [filter, choose] as const;
}

export function Board() {
  const board = useProjectSummaries();
  const projects = board?.projects;
  const clients = useClients();
  const profile = useProfile();
  const status = useSyncStatus();
  const [filter, setFilter] = useRememberedFilter();
  const router = useRouter();
  const { db } = useData();

  // Someone brand new (nothing set up, nothing added): start with the short setup.
  const firstRun = Boolean(
    status?.loaded &&
      profile &&
      !profile.setup_done &&
      projects?.length === 0 &&
      clients?.length === 0,
  );
  useEffect(() => {
    if (!firstRun) return;
    // This page is kept in the background and can wake up with old values:
    // check the saved profile itself before sending anyone to setup.
    let cancelled = false;
    void db.profiles.toArray().then(([saved]) => {
      if (!cancelled && saved && !saved.setup_done) router.replace("/welcome");
    });
    return () => {
      cancelled = true;
    };
  }, [firstRun, db, router]);

  const clientsById = useMemo(
    () => new Map((clients ?? []).map((c) => [c.id, c] as const)),
    [clients],
  );
  // A remembered client that no longer exists means "All clients".
  const activeFilter = filter !== ALL && clientsById.has(filter) ? filter : ALL;

  const { active, finished } = useMemo(() => {
    const matches = (p: { client_id: string | null }) =>
      activeFilter === ALL || p.client_id === activeFilter;
    return {
      active: (board?.activeInOrder ?? []).filter(matches),
      finished: (projects ?? [])
        .filter(matches)
        .filter((p) => p.status === "done")
        .sort((a, b) => (b.finished_at ?? "").localeCompare(a.finished_at ?? "")),
    };
  }, [board, projects, activeFilter]);

  const lookup = useMemo(
    () => ({
      projects: new Map((projects ?? []).map((p) => [p.id, p] as const)),
      clients: clientsById,
    }),
    [projects, clientsById],
  );

  if (!board || !projects || !clients || firstRun) return <Loading what="your projects" />;
  if (projects.length === 0 && !status?.loaded) {
    return <Loading what="your projects" />;
  }

  const currency = profile?.currency ?? "USD";
  const completed = finishedThisYear(projects);
  const toInvoice = finished.filter((p) => paymentBadge(p, currency, board.today)?.tone === "todo").length;

  const noProjects = (
    <div className="rounded-xl border border-dashed border-line bg-surface p-6 text-center sm:p-10">
      <p className="font-heading text-xl font-semibold">No projects yet.</p>
      <p className="mt-1 text-muted">Start with the job you&apos;re most worried about.</p>
      <Link href="/projects/new" className="btn-primary mt-5 no-underline">
        New project
      </Link>
    </div>
  );
  const hasDates = board.agenda.today.length + board.agenda.next.length > 0;

  // A brand-new board: just the friendly start.
  if (projects.length === 0 && !hasDates) return noProjects;

  return (
    <div className="space-y-6">
      <AgendaPanels agenda={board.agenda} today={board.today} lookup={lookup} />
      {projects.length > 0 && <Figures figures={board.figures} />}
      {projects.length === 0 && noProjects}

      {projects.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-heading text-lg font-semibold">Projects</h2>
          {clients.length > 0 && (
            <ClientFilter clients={clients} value={activeFilter} onChange={setFilter} />
          )}
        </div>
      )}

      {projects.length === 0 ? null : active.length > 0 ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {active.map((p) => (
            <li key={p.id} className="flex">
              <div className="flex w-full flex-col [&>article]:flex-1">
                <ProjectCard
                  project={p}
                  client={p.client_id ? clientsById.get(p.client_id) : undefined}
                  currency={currency}
                  summary={board?.summaries.get(p.id)}
                  today={board!.today}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-line bg-surface p-6 text-muted">
          {activeFilter === ALL
            ? "No active projects. Everything's finished – nice."
            : "No active projects for this client."}
        </p>
      )}

      {finished.length > 0 && (
        <details className="group rounded-xl border border-line bg-surface">
          <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2 font-medium">
            <span>
              Finished ({finished.length})
              {toInvoice > 0 && (
                <span className="ml-2 inline-block rounded-md border border-accent-text px-2 py-0.5 text-sm whitespace-nowrap text-accent-text">
                  {toInvoice} to invoice
                </span>
              )}
            </span>
            <span className="text-sm font-normal text-muted">
              {completed === 1 ? "1 quest" : `${completed} quests`} completed this year
            </span>
          </summary>
          <ul className="grid grid-cols-1 gap-3 border-t border-line p-3 sm:grid-cols-2 lg:grid-cols-3">
            {finished.map((p) => (
              <li key={p.id} className="flex">
                <div className="flex w-full flex-col opacity-80 [&>article]:flex-1">
                  <ProjectCard
                    project={p}
                    client={p.client_id ? clientsById.get(p.client_id) : undefined}
                    currency={currency}
                    summary={board?.summaries.get(p.id)}
                    today={board!.today}
                  />
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function ClientFilter({
  clients,
  value,
  onChange,
}: {
  clients: Client[];
  value: string;
  onChange: (value: string) => void;
}) {
  const button = (id: string, label: string, color?: string) => {
    const selected = value === id;
    return (
      <li key={id} className="shrink-0">
        <button
          type="button"
          aria-pressed={selected}
          onClick={() => onChange(id)}
          className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm font-medium ${
            selected
              ? "border-text bg-text text-bg"
              : "border-line bg-surface text-text hover:bg-surface-2"
          }`}
        >
          {color && (
            <span aria-hidden="true" className="size-2.5 rounded-full" style={{ backgroundColor: color }} />
          )}
          {label}
        </button>
      </li>
    );
  };

  return (
    <nav aria-label="Filter by client">
      <ul className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {button(ALL, "All clients")}
        {clients.map((c) => button(c.id, c.name, clientColor(c.color)))}
      </ul>
    </nav>
  );
}
