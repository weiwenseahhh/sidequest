import { Loading } from "@/components/loading";
import { Suspense } from "react";
import { NewDate } from "./new-date";

export default function NewDatePage() {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<Loading what="the form" />}>
        <NewDate />
      </Suspense>
    </div>
  );
}
