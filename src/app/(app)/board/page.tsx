import type { Metadata } from "next";
import { Board } from "@/components/board/board";
import { SyncNote } from "@/components/sync-note";

export const metadata: Metadata = { title: "Board" };

export default function BoardPage() {
  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">Board</h1>
      <SyncNote />
      <Board />
    </div>
  );
}
