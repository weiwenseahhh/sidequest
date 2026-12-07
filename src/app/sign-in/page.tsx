import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <Logo className="size-12" />
          <h1 className="font-heading text-3xl font-semibold tracking-tight">Sidequest</h1>
          <p className="text-muted">Every client, deadline and session in one calm place.</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-5 shadow-sm">
          <Suspense fallback={<p className="text-muted">Loading sign-in…</p>}>
            <SignInForm />
          </Suspense>
        </div>
        <p className="mt-6 text-center text-sm">
          <Link href="/privacy" className="tap text-muted">
            Privacy: what&apos;s stored and who can see it
          </Link>
        </p>
      </div>
    </main>
  );
}
