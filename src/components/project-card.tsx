import Link from "next/link";
import type { Client, Project } from "@/lib/data/types";
import { clientColor } from "@/lib/palette";
import { countdown, formatShortDay, type ISODate } from "@/lib/rules/dates";
import { keyDateLabel, type ProjectSummary } from "@/lib/rules/items";
import { paymentBadge } from "@/lib/rules/money";
import { ClientChip, RoleChip } from "./client-chip";
import { StageMeter } from "./stage-meter";

const MONEY_CLASSES = {
  quiet: "text-muted tabular-nums",
  todo: "rounded-md border border-accent-text px-2 py-0.5 font-medium text-accent-text",
  owed: "rounded-md bg-surface-2 px-2 py-0.5 font-medium",
  late: "rounded-md bg-overdue px-2 py-0.5 font-semibold text-overdue-ink",
};

const TONE_CLASSES = {
  red: "font-semibold text-overdue",
  grey: "font-medium text-text",
  blue: "font-medium text-[var(--client-0)]",
};

export function ProjectCard({
  project,
  client,
  currency,
  summary,
  today,
}: {
  project: Project;
  client: Client | undefined;
  currency: string;
  summary: ProjectSummary | undefined;
  today: ISODate;
}) {
  const money = paymentBadge(project, currency, today);
  const color = client ? clientColor(client.color) : "var(--muted)";
  const overdue = summary?.overdueCount ?? 0;
  const next = summary?.next ?? null;
  const keyDate = summary?.keyDate ? keyDateLabel(summary.keyDate, today) : null;
  const waiting = summary?.questions.length ?? 0;

  // Something overdue always wins over the manual next step.
  const showManual = project.next_step && overdue === 0;
  const nextLine =
    !showManual && next ? (
      <>
        {next.title}
        {next.date && (
          <span className={overdue > 0 ? "text-overdue" : "text-muted"}>
            {" "}
            · {formatShortDay(next.date, today)} · {countdown(next.date, today)}
          </span>
        )}
      </>
    ) : (
      project.next_step
    );

  const hasFooter = keyDate || waiting > 0 || money;

  return (
    <article className="relative flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 shadow-sm focus-within:ring-2 focus-within:ring-accent-text hover:border-muted">
      {(client || project.role || overdue > 0) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {client && <ClientChip client={client} />}
          {project.role && <RoleChip role={project.role} />}
          {overdue > 0 && (
            <span className="ml-auto rounded-full bg-overdue px-2 py-0.5 text-sm font-semibold text-overdue-ink">
              {overdue} overdue
            </span>
          )}
        </div>
      )}
      <h3 className="font-heading text-lg leading-snug font-semibold">
        {/* The whole card is clickable through this link. */}
        <Link
          href={`/projects/${project.id}`}
          className="text-text outline-none after:absolute after:inset-0 after:content-['']"
        >
          {project.title}
        </Link>
      </h3>
      {project.stages.length > 0 && <StageMeter project={project} color={color} />}
      {nextLine && (
        <p className="text-sm">
          <span className={overdue > 0 ? "font-medium text-overdue" : "text-muted"}>Next: </span>
          {nextLine}
        </p>
      )}
      {hasFooter && (
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line pt-3 text-sm">
          {keyDate && <span className={TONE_CLASSES[keyDate.tone]}>{keyDate.text}</span>}
          {waiting > 0 && <span className="text-muted">{waiting} waiting</span>}
          {money && <span className={`ml-auto ${MONEY_CLASSES[money.tone]}`}>{money.text}</span>}
        </div>
      )}
    </article>
  );
}
