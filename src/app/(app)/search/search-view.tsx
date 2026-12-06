"use client";

import { Loading } from "@/components/loading";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ClientChip } from "@/components/client-chip";
import { occurrenceHref } from "@/components/occurrence-row";
import { useClients, useItemExceptions, useItems, useProjects } from "@/lib/data/provider";
import { useToday } from "@/lib/hooks/use-today";
import { countdown, formatDay } from "@/lib/rules/dates";
import { KIND_LABELS } from "@/lib/rules/items";
import { RESULTS_PER_GROUP, search } from "@/lib/rules/search";

/** /search?q=… — finds projects, clients and dates on this device, as you type. */
export function SearchView() {
  const params = useSearchParams();
  const router = useRouter();
  const urlQuery = params.get("q") ?? "";
  const [query, setQuery] = useState(urlQuery);

  // A new search from the top bar replaces what's in the box.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- follow the address bar
    setQuery(urlQuery);
  }, [urlQuery]);

  const projects = useProjects();
  const clients = useClients();
  const items = useItems();
  const exceptions = useItemExceptions();
  const today = useToday();

  const results = useMemo(() => {
    if (!projects || !clients || !items || !exceptions || !query.trim()) return null;
    return search(query, { projects, clients, items, exceptions }, today);
  }, [query, projects, clients, items, exceptions, today]);

  const clientById = new Map((clients ?? []).map((c) => [c.id, c]));
  const projectById = new Map((projects ?? []).map((p) => [p.id, p]));
  const count = results ? results.projects.length + results.clients.length + results.dates.length : 0;

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">Search</h1>
      <div role="search">
        <label htmlFor="search-page" className="sr-only">
          Search projects, clients and dates
        </label>
        <input
          id="search-page"
          type="search"
          className="input"
          placeholder="Project, client, date, gear…"
          autoComplete="off"
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            // Keep exactly what's typed (spaces too) so the box and the address match.
            const q = e.target.value;
            router.replace(q.trim() ? `/search?q=${encodeURIComponent(q)}` : "/search", { scroll: false });
          }}
        />
      </div>

      {!query.trim() ? (
        <p className="text-muted">Type part of a project, client, date, note or bring list.</p>
      ) : !results ? (
        <Loading what="your projects and dates" />
      ) : count === 0 ? (
        <p className="text-muted">Nothing found for &ldquo;{query.trim()}&rdquo;.</p>
      ) : (
        <div className="space-y-6" aria-live="polite">
          {results.projects.length > 0 && (
            <Group title="Projects" count={results.projects.length}>
              {results.projects.map((p) => {
                const client = p.client_id ? clientById.get(p.client_id) : undefined;
                return (
                  <li key={p.id}>
                    <Link
                      href={`/projects/${p.id}`}
                      className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-text no-underline hover:bg-surface-2"
                    >
                      <span className="font-medium">{p.title}</span>
                      {client && !client.deleted_at && <ClientChip client={client} />}
                      {p.status === "done" && <span className="text-sm text-muted">Finished</span>}
                    </Link>
                  </li>
                );
              })}
            </Group>
          )}
          {results.clients.length > 0 && (
            <Group title="Clients" count={results.clients.length}>
              {results.clients.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/clients/${c.id}/edit`}
                    className="flex min-h-11 flex-wrap items-center gap-x-3 px-4 py-2.5 text-text no-underline hover:bg-surface-2"
                  >
                    <ClientChip client={c} />
                    {c.contact_name && <span className="text-sm text-muted">{c.contact_name}</span>}
                  </Link>
                </li>
              ))}
            </Group>
          )}
          {results.dates.length > 0 && (
            <Group title="Dates" count={results.dates.length}>
              {results.dates.map((o) => {
                const project = o.item.project_id ? projectById.get(o.item.project_id) : undefined;
                return (
                  <li key={o.key}>
                    <Link
                      href={occurrenceHref(o)}
                      className="block min-h-11 px-4 py-2.5 text-text no-underline hover:bg-surface-2"
                    >
                      <span className={`font-medium ${o.done ? "text-muted line-through" : ""}`}>{o.title}</span>
                      <span className="block text-sm text-muted">
                        {[
                          o.date ? `${formatDay(o.date, today)} · ${countdown(o.date, today)}` : KIND_LABELS[o.item.kind],
                          o.timeLabel,
                          project ? project.title : "No project",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </Group>
          )}
        </div>
      )}
    </div>
  );
}

function Group({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="font-heading text-lg font-semibold">
        {title}{" "}
        <span className="text-sm font-normal text-muted">
          {count}
          {count === RESULTS_PER_GROUP && "+"}
        </span>
      </h2>
      <ul className="mt-1 divide-y divide-line rounded-xl border border-line bg-surface">{children}</ul>
    </section>
  );
}
