import Link from "next/link";
import type { Client, Project } from "@/lib/data/types";
import { clientColor } from "@/lib/palette";
import { unpaidLabel } from "@/lib/rules/money";
import { ClientChip, RoleChip } from "./client-chip";
import { StageMeter } from "./stage-meter";

export function ProjectCard({
  project,
  client,
  currency,
}: {
  project: Project;
  client: Client | undefined;
  currency: string;
}) {
  const unpaid = unpaidLabel(project, currency);
  const color = client ? clientColor(client.color) : "var(--muted)";

  return (
    <article className="relative flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 shadow-sm focus-within:ring-2 focus-within:ring-accent-text hover:border-muted">
      {(client || project.role) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {client && <ClientChip client={client} />}
          {project.role && <RoleChip role={project.role} />}
        </div>
      )}
      <h3 className="font-heading text-lg leading-snug font-semibold">
        {/* The whole card is clickable through this link. */}
        <Link
          href={`/projects/${project.id}/edit`}
          className="text-text outline-none after:absolute after:inset-0 after:content-['']"
        >
          {project.title}
        </Link>
      </h3>
      {project.stages.length > 0 && <StageMeter project={project} color={color} />}
      {project.next_step && (
        <p className="text-sm">
          <span className="text-muted">Next: </span>
          {project.next_step}
        </p>
      )}
      {unpaid && (
        <div className="mt-auto flex flex-wrap gap-2 border-t border-line pt-3 text-sm">
          <span className="rounded-md bg-surface-2 px-2 py-0.5 font-medium">{unpaid}</span>
        </div>
      )}
    </article>
  );
}
