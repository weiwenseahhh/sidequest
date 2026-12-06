import type { Metadata } from "next";

export const metadata: Metadata = { title: "Timeline" };

export default function TimelinePage() {
  return (
    <div className="space-y-4">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">Timeline</h1>
      <p className="text-muted">The Timeline arrives once dates can be added (build steps 3 and 5).</p>
    </div>
  );
}
