import { Loading } from "@/components/loading";
import { Suspense } from "react";
import { EditDate } from "./edit-date";

export default function EditDatePage() {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<Loading what="the date" />}>
        <EditDate />
      </Suspense>
    </div>
  );
}
