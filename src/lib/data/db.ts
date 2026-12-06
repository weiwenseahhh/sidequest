import Dexie, { type Table } from "dexie";
import type {
  Client,
  Item,
  ItemException,
  Profile,
  Project,
  StageTemplateRow,
  SyncedTable,
} from "./types";

/** A change saved on the device that hasn't reached the server yet. */
export type OutboxEntry = {
  seq?: number;
  table: SyncedTable;
  rowId: string;
  queuedAt: string;
};

export type MetaEntry = { key: string; value: string };

/**
 * The on-device copy of one person's data (IndexedDB, via Dexie).
 * Each signed-in person gets their own database on the device, and it is
 * wiped when they sign out.
 */
export class SidequestDB extends Dexie {
  profiles!: Table<Profile, string>;
  clients!: Table<Client, string>;
  projects!: Table<Project, string>;
  items!: Table<Item, string>;
  item_exceptions!: Table<ItemException, string>;
  stage_templates!: Table<StageTemplateRow, string>;
  outbox!: Table<OutboxEntry, number>;
  meta!: Table<MetaEntry, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      profiles: "id, user_id",
      clients: "id, updated_at",
      projects: "id, client_id, updated_at",
      outbox: "++seq, [table+rowId]",
      meta: "key",
    });
    // Step 3: dates.
    this.version(2).stores({
      items: "id, project_id, updated_at",
      item_exceptions: "id, item_id, updated_at",
    });
    // Step 6: the person's own stage templates.
    this.version(3).stores({
      stage_templates: "id, updated_at",
    });
  }
}

export function localDbName(userId: string) {
  return `sidequest-${userId}`;
}

/** Remove every Sidequest database on this device (used when signing out). */
export async function deleteAllLocalData() {
  const names = await Dexie.getDatabaseNames().catch(() => [] as string[]);
  await Promise.all(names.filter((n) => n.startsWith("sidequest-")).map((n) => Dexie.delete(n)));
}
