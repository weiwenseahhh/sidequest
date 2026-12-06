"use client";

import Link from "next/link";
import { ProjectForm } from "@/components/forms/project-form";

export default function NewProjectPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/board" className="tap text-sm">
        ← Board
      </Link>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">New project</h1>
      <ProjectForm project={null} />
    </div>
  );
}
