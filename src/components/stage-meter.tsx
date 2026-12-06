import type { Project } from "@/lib/data/types";
import { stageInfo } from "@/lib/rules/projects";

/** A segmented bar: stages done and the current one are filled in the client's colour. */
export function StageMeter({
  project,
  color,
}: {
  project: Pick<Project, "stage" | "stages">;
  color: string;
}) {
  const info = stageInfo(project);
  return (
    <div>
      <div className="flex gap-1" aria-hidden="true">
        {project.stages.map((name, i) => (
          <span
            key={`${i}-${name}`}
            className="h-1.5 flex-1 rounded-full"
            style={{
              backgroundColor:
                i <= info.index ? color : "color-mix(in srgb, var(--muted) 25%, transparent)",
            }}
          />
        ))}
      </div>
      <p className="mt-1.5 flex justify-between gap-2 text-sm">
        <span className="truncate font-medium">{info.name}</span>
        <span className="shrink-0 text-muted">{info.label}</span>
      </p>
    </div>
  );
}
