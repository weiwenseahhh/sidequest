import Link from "next/link";
import { Logo } from "./logo";
import { TabLinks } from "./tab-links";

export function TopBar() {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-3 sm:px-6">
        <Link
          href="/board"
          className="flex min-h-11 items-center gap-2 font-heading text-lg font-semibold text-text"
        >
          <Logo className="size-7" />
          Sidequest
        </Link>
        <nav aria-label="Main" className="order-last w-full sm:order-none sm:w-auto">
          <TabLinks />
        </nav>
        <form action="/auth/sign-out" method="post" className="ml-auto">
          <button type="submit" className="min-h-11 rounded-lg px-3 text-muted hover:bg-surface-2 hover:text-text">
            Sign out
          </button>
        </form>
      </div>
    </header>
  );
}
