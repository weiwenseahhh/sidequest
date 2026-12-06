/**
 * Export: everything as one JSON file (complete, for keeping or moving), or
 * spreadsheets (CSV) of clients, projects and dates (easy to read).
 * Deleted things are left out.
 */
import type {
  Client,
  Item,
  ItemException,
  Profile,
  Project,
  StageTemplateRow,
} from "../data/types";
import { KIND_LABELS, REPEAT_LABELS } from "./items";
import { FEE_TYPE_LABELS, PAYMENT_STATUS_LABELS, moneyInputValue } from "./money";

export type ExportData = {
  profile: Profile | null;
  clients: Client[];
  projects: Project[];
  items: Item[];
  item_exceptions: ItemException[];
  stage_templates: StageTemplateRow[];
};

type Cell = string | number | boolean | null | undefined;

const live = <T extends { deleted_at: string | null }>(rows: T[]) => rows.filter((r) => !r.deleted_at);

/** The complete export, as a JSON string. */
export function exportJson(data: ExportData, exportedAt = new Date().toISOString()) {
  return JSON.stringify(
    {
      app: "Sidequest",
      exported_at: exportedAt,
      profile: data.profile,
      clients: live(data.clients),
      projects: live(data.projects),
      items: live(data.items),
      item_exceptions: live(data.item_exceptions),
      stage_templates: live(data.stage_templates),
    },
    null,
    2,
  );
}

function cell(value: Cell) {
  if (value === null || value === undefined) return "";
  let text = String(value);
  // Stop spreadsheet apps treating text like "=SUM(...)" as a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** A CSV file (with a header row) that Excel, Numbers and Google Sheets open. */
export function toCsv(header: string[], rows: Cell[][]) {
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

const byName = <T extends { name: string }>(a: T, b: T) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

export function clientsCsv(clients: Client[]) {
  return toCsv(
    ["Name", "Contact", "Email", "Phone", "Notes"],
    live(clients)
      .sort(byName)
      .map((c) => [c.name, c.contact_name, c.email, c.phone, c.notes]),
  );
}

export function projectsCsv(projects: Project[], clients: Client[]) {
  const clientName = new Map(clients.map((c) => [c.id, c.name]));
  return toCsv(
    [
      "Project",
      "Client",
      "Role",
      "Status",
      "Stage",
      "Stages",
      "Fee",
      "Currency",
      "Fee type",
      "Payment",
      "Invoice date",
      "Payment terms (days)",
      "Summary",
      "Next step",
      "Links",
      "Notes",
      "Stage notes",
      "Created",
      "Finished",
    ],
    live(projects)
      .sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" }))
      .map((p) => [
        p.title,
        p.client_id ? (clientName.get(p.client_id) ?? "") : "",
        p.role,
        p.status === "done" ? "Finished" : "Active",
        p.stages[p.stage] ?? "",
        p.stages.join(" → "),
        p.fee_amount !== null && p.fee_currency ? moneyInputValue(p.fee_amount, p.fee_currency) : "",
        p.fee_currency,
        FEE_TYPE_LABELS[p.fee_type],
        PAYMENT_STATUS_LABELS[p.payment_status],
        p.invoice_date,
        p.payment_terms_days,
        p.summary,
        p.next_step,
        p.links.map((l) => (l.label ? `${l.label}: ${l.url}` : l.url)).join("\n"),
        p.notes,
        p.stages
          .map((name, i) => ((p.stage_notes ?? [])[i] ? `${name}: ${p.stage_notes[i]}` : ""))
          .filter(Boolean)
          .join("\n"),
        p.created_at.slice(0, 10),
        p.finished_at?.slice(0, 10),
      ]),
  );
}

/** One row per date; a repeating one is a single row that says how it repeats. */
export function datesCsv(items: Item[], projects: Project[], clients: Client[]) {
  const projectById = new Map(projects.map((p) => [p.id, p]));
  const clientName = new Map(clients.map((c) => [c.id, c.name]));
  return toCsv(
    ["Date", "End date", "Time", "What", "Kind", "Project", "Client", "Done", "Repeats", "Repeats until", "Gear", "Note"],
    live(items)
      .sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999") || a.title.localeCompare(b.title))
      .map((i) => {
        const project = i.project_id ? projectById.get(i.project_id) : undefined;
        return [
          i.date,
          i.end_date,
          i.time_label,
          i.title,
          KIND_LABELS[i.kind],
          project?.title,
          project?.client_id ? clientName.get(project.client_id) : "",
          i.status === "done" ? "Yes" : "No",
          i.repeat_rule === "none" ? "" : REPEAT_LABELS[i.repeat_rule],
          i.repeat_until,
          i.gear.join(", "),
          i.note,
        ];
      }),
  );
}
