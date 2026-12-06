import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "./logo";
import { SearchBox } from "./search-box";
import { SignOutButton } from "./sign-out-button";
import { TabLinks, TabList } from "./tab-links";

export function TopBar() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-3 pt-1.5 sm:px-6 sm:py-1.5">
        <Link
          href="/board"
          className="flex min-h-11 items-center gap-2 font-heading text-lg font-semibold text-text no-underline"
        >
          <Logo className="size-7" />
          Sidequest
        </Link>
        <nav aria-label="Main" className="order-last w-full sm:order-none sm:w-auto">
          <Suspense fallback={<TabList pathname={null} />}>
            <TabLinks />
          </Suspense>
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <SearchBox />
          <Link href="/dates/new" className="btn-secondary px-3 no-underline">
            <span aria-hidden="true">+</span>
            <span className="sm:hidden">Date</span>
            <span className="hidden sm:inline">Add date</span>
          </Link>
          <Link href="/projects/new" className="btn-primary px-3 no-underline">
            New project
          </Link>
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}
