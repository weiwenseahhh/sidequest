import Form from "next/form";
import Link from "next/link";

const SearchIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="8.5" cy="8.5" r="5.5" />
    <path d="m13 13 4.5 4.5" strokeLinecap="round" />
  </svg>
);

/** A search box on wide screens; a search button on narrow ones. */
export function SearchBox() {
  return (
    <>
      <Form action="/search" role="search" className="relative hidden lg:block">
        <label htmlFor="top-search" className="sr-only">
          Search projects, clients and dates
        </label>
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">
          <SearchIcon />
        </span>
        <input
          id="top-search"
          name="q"
          type="search"
          placeholder="Search"
          autoComplete="off"
          className="input w-56 pl-10"
        />
      </Form>
      <Link
        href="/search"
        aria-label="Search"
        className="inline-flex size-11 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-text lg:hidden"
      >
        <SearchIcon />
      </Link>
    </>
  );
}
