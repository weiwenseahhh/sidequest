import { Suspense } from "react";
import { ProjectDetail } from "./project-detail";

export default function ProjectPage() {
  return (
    <Suspense fallback={<p className="text-muted">Loading project…</p>}>
      <ProjectDetail />
    </Suspense>
  );
}
