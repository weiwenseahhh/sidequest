"use client";

import Link from "next/link";
import { ClientForm } from "@/components/forms/client-form";

export default function NewClientPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/clients" className="tap text-sm">
        ← Clients
      </Link>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">New client</h1>
      <ClientForm client={null} />
    </div>
  );
}
