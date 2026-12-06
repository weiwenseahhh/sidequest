import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchView } from "./search-view";

export const metadata: Metadata = { title: "Search" };

export default function SearchPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <SearchView />
      </Suspense>
    </div>
  );
}
