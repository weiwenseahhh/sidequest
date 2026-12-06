import type { Metadata } from "next";
import { TimelineView } from "./timeline-view";

export const metadata: Metadata = { title: "Timeline" };

export default function TimelinePage() {
  return (
    <div className="space-y-5">
      <TimelineView />
    </div>
  );
}
