import { Suspense } from "react";
import { EditDate } from "./edit-date";

export default function EditDatePage() {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <EditDate />
      </Suspense>
    </div>
  );
}
