import type { Metadata } from "next";
import { Suspense } from "react";
import { SignedInCheck } from "@/components/signed-in-check";

export const metadata: Metadata = { title: "Clients" };

export default function ClientsPage() {
  return (
    <div className="space-y-4">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">Clients</h1>
      <Suspense fallback={<p className="text-sm text-muted">Checking your sign-in…</p>}>
        <SignedInCheck />
      </Suspense>
      <p className="text-muted">This screen is coming in a later build step.</p>
    </div>
  );
}
