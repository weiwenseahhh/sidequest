"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/board", label: "Board" },
  { href: "/clients", label: "Clients" },
  { href: "/timeline", label: "Timeline" },
] as const;

export function TabLinks() {
  const pathname = usePathname();
  return (
    <ul className="flex">
      {TABS.map((tab) => {
        const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <li key={tab.href} className="flex-1 sm:flex-none">
            <Link
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center justify-center border-b-2 px-3 font-medium ${
                active
                  ? "border-accent text-text"
                  : "border-transparent text-muted hover:text-text"
              }`}
            >
              {tab.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
