"use client";

import { Loading } from "@/components/loading";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type CSSProperties } from "react";
import { rememberBoardClient } from "@/lib/board-filter";
import { useClients, useData, useProfile, useSyncStatus } from "@/lib/data/provider";
import type { Client, Project } from "@/lib/data/types";
import { useProjectSummaries } from "@/lib/hooks/use-summaries";
import { clientColor } from "@/lib/palette";
import { countdown, formatShortDay, type ISODate } from "@/lib/rules/dates";
import type { ProjectSummary } from "@/lib/rules/items";
import {
  feeText,
  formatTotals,
  moneyLists,
  moneySummary,
  paymentLateDays,
  type MoneySummary,
} from "@/lib/rules/money";

/** The Clients screen: what's owed at the top, then one card per client. */
export function ClientList() {
  const clients = useClients();
  const board = useProjectSummaries();
  const profile = useProfile();
  const status = useSyncStatus();
  const currency = profile?.currency ?? "USD";

  const groups = useMemo(() => {
    if (!clients || !board) return null;
    const live = board.projects.filter((p) => !p.deleted_at);
    const known = new Set(clients.map((c) => c.id));
    const byClient = new Map<string, Project[]>();
    for (const p of live) {
      const key = p.client_id && known.has(p.client_id) ? p.client_id : "";
      if (!byClient.has(key)) byClient.set(key, []);
      byClient.get(key)!.push(p);
    }
    return { live, byClient };
  }, [clients, board]);

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">Clients</h1>
      <Link href="/clients/new" className="btn-secondary no-underline">
        + New client
      </Link>
    </div>
  );

  if (!clients || !board || !groups || (clients.length === 0 && !status?.loaded)) {
    return (
      <div className="space-y-5">
        {header}
        <Loading what="your clients" />
      </div>
    );
  }

  const total = moneySummary(groups.live, currency, board.today);
  const noClient = groups.byClient.get("") ?? [];

  return (
    <div className="space-y-6">
      {header}
      <MoneyTotals summary={total} projects={groups.live} today={board.today} />
      <WhoOwesYou projects={groups.live} clients={clients} currency={currency} today={board.today} />

      {clients.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface p-6 text-muted">
          No clients yet. Add one here, or just type a client&apos;s name when you create a project.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {clients.map((c) => (
            <li key={c.id} className="flex">
              <ClientCard
                client={c}
                projects={groups.byClient.get(c.id) ?? []}
                summaries={board.summaries}
                currency={currency}
                today={board.today}
              />
            </li>
          ))}
          {noClient.length > 0 && (
            <li className="flex">
              <ClientCard
                client={null}
                projects={noClient}
                summaries={board.summaries}
                currency={currency}
                today={board.today}
              />
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

function MoneyTotals({
  summary,
  projects,
  today,
}: {
  summary: MoneySummary;
  projects: Project[];
  today: ISODate;
}) {
  const invoices = projects.filter((p) => p.payment_status === "invoiced").length;
  const toInvoice = projects.filter(
    (p) =>
      p.status === "done" &&
      p.payment_status === "not_invoiced" &&
      (p.fee_amount !== null || p.fee_type !== "fixed"),
  ).length;
  const late = projects.filter((p) => paymentLateDays(p, today)).length;

  return (
    <section aria-label="Unpaid" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-sm text-muted">Owed to you</h2>
        <p className="mt-1 font-heading text-2xl font-semibold tabular-nums">{formatTotals(summary.owed)}</p>
        <p className="mt-1 text-sm text-muted">
          {invoices === 0 ? "No unpaid invoices." : invoices === 1 ? "1 unpaid invoice" : `${invoices} unpaid invoices`}
          {late > 0 && (
            <span className="font-semibold text-overdue">
              {" "}
              · {late} late ({formatTotals(summary.late)})
            </span>
          )}
        </p>
      </div>
      <div className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-sm text-muted">Still to invoice</h2>
        <p className="mt-1 font-heading text-2xl font-semibold tabular-nums">{formatTotals(summary.toInvoice)}</p>
        <p className="mt-1 text-sm text-muted">
          {toInvoice === 0
            ? "Nothing finished waiting for an invoice."
            : toInvoice === 1
              ? "1 finished job"
              : `${toInvoice} finished jobs`}
          {summary.uncounted > 0 &&
            ` · ${summary.uncounted} hourly or day-rate ${summary.uncounted === 1 ? "job" : "jobs"} with no amount, not counted`}
        </p>
      </div>
    </section>
  );
}

/** The Money section: each unpaid invoice and each finished job still to invoice. */
function WhoOwesYou({
  projects,
  clients,
  currency,
  today,
}: {
  projects: Project[];
  clients: Client[];
  currency: string;
  today: ISODate;
}) {
  const { actions } = useData();
  const [paid, setPaid] = useState<Project | null>(null);
  const { unpaid, toInvoice } = moneyLists(projects, today);
  const clientName = new Map(clients.map((c) => [c.id, c.name]));
  if (unpaid.length === 0 && toInvoice.length === 0 && !paid) return null;

  const who = (p: Project) => (p.client_id ? clientName.get(p.client_id) : null) ?? "No client";

  return (
    <section aria-labelledby="money-list-heading" className="space-y-4">
      <h2 id="money-list-heading" className="font-heading text-lg font-semibold">
        Who owes you
      </h2>

      {paid && (
        <p role="status" className="flex flex-wrap items-center gap-x-3 rounded-lg bg-surface-2 px-3 py-2 text-sm">
          <span>
            Marked <strong>{paid.title}</strong> as paid.
          </span>
          <button
            type="button"
            className="min-h-11 font-medium text-accent-text underline"
            onClick={() => {
              void actions.updateProject(paid.id, { payment_status: "invoiced" });
              setPaid(null);
            }}
          >
            Undo
          </button>
        </p>
      )}

      {unpaid.length > 0 && (
        <div className="space-y-1.5">
          <h3 className="text-sm font-semibold text-muted">Unpaid invoices</h3>
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {unpaid.map(({ project: p, due, lateDays }) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                  <Link href={`/projects/${p.id}`} className="font-medium text-text">
                    {p.title}
                  </Link>
                  <p className="text-sm text-muted">
                    {who(p)}
                    {lateDays ? (
                      <span className="font-semibold text-overdue"> · Payment {lateDays}d late</span>
                    ) : due ? (
                      ` · due ${formatShortDay(due, today)}`
                    ) : (
                      " · invoiced"
                    )}
                  </p>
                </div>
                <span className={`mr-auto font-medium tabular-nums sm:mr-0 ${lateDays ? "text-overdue" : ""}`}>
                  {feeText(p, currency) ?? "No amount"}
                </span>
                <button
                  type="button"
                  className="btn-secondary min-h-11 px-3 text-sm"
                  aria-label={`Mark ${p.title} as paid`}
                  onClick={() => {
                    void actions.updateProject(p.id, { payment_status: "paid" });
                    setPaid(p);
                  }}
                >
                  Mark as paid
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {toInvoice.length > 0 && (
        <div className="space-y-1.5">
          <h3 className="text-sm font-semibold text-muted">Finished, still to invoice</h3>
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {toInvoice.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                  <Link href={`/projects/${p.id}`} className="font-medium text-text">
                    {p.title}
                  </Link>
                  <p className="text-sm text-muted">
                    {who(p)}
                    {p.finished_at && ` · finished ${formatShortDay(p.finished_at.slice(0, 10), today)}`}
                  </p>
                </div>
                <span className="mr-auto font-medium tabular-nums sm:mr-0">{feeText(p, currency)}</span>
                <Link href={`/projects/${p.id}`} className="btn-secondary min-h-11 px-3 text-sm no-underline">
                  Record invoice
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function ClientCard({
  client,
  projects,
  summaries,
  currency,
  today,
}: {
  client: Client | null;
  projects: Project[];
  summaries: Map<string, ProjectSummary>;
  currency: string;
  today: ISODate;
}) {
  const router = useRouter();
  const active = projects
    .filter((p) => p.status === "active")
    .sort((a, b) => (summaries.get(a.id)?.nextDate ?? "9999").localeCompare(summaries.get(b.id)?.nextDate ?? "9999"));
  const finished = projects.length - active.length;
  const overdue = active.reduce((n, p) => n + (summaries.get(p.id)?.overdueCount ?? 0), 0);
  const money = moneySummary(projects, currency, today);
  const color = client ? clientColor(client.color) : "var(--muted)";
  const name = client?.name ?? "No client";

  return (
    <article
      aria-label={name}
      className="flex w-full flex-col gap-3 rounded-xl border border-line border-t-4 bg-surface p-4"
      style={{ "--chip": color, borderTopColor: "var(--chip)" } as CSSProperties}
    >
      <div className="flex items-start justify-between gap-2">
        <h2 className="flex items-center gap-2 font-heading text-lg leading-snug font-semibold">
          <span aria-hidden="true" className="size-3 shrink-0 rounded-full bg-[var(--chip)]" />
          {name}
        </h2>
        {overdue > 0 && (
          <span className="shrink-0 rounded-full bg-overdue px-2 py-0.5 text-sm font-semibold text-overdue-ink">
            {overdue} overdue
          </span>
        )}
      </div>

      <p className="text-sm text-muted">
        {active.length} active · {finished} finished
        {client?.contact_name && ` · ${client.contact_name}`}
      </p>

      {(money.owed.size > 0 || money.toInvoice.size > 0) && (
        <dl className="space-y-0.5 text-sm">
          {money.owed.size > 0 && (
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Unpaid</dt>
              <dd className={`font-medium tabular-nums ${money.lateCount > 0 ? "text-overdue" : ""}`}>
                {formatTotals(money.owed)}
                {money.lateCount > 0 && " · late"}
              </dd>
            </div>
          )}
          {money.toInvoice.size > 0 && (
            <div className="flex justify-between gap-2">
              <dt className="text-muted">To invoice</dt>
              <dd className="font-medium tabular-nums">{formatTotals(money.toInvoice)}</dd>
            </div>
          )}
        </dl>
      )}

      {active.length === 0 && (
        <p className="border-y border-line py-3 text-sm text-muted">No active projects right now.</p>
      )}
      {active.length > 0 && (
        <ul className="divide-y divide-line border-y border-line text-sm">
          {active.map((p) => {
            const s = summaries.get(p.id);
            const next = s?.next;
            const late = paymentLateDays(p, today);
            return (
              <li key={p.id} className="relative flex items-baseline justify-between gap-3 py-3">
                <Link
                  href={`/projects/${p.id}`}
                  className="min-w-0 truncate font-medium text-text after:absolute after:inset-0 after:content-['']"
                >
                  {p.title}
                </Link>
                <span
                  className={`shrink-0 tabular-nums ${(s?.overdueCount ?? 0) > 0 || late ? "font-medium text-overdue" : "text-muted"}`}
                >
                  {late
                    ? `Payment ${late}d late`
                    : next?.date
                      ? `${formatShortDay(next.date, today)} · ${countdown(next.date, today)}`
                      : "Nothing scheduled"}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {client && (
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              rememberBoardClient(client.id);
              router.push("/board");
            }}
          >
            Show on board
          </button>
          <Link href={`/clients/${client.id}/edit`} className="btn-secondary no-underline">
            Edit
          </Link>
        </div>
      )}
    </article>
  );
}
