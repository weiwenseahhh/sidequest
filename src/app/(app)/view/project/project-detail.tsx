"use client";

import { Loading } from "@/components/loading";
import { useRouteId } from "@/lib/hooks/use-route-id";
import Link from "next/link";
import type { ReactNode } from "react";
import { ClientChip, RoleChip } from "@/components/client-chip";
import { OccurrenceRow, occurrenceHref } from "@/components/occurrence-row";
import { celebrate } from "@/components/celebration";
import { MoneyPanel } from "@/components/money-panel";
import { NoteEditor } from "@/components/note-editor";
import { StageStepper } from "@/components/stage-stepper";
import { useClient, useData, useProject, useSyncStatus } from "@/lib/data/provider";
import type { Project } from "@/lib/data/types";
import { useProjectSummaries } from "@/lib/hooks/use-summaries";
import { countdown, formatDay, type ISODate } from "@/lib/rules/dates";
import { isOverdue, waitingDays, type Occurrence, type ProjectSummary } from "@/lib/rules/items";
import { normalizeUrl } from "@/lib/rules/projects";
import { clientColor } from "@/lib/palette";

const DONE_SHOWN = 30;

export function ProjectDetail() {
  const id = useRouteId();
  const project = useProject(id);
  const client = useClient(project?.client_id ?? "");
  const board = useProjectSummaries();
  const status = useSyncStatus();
  const { actions } = useData();

  if (project === undefined || !board || (project === null && !status?.loaded)) {
    return <Loading what="the project" />;
  }
  if (project === null || project.deleted_at) {
    return (
      <div className="space-y-3">
        <h1 className="font-heading text-2xl font-semibold">Project not found</h1>
        <p className="text-muted">It may have been deleted.</p>
        <Link href="/board">Back to the Board</Link>
      </div>
    );
  }

  const summary = board.summaries.get(project.id);
  const today = board.today;
  const color = client && !client.deleted_at ? clientColor(client.color) : "var(--muted)";

  // Previous / next through the Board's active projects, in Board order.
  const order = board.activeInOrder;
  const at = order.findIndex((p) => p.id === project.id);
  const prev = at > 0 ? order[at - 1] : null;
  const next = at >= 0 && at < order.length - 1 ? order[at + 1] : null;

  const finished = project.status === "done";
  // A finished job that hasn't been invoiced: ask for the invoice up top.
  const invoiceDue =
    finished &&
    project.payment_status === "not_invoiced" &&
    (project.fee_amount !== null || project.fee_type !== "fixed");

  return (
    <div className="space-y-6">
      <nav aria-label="Projects" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <Link href="/board" className="tap">← Board</Link>
        {order.length > 1 && at >= 0 && (
          <span className="ml-auto flex items-center gap-3">
            {prev ? (
              <Link href={`/projects/${prev.id}`} title={prev.title} className="tap">
                ‹ Previous
              </Link>
            ) : (
              <span className="text-muted">‹ Previous</span>
            )}
            <span className="text-muted">
              {at + 1} of {order.length}
            </span>
            {next ? (
              <Link href={`/projects/${next.id}`} title={next.title} className="tap">
                Next ›
              </Link>
            ) : (
              <span className="text-muted">Next ›</span>
            )}
          </span>
        )}
      </nav>

      <header className="space-y-2">
        {((client && !client.deleted_at) || project.role || finished) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {client && !client.deleted_at && <ClientChip client={client} />}
            {project.role && <RoleChip role={project.role} />}
            {finished && (
              <span className="rounded-full bg-surface-2 px-2 py-0.5 text-sm font-medium">Finished</span>
            )}
          </div>
        )}
        <h1 className="font-heading text-3xl font-semibold tracking-tight">{project.title}</h1>
        {project.summary && <p className="text-lg text-muted">{project.summary}</p>}
      </header>

      <div className="flex flex-wrap gap-2">
        <Link href={`/dates/new?project=${project.id}`} className="btn-primary no-underline">
          + Add date
        </Link>
        <Link href={`/dates/new?project=${project.id}&kind=question`} className="btn-secondary no-underline">
          + Something I&apos;m waiting on
        </Link>
        <Link href={`/projects/${project.id}/edit`} className="btn-secondary no-underline">
          Edit project
        </Link>
        <button
          type="button"
          className="btn-secondary"
          onClick={async () => {
            await actions.setProjectStatus(project.id, finished ? "active" : "done");
            if (!finished) celebrate(project.title);
          }}
        >
          {finished ? "Reopen" : "Mark finished"}
        </button>
      </div>

      {invoiceDue && <MoneyPanel project={project} prominent />}

      <StageStepper
        key={project.id}
        project={project}
        color={color}
        onMove={(stage) => void actions.setProjectStage(project.id, stage)}
        onSaveNote={(stage, note) => actions.setStageNote(project.id, stage, note)}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <NextStep project={project} summary={summary} today={today} />
          {summary && <DateLists summary={summary} today={today} projectId={project.id} />}
        </div>
        <aside className="space-y-6">
          <WaitingOn questions={summary?.questions ?? []} today={today} projectId={project.id} />
          {!invoiceDue && <MoneyPanel project={project} />}
          <Links project={project} />
          <Panel title="Notes">
            <NoteEditor
              key={project.id}
              text={project.notes ?? ""}
              label="Project notes"
              addLabel="+ Add notes"
              placeholder="Anything about the whole project"
              onSave={(text) => actions.updateProject(project.id, { notes: text || null })}
            />
          </Panel>
        </aside>
      </div>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-4">
      <h2 className="font-heading text-lg font-semibold">{title}</h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function NextStep({
  project,
  summary,
  today,
}: {
  project: Project;
  summary: ProjectSummary | undefined;
  today: ISODate;
}) {
  const nextItem = summary?.next ?? null;
  if (!project.next_step && !nextItem) return null;
  return (
    <section
      aria-labelledby="next-heading"
      className="rounded-xl border-2 border-accent bg-surface p-4"
    >
      <h2 id="next-heading" className="text-sm font-semibold tracking-wide text-muted uppercase">
        Next step
      </h2>
      {project.next_step ? (
        <p className="mt-1 text-lg font-medium">{project.next_step}</p>
      ) : (
        nextItem && <NextItem o={nextItem} today={today} />
      )}
      {project.next_step && nextItem && (
        <p className="mt-2 text-sm text-muted">
          Next date: <NextItem o={nextItem} today={today} inline />
        </p>
      )}
    </section>
  );
}

function NextItem({ o, today, inline }: { o: Occurrence; today: ISODate; inline?: boolean }) {
  const overdue = isOverdue(o, today);
  const when = o.date ? `${formatDay(o.date, today)} · ${countdown(o.date, today)}` : null;
  if (inline) {
    return (
      <>
        <Link href={occurrenceHref(o)}>{o.title}</Link>
        {when && <span className={overdue ? "text-overdue" : ""}> – {when}</span>}
      </>
    );
  }
  return (
    <>
      <p className="mt-1 text-lg font-medium">
        <Link href={occurrenceHref(o)} className="text-text">
          {o.title}
        </Link>
      </p>
      {when && <p className={`text-sm ${overdue ? "font-medium text-overdue" : "text-muted"}`}>{when}</p>}
    </>
  );
}

function DateLists({
  summary,
  today,
  projectId,
}: {
  summary: ProjectSummary;
  today: ISODate;
  projectId: string;
}) {
  const finished = [...summary.done, ...summary.past].sort((a, b) =>
    (b.date ?? "").localeCompare(a.date ?? ""),
  );
  const nothing =
    summary.overdue.length === 0 && summary.upcoming.length === 0 && finished.length === 0;

  if (nothing) {
    return (
      <div className="rounded-xl border border-dashed border-line bg-surface p-5">
        <p className="font-medium">No dates yet.</p>
        <p className="mt-1 text-sm text-muted">
          Add deadlines, sessions, shows and rehearsals so you can see what&apos;s next.
        </p>
        <Link href={`/dates/new?project=${projectId}`} className="btn-secondary mt-3 no-underline">
          + Add date
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {summary.overdue.length > 0 && (
        <section aria-labelledby="overdue-heading">
          <h2 id="overdue-heading" className="font-heading text-lg font-semibold text-overdue">
            Overdue ({summary.overdue.length})
          </h2>
          <ul className="mt-1 divide-y divide-line rounded-xl border border-overdue/40 bg-surface px-4">
            {summary.overdue.map((o) => (
              <OccurrenceRow key={o.key} occurrence={o} today={today} />
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="todo-heading">
        <h2 id="todo-heading" className="font-heading text-lg font-semibold">
          Still to do
        </h2>
        {summary.upcoming.length > 0 ? (
          <ul className="mt-1 divide-y divide-line rounded-xl border border-line bg-surface px-4">
            {summary.upcoming.map((o) => (
              <OccurrenceRow key={o.key} occurrence={o} today={today} />
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-muted">Nothing coming up.</p>
        )}
      </section>

      {finished.length > 0 && (
        <details className="rounded-xl border border-line bg-surface">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 py-2 font-medium">
            Done and past ({finished.length})
          </summary>
          <ul className="divide-y divide-line border-t border-line px-4">
            {finished.slice(0, DONE_SHOWN).map((o) => (
              <OccurrenceRow key={o.key} occurrence={o} today={today} />
            ))}
          </ul>
          {finished.length > DONE_SHOWN && (
            <p className="border-t border-line px-4 py-2 text-sm text-muted">
              Showing the latest {DONE_SHOWN}.
            </p>
          )}
        </details>
      )}
    </div>
  );
}

function WaitingOn({
  questions,
  today,
  projectId,
}: {
  questions: Occurrence[];
  today: ISODate;
  projectId: string;
}) {
  const { actions } = useData();
  return (
    <Panel title="Waiting on">
      {questions.length === 0 ? (
        <p className="text-sm text-muted">Nothing. Add a question you&apos;re waiting on an answer to.</p>
      ) : (
        <ul className="divide-y divide-line">
          {questions.map((o) => {
            const wait = waitingDays(o.item, today);
            return (
              <li key={o.key} className="flex items-start gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <Link href={occurrenceHref(o)} className="font-medium text-text">
                    {o.title}
                  </Link>
                  <p className={`text-sm ${wait.late ? "font-medium text-overdue" : "text-muted"}`}>
                    {wait.label}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-secondary min-h-11 px-3 text-sm"
                  onClick={() => void actions.setDone(o.item, null, true)}
                >
                  Answered
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <Link href={`/dates/new?project=${projectId}&kind=question`} className="tap mt-1 min-w-11 text-sm">
        + Add
      </Link>
    </Panel>
  );
}

function Links({ project }: { project: Project }) {
  // Only ever link to web and email addresses, whatever is stored.
  const links = project.links
    .map((l) => ({ label: l.label, url: normalizeUrl(l.url) }))
    .filter((l): l is { label: string; url: string } => l.url !== null);
  if (links.length === 0) return null;
  return (
    <Panel title="Links">
      <ul className="space-y-1">
        {links.map((l, i) => (
          <li key={`${i}-${l.url}`}>
            <a href={l.url} target="_blank" rel="noopener noreferrer" className="tap break-words">
              {l.label || l.url} ↗
            </a>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
