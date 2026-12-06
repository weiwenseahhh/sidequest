import type { Client, Project } from "../data/types";
import { CLIENT_COLOR_COUNT } from "../palette";

/** Keep a stage number inside the list: never below 0 or past the last stage. */
export function clampStage(stage: number, stages: string[]) {
  if (stages.length === 0) return 0;
  return Math.max(0, Math.min(Math.trunc(stage) || 0, stages.length - 1));
}

/** "Stage 2 of 5", the current stage's name, and how many segments are filled. */
export function stageInfo(project: Pick<Project, "stage" | "stages">) {
  const total = project.stages.length;
  const index = clampStage(project.stage, project.stages);
  return {
    index,
    total,
    name: project.stages[index] ?? "",
    label: total > 0 ? `Stage ${index + 1} of ${total}` : "No stages",
  };
}

/** Turn the "one stage per line" text box into a clean list. */
export function parseStages(text: string, fallback: string[]) {
  const stages = text
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  return stages.length > 0 ? stages : [...fallback];
}

/**
 * What the Board needs to know about a project's dates. Dates arrive in
 * step 3; until then every project has nothing scheduled.
 */
export type ProjectSchedule = {
  overdueCount: number;
  nextDate: string | null; // YYYY-MM-DD
};

const NOTHING_SCHEDULED: ProjectSchedule = { overdueCount: 0, nextDate: null };

/**
 * Board order: projects with overdue items first, then by next date, then by
 * their own order. Projects with nothing scheduled go last.
 */
export function sortProjects(
  projects: Project[],
  schedules: Map<string, ProjectSchedule> = new Map(),
) {
  const get = (p: Project) => schedules.get(p.id) ?? NOTHING_SCHEDULED;
  return [...projects].sort((a, b) => {
    const sa = get(a);
    const sb = get(b);
    const overdue = Number(sb.overdueCount > 0) - Number(sa.overdueCount > 0);
    if (overdue !== 0) return overdue;
    if (sa.nextDate !== sb.nextDate) {
      if (!sa.nextDate) return 1;
      if (!sb.nextDate) return -1;
      return sa.nextDate < sb.nextDate ? -1 : 1;
    }
    if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
    return a.created_at.localeCompare(b.created_at);
  });
}

/** New projects go to the end of the Board's own order. */
export function nextSortOrder(projects: Pick<Project, "sort_order">[]) {
  return projects.reduce((max, p) => Math.max(max, p.sort_order), 0) + 1;
}

/** The least-used colour among the user's clients (lowest number on a tie). */
export function pickClientColor(clients: Pick<Client, "color" | "deleted_at">[]) {
  const counts = Array.from({ length: CLIENT_COLOR_COUNT }, () => 0);
  for (const c of clients) {
    if (!c.deleted_at && c.color >= 0 && c.color < CLIENT_COLOR_COUNT) counts[c.color] += 1;
  }
  return counts.indexOf(Math.min(...counts));
}

/** Find an existing client by name, ignoring case and extra spaces. */
export function findClientByName<T extends Pick<Client, "name" | "deleted_at">>(
  clients: T[],
  name: string,
) {
  const wanted = name.trim().replace(/\s+/g, " ").toLowerCase();
  if (!wanted) return undefined;
  return clients.find(
    (c) => !c.deleted_at && c.name.trim().replace(/\s+/g, " ").toLowerCase() === wanted,
  );
}

/** "Quests completed this year": projects finished in the given calendar year. */
export function finishedThisYear(projects: Project[], now = new Date()) {
  const year = now.getFullYear();
  return projects.filter(
    (p) => p.status === "done" && p.finished_at && new Date(p.finished_at).getFullYear() === year,
  ).length;
}

/**
 * Tidy a link typed by the user. Adds https:// when it's missing and refuses
 * anything that isn't a web or email link (so a link can never run code).
 */
export function normalizeUrl(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    if (!["http:", "https:", "mailto:"].includes(url.protocol)) return null;
    if ((url.protocol === "http:" || url.protocol === "https:") && !url.hostname.includes(".")) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}
