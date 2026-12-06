"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { ItemForm, type ItemFormDefaults } from "@/components/forms/item-form";
import { useProject } from "@/lib/data/provider";
import { ITEM_KINDS, type ItemKind } from "@/lib/data/types";
import { isValidDate } from "@/lib/rules/dates";

/** /dates/new, optionally ?project=<id>, &kind=question, &date=YYYY-MM-DD */
export function NewDate() {
  const params = useSearchParams();
  const projectId = params.get("project");
  const kindParam = params.get("kind");
  const dateParam = params.get("date");
  const project = useProject(projectId ?? "");

  const defaults = useMemo<ItemFormDefaults>(
    () => ({
      projectId,
      kind: ITEM_KINDS.includes(kindParam as ItemKind) ? (kindParam as ItemKind) : null,
      date: isValidDate(dateParam) ? dateParam : null,
    }),
    [projectId, kindParam, dateParam],
  );

  const question = defaults.kind === "question";
  const back = project && !project.deleted_at ? `/projects/${project.id}` : "/board";

  return (
    <div className="space-y-6">
      <Link href={back} className="tap text-sm">
        ← {project && !project.deleted_at ? project.title : "Board"}
      </Link>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        {question ? "Something you're waiting on" : "Add a date"}
      </h1>
      <ItemForm key={`${projectId}|${kindParam}|${dateParam}`} item={null} occurrenceDate={null} defaults={defaults} />
    </div>
  );
}
