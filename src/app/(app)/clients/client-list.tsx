"use client";

import Link from "next/link";
import { ClientChip } from "@/components/client-chip";
import { useClients, useProjects, useSyncStatus } from "@/lib/data/provider";

/** A simple client list for now. The full Clients screen (unpaid totals etc.) comes in step 5. */
export function ClientList() {
  const clients = useClients();
  const projects = useProjects();
  const status = useSyncStatus();

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">Clients</h1>
      <Link href="/clients/new" className="btn-secondary no-underline">
        + New client
      </Link>
    </div>
  );

  if (!clients || !projects || (clients.length === 0 && !status?.loaded)) {
    return (
      <div className="space-y-5">
        {header}
        <p className="text-muted">Loading your clients…</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {header}
      {clients.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface p-6 text-muted">
          No clients yet. Add one here, or just type a client&apos;s name when you create a project.
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {clients.map((c) => {
            const active = projects.filter((p) => p.client_id === c.id && p.status === "active").length;
            return (
              <li key={c.id}>
                <Link
                  href={`/clients/${c.id}/edit`}
                  className="flex min-h-11 items-center justify-between gap-3 px-4 py-3 text-text no-underline hover:bg-surface-2"
                >
                  <ClientChip client={c} />
                  <span className="shrink-0 text-sm text-muted">
                    {active === 1 ? "1 active project" : `${active} active projects`}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
