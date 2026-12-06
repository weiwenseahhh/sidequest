import { Loading } from "@/components/loading";
import { Suspense } from "react";
import { ProjectDetail } from "./project-detail";

export default function ProjectPage() {
  return (
    <Suspense fallback={<Loading what="the project" />}>
      <ProjectDetail />
    </Suspense>
  );
}
