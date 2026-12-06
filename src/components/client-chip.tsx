import type { CSSProperties } from "react";
import type { Client } from "@/lib/data/types";
import { clientColor } from "@/lib/palette";

/** A client's name with a dot and a light wash of their colour. */
export function ClientChip({ client }: { client: Pick<Client, "name" | "color"> }) {
  return (
    <span
      className="inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-sm font-medium"
      style={
        {
          "--chip": clientColor(client.color),
          backgroundColor: "color-mix(in srgb, var(--chip) 14%, transparent)",
        } as CSSProperties
      }
    >
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-[var(--chip)]" />
      <span className="truncate">{client.name}</span>
    </span>
  );
}

export function RoleChip({ role }: { role: string }) {
  return (
    <span className="inline-flex max-w-full items-center rounded-full border border-line px-2 py-0.5 text-sm text-muted">
      <span className="truncate">{role}</span>
    </span>
  );
}
