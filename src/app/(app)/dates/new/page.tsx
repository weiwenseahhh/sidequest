import { Suspense } from "react";
import { NewDate } from "./new-date";

export default function NewDatePage() {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <NewDate />
      </Suspense>
    </div>
  );
}
