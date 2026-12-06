import { ServiceWorker } from "@/components/service-worker";
import { SyncNote } from "@/components/sync-note";
import { TopBar } from "@/components/top-bar";
import { DataProvider } from "@/lib/data/provider";

/** Shared frame for the signed-in screens. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ServiceWorker />
      <TopBar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-6 sm:px-6">
        <DataProvider>
          <SyncNote />
          {children}
        </DataProvider>
      </main>
    </>
  );
}
