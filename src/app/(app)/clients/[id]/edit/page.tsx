import { Suspense } from "react";
import { EditClient } from "./edit-client";

export default function EditClientPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<p className="text-muted">Loading client…</p>}>
        <EditClient />
      </Suspense>
    </div>
  );
}
