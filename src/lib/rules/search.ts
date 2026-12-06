import type { Client, Item, ItemException, Project } from "../data/types";
import { addDays, type ISODate } from "./dates";
import { KIND_LABELS, LOOKAHEAD_DAYS, expandOccurrences, type Occurrence } from "./items";

/** Lower case, without accents, so "Cafe" finds "Café". */
export function fold(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/** Every word of the query appears somewhere in the fields. */
export function matches(query: string, fields: (string | null | undefined)[]) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;
  const haystack = fold(fields.filter(Boolean).join(" \n "));
  return words.every((w) => haystack.includes(w));
}

export const RESULTS_PER_GROUP = 20;

export type SearchResults = {
  projects: Project[];
  clients: Client[];
  /** One entry per date: its next open occurrence, else its latest one. */
  dates: Occurrence[];
};

export function search(
  query: string,
  data: {
    projects: Project[];
    clients: Client[];
    items: Item[];
    exceptions: ItemException[];
  },
  todayDate: ISODate,
): SearchResults {
  const clients = data.clients.filter((c) => !c.deleted_at);
  const projects = data.projects.filter((p) => !p.deleted_at);
  const clientName = new Map(clients.map((c) => [c.id, c.name]));
  const projectTitle = new Map(projects.map((p) => [p.id, p.title]));

  const foundClients = clients.filter((c) =>
    matches(query, [c.name, c.contact_name, c.email, c.phone, c.notes]),
  );

  const foundProjects = projects
    .filter((p) =>
      matches(query, [
        p.title,
        p.role,
        p.summary,
        p.next_step,
        p.notes,
        ...(p.stage_notes ?? []),
        p.client_id ? clientName.get(p.client_id) : null,
      ]),
    )
    // Active ones first, then by name.
    .sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || a.title.localeCompare(b.title));

  const foundItems = data.items.filter(
    (i) =>
      !i.deleted_at &&
      (!i.project_id || projectTitle.has(i.project_id)) &&
      matches(query, [i.title, i.note, i.time_label, KIND_LABELS[i.kind], ...i.gear]),
  );
  const until = addDays(todayDate, LOOKAHEAD_DAYS);
  const dates: Occurrence[] = [];
  for (const item of foundItems) {
    const occurrences = expandOccurrences([item], data.exceptions, until);
    if (occurrences.length === 0) continue;
    const next = occurrences.find((o) => !o.done && (o.date === null || (o.endDate ?? o.date) >= todayDate));
    dates.push(next ?? occurrences[occurrences.length - 1]);
  }
  // Upcoming first (soonest first), then past ones (most recent first), then undated.
  const rank = (o: Occurrence) => (o.date === null ? 2 : o.date >= todayDate ? 0 : 1);
  dates.sort((a, b) => {
    const r = rank(a) - rank(b);
    if (r !== 0) return r;
    if (rank(a) === 0) return a.date!.localeCompare(b.date!);
    if (rank(a) === 1) return b.date!.localeCompare(a.date!);
    return a.title.localeCompare(b.title);
  });

  return {
    projects: foundProjects.slice(0, RESULTS_PER_GROUP),
    clients: foundClients.slice(0, RESULTS_PER_GROUP),
    dates: dates.slice(0, RESULTS_PER_GROUP),
  };
}
