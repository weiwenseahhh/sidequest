import { TopBar } from "@/components/top-bar";

/** Shared frame for the signed-in screens (Board, Clients, Timeline). */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TopBar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-6 sm:px-6">{children}</main>
    </>
  );
}
