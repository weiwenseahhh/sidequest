import type { Metadata } from "next";
import { Suspense } from "react";
import { SignedInCheck } from "@/components/signed-in-check";

export const metadata: Metadata = { title: "Board" };

export default function BoardPage() {
  return (
    <div className="space-y-4">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">Board</h1>
      <Suspense fallback={<p className="text-sm text-muted">Checking your sign-in…</p>}>
        <SignedInCheck />
      </Suspense>
      <div className="rounded-xl border border-dashed border-line bg-surface p-6">
        <p className="font-medium">Your board is empty.</p>
        <p className="text-muted">Projects, clients and dates arrive in the next build step.</p>
      </div>
    </div>
  );
}
