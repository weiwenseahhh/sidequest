import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "./logo";
import { SearchBox } from "./search-box";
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
          <Link
            href="/settings"
            aria-label="Settings"
            title="Settings"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg px-2 text-muted no-underline hover:bg-surface-2 hover:text-text sm:px-3"
          >
            <GearIcon className="size-5 lg:hidden" />
            <span className="hidden lg:inline">Settings</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function GearIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
