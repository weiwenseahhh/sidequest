"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ProjectForm } from "@/components/forms/project-form";
import { useProject, useSyncStatus } from "@/lib/data/provider";

export function EditProject() {
  const { id } = useParams<{ id: string }>();
  const project = useProject(id);
  const status = useSyncStatus();

  if (project === undefined || (project === null && !status?.loaded)) {
    return <p className="text-muted">Loading project…</p>;
  }
  if (project === null || project.deleted_at) {
    return (
      <div className="space-y-3">
        <h1 className="font-heading text-2xl font-semibold">Project not found</h1>
        <p className="text-muted">It may have been deleted.</p>
        <Link href="/board">Back to the Board</Link>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <Link href={`/projects/${project.id}`} className="text-sm">
        ← {project.title}
      </Link>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">Edit project</h1>
      <ProjectForm key={project.id} project={project} />
    </div>
  );
}
