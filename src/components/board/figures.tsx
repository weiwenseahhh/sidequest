import type { BoardFigures } from "@/lib/rules/agenda";

/** The Board's summary numbers: label above, number below. Only "Overdue" ever turns red. */
export function Figures({ figures }: { figures: BoardFigures }) {
  const tiles: { label: string; value: number; red?: boolean }[] = [
    { label: "Active projects", value: figures.activeProjects },
    { label: "Clients with open work", value: figures.clientsWithOpenWork },
    { label: "Overdue", value: figures.overdue, red: figures.overdue > 0 },
    { label: "Due in the next 7 days", value: figures.dueNext7 },
    { label: "Waiting on an answer", value: figures.waiting },
    { label: "Invoices awaiting payment", value: figures.awaitingPayment },
  ];
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {tiles.map((t) => (
        <div
          key={t.label}
          className={`flex flex-col justify-between rounded-xl border bg-surface px-3 py-2.5 ${
            t.red ? "border-overdue/50" : "border-line"
          }`}
        >
          <dt className="text-sm leading-snug text-muted">{t.label}</dt>
          <dd
            className={`font-heading text-2xl font-semibold tabular-nums ${t.red ? "text-overdue" : "text-text"}`}
          >
            {t.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
