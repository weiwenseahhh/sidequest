import { TopBar } from "@/components/top-bar";
import { DataProvider } from "@/lib/data/provider";

/** Shared frame for the signed-in screens. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TopBar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-6 sm:px-6">
        <DataProvider>{children}</DataProvider>
      </main>
    </>
  );
}
