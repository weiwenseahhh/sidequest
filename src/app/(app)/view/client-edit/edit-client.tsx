"use client";

import { Loading } from "@/components/loading";
import { useRouteId } from "@/lib/hooks/use-route-id";
import Link from "next/link";
import { ClientForm } from "@/components/forms/client-form";
import { useClient, useSyncStatus } from "@/lib/data/provider";

export function EditClient() {
  const id = useRouteId();
  const client = useClient(id);
  const status = useSyncStatus();

  if (client === undefined || (client === null && !status?.loaded)) {
    return <Loading what="the client" />;
  }
  if (client === null || client.deleted_at) {
    return (
      <div className="space-y-3">
        <h1 className="font-heading text-2xl font-semibold">Client not found</h1>
        <p className="text-muted">They may have been deleted.</p>
        <Link href="/clients">Back to Clients</Link>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <Link href="/clients" className="tap text-sm">
        ← Clients
      </Link>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">Edit client</h1>
      <ClientForm key={client.id} client={client} />
    </div>
  );
}
