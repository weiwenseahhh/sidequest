import { Loading } from "@/components/loading";
import { Suspense } from "react";
import { EditClient } from "./edit-client";

export default function EditClientPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<Loading what="the client" />}>
        <EditClient />
      </Suspense>
    </div>
  );
}
