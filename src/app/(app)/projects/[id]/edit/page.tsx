import { Suspense } from "react";
import { EditProject } from "./edit-project";

export default function EditProjectPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<p className="text-muted">Loading project…</p>}>
        <EditProject />
      </Suspense>
    </div>
  );
}
