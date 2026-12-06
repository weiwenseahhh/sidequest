"use client";

import { useMemo } from "react";
import { useItemExceptions, useItems, useProjects } from "../data/provider";
import { boardFigures, buildAgenda } from "../rules/agenda";
import { summarizeProjects, type ProjectSummary } from "../rules/items";
import { sortProjects } from "../rules/projects";
import { useToday } from "./use-today";

/**
 * Every project with what's overdue and what's next, the active ones in
 * Board order, Today and Next 7 days, and the Board's figures. `undefined` while the device's data is still opening.
 */
export function useProjectSummaries() {
  const projects = useProjects();
  const items = useItems();
  const exceptions = useItemExceptions();
  const todayDate = useToday();

  return useMemo(() => {
    if (!projects || !items || !exceptions) return undefined;
    const summaries: Map<string, ProjectSummary> = summarizeProjects(
      projects,
      items,
      exceptions,
      todayDate,
    );
    const activeInOrder = sortProjects(
      projects.filter((p) => p.status === "active"),
      summaries,
    );
    const agenda = buildAgenda(items, exceptions, projects, todayDate);
    const figures = boardFigures(agenda, items, projects, todayDate);
    return { projects, summaries, activeInOrder, agenda, figures, today: todayDate };
  }, [projects, items, exceptions, todayDate]);
}
