"use client";

import { Loading } from "@/components/loading";
import { useRouteId } from "@/lib/hooks/use-route-id";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ItemForm, type ItemFormDefaults } from "@/components/forms/item-form";
import { useItem, useProject, useSyncStatus } from "@/lib/data/provider";
import { isValidDate } from "@/lib/rules/dates";

const NO_DEFAULTS: ItemFormDefaults = { projectId: null, kind: null, date: null };

/** /dates/<id>/edit, with ?occurrence=YYYY-MM-DD for one date of a repeating item. */
export function EditDate() {
  const id = useRouteId();
  const params = useSearchParams();
  const occurrence = params.get("occurrence");
  const item = useItem(id);
  const project = useProject(item?.project_id ?? "");
  const status = useSyncStatus();

  if (item === undefined || (item === null && !status?.loaded)) {
    return <Loading what="the date" />;
  }
  if (item === null || item.deleted_at) {
    return (
      <div className="space-y-3">
        <h1 className="font-heading text-2xl font-semibold">Not found</h1>
        <p className="text-muted">It may have been deleted.</p>
        <Link href="/board">Back to the Board</Link>
      </div>
    );
  }

  const back = project && !project.deleted_at ? `/projects/${project.id}` : "/board";
  return (
    <div className="space-y-6">
      <Link href={back} className="tap text-sm">
        ← {project && !project.deleted_at ? project.title : "Board"}
      </Link>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        {item.kind === "question" ? "Waiting on" : "Edit date"}
      </h1>
      <ItemForm
        key={`${item.id}|${occurrence}`}
        item={item}
        occurrenceDate={isValidDate(occurrence) ? occurrence : null}
        defaults={NO_DEFAULTS}
      />
    </div>
  );
}
