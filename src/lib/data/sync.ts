import type { SidequestDB } from "./db";
import { SYNCED_TABLES, type SyncedTable } from "./types";

/**
 * The few Supabase calls the sync needs. Kept small so tests can stand in
 * for Supabase without a network.
 */
export type SyncBackend = {
  upsert(table: SyncedTable, rows: Record<string, unknown>[]): Promise<{ error: string | null }>;
  pullSince(
    table: SyncedTable,
    since: string | null,
    from: number,
    to: number,
  ): Promise<{ rows: Record<string, unknown>[]; error: string | null }>;
};

export type SyncStatus = {
  /** Unsent changes waiting on this device. */
  pending: number;
  /** True while talking to the server. */
  syncing: boolean;
  /** The browser reports no connection. */
  offline: boolean;
  /** The last attempt failed (changes are kept and retried). */
  error: string | null;
  /** This device has loaded the account's data at least once. */
  loaded: boolean;
};

const PAGE = 1000;
/** Re-fetch a little before the last change seen, in case of clock or timing gaps. */
const OVERLAP_MS = 60_000;

function cursorKey(table: SyncedTable) {
  return `cursor:${table}`;
}

/**
 * Keeps the on-device copy and Supabase in step:
 *  1. push: send every change waiting in the outbox (oldest table first);
 *  2. pull: fetch rows changed on the server since the last pull.
 * Last write wins per row. A row with unsent local changes is never
 * overwritten by a pull; the local change is sent instead.
 */
export class SyncEngine {
  private running: Promise<void> | null = null;
  private again = false;
  private pushTimer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;
  private listeners = new Set<() => void>();
  private state: SyncStatus;

  constructor(
    private db: SidequestDB,
    private backend: SyncBackend,
    loadedBefore = false,
  ) {
    this.state = {
      pending: 0,
      syncing: false,
      offline: typeof navigator !== "undefined" ? !navigator.onLine : false,
      error: null,
      loaded: loadedBefore,
    };
  }

  // --- status, for the UI -------------------------------------------------

  getStatus = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private setStatus(patch: Partial<SyncStatus>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  setOffline(offline: boolean) {
    this.setStatus({ offline });
  }

  // --- running --------------------------------------------------------------

  /** Push then pull. Safe to call often: overlapping calls are merged. */
  sync(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = (async () => {
      do {
        this.again = false;
        await this.runOnce();
      } while (this.again);
    })().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  /** Called after each local change: send it shortly (changes made together go together). */
  scheduleSync(delayMs = 300) {
    void this.refreshPending();
    if (this.pushTimer) clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => {
      this.pushTimer = null;
      void this.sync();
    }, delayMs);
  }

  /**
   * Stop: called when leaving the signed-in screens, just before the on-device
   * database is closed. A sync still in progress then ends quietly instead of
   * failing with "database closed".
   */
  dispose() {
    this.disposed = true;
    if (this.pushTimer) clearTimeout(this.pushTimer);
    this.listeners.clear();
  }

  private async refreshPending() {
    try {
      this.setStatus({ pending: await this.db.outbox.count() });
    } catch (e) {
      if (!this.disposed) throw e;
    }
  }

  private async runOnce() {
    this.setStatus({ syncing: true });
    try {
      const pushError = await this.push();
      const pullError = pushError ? null : await this.pull();
      const error = pushError ?? pullError;
      this.setStatus({ error, ...(error ? {} : { loaded: true }) });
      if (!error) await this.db.meta.put({ key: "loaded", value: "1" });
    } catch (e) {
      this.setStatus({ error: e instanceof Error ? e.message : String(e) });
    } finally {
      await this.refreshPending();
      this.setStatus({ syncing: false });
    }
  }

  /** Send waiting changes. Returns an error message, or null if all were sent. */
  async push(): Promise<string | null> {
    const entries = await this.db.outbox.orderBy("seq").toArray();
    if (entries.length === 0) return null;
    const lastSeq = entries[entries.length - 1].seq!;

    for (const table of SYNCED_TABLES) {
      const ids = [...new Set(entries.filter((e) => e.table === table).map((e) => e.rowId))];
      if (ids.length === 0) continue;
      const rows = (await this.db.table(table).bulkGet(ids)).filter(Boolean) as Record<
        string,
        unknown
      >[];
      if (rows.length > 0) {
        // The server sets updated_at itself, so every device agrees on the order of changes.
        const payload = rows.map((row) => {
          const copy = { ...row };
          delete copy.updated_at;
          return copy;
        });
        const { error } = await this.backend.upsert(table, payload);
        if (error) return error;
      }
      // Clear only what was sent; anything changed meanwhile stays queued.
      await this.db.outbox
        .where("seq")
        .belowOrEqual(lastSeq)
        .filter((e) => e.table === table && ids.includes(e.rowId))
        .delete();
    }
    return null;
  }

  /** Fetch rows changed on the server. Returns an error message, or null. */
  async pull(): Promise<string | null> {
    for (const table of SYNCED_TABLES) {
      const cursor = (await this.db.meta.get(cursorKey(table)))?.value ?? null;
      const since = cursor ? new Date(new Date(cursor).getTime() - OVERLAP_MS).toISOString() : null;
      let newest = cursor;

      for (let from = 0; ; from += PAGE) {
        const { rows, error } = await this.backend.pullSince(table, since, from, from + PAGE - 1);
        if (error) return error;

        await this.db.transaction("rw", this.db.table(table), this.db.outbox, async () => {
          for (const row of rows) {
            const id = row.id as string;
            const waiting = await this.db.outbox.where({ table, rowId: id }).count();
            if (waiting === 0) await this.db.table(table).put(row);
            const updated = row.updated_at as string;
            if (!newest || new Date(updated) > new Date(newest)) newest = updated;
          }
        });

        if (rows.length < PAGE) break;
      }
      if (newest && newest !== cursor) await this.db.meta.put({ key: cursorKey(table), value: newest });
    }
    return null;
  }
}
