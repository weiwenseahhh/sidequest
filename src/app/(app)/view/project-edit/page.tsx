import { Loading } from "@/components/loading";
import { Suspense } from "react";
import { EditProject } from "./edit-project";

export default function EditProjectPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<Loading what="the project" />}>
        <EditProject />
      </Suspense>
    </div>
  );
}
