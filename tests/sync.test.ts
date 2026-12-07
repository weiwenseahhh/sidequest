import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DataActions } from "@/lib/data/actions";
import { SidequestDB } from "@/lib/data/db";
import { SyncEngine, type SyncBackend } from "@/lib/data/sync";
import type { SyncedTable } from "@/lib/data/types";

/** A pretend Supabase that keeps rows in memory and stamps updated_at itself. */
class FakeServer implements SyncBackend {
  tables = new Map<SyncedTable, Map<string, Record<string, unknown>>>();
  online = true;
  private clock = Date.parse("2026-12-06T09:00:00Z");

  table(name: SyncedTable) {
    if (!this.tables.has(name)) this.tables.set(name, new Map());
    return this.tables.get(name)!;
  }
  private tick() {
    this.clock += 1000;
    return new Date(this.clock).toISOString();
  }
  async upsert(table: SyncedTable, rows: Record<string, unknown>[]) {
    if (!this.online) return { error: "Failed to fetch" };
    for (const row of rows) {
      expect(row).not.toHaveProperty("updated_at"); // the server sets it
      const existing = this.table(table).get(row.id as string) ?? {};
      this.table(table).set(row.id as string, { ...existing, ...row, updated_at: this.tick() });
    }
    return { error: null };
  }
  async pullSince(table: SyncedTable, since: string | null, from: number, to: number) {
    if (!this.online) return { rows: [], error: "Failed to fetch" };
    const rows = [...this.table(table).values()]
      .filter((r) => !since || (r.updated_at as string) > since)
      .sort((a, b) => (a.updated_at as string).localeCompare(b.updated_at as string))
      .slice(from, to + 1);
    return { rows: rows.map((r) => ({ ...r })), error: null };
  }
  /** A change made on another device. */
  edit(table: SyncedTable, id: string, patch: Record<string, unknown>) {
    const row = this.table(table).get(id)!;
    this.table(table).set(id, { ...row, ...patch, updated_at: this.tick() });
  }
}

let n = 0;
function device(server: FakeServer) {
  const db = new SidequestDB(`test-${++n}`);
  const sync = new SyncEngine(db, server);
  const actions = new DataActions(db, sync, "user-1");
  return { db, sync, actions };
}

describe("sync between the device and the server", () => {
  let server: FakeServer;
  const opened: SidequestDB[] = [];

  beforeEach(() => {
    server = new FakeServer();
  });
  afterEach(async () => {
    for (const db of opened.splice(0)) {
      db.close();
      await db.delete();
    }
  });

  function open() {
    const d = device(server);
    opened.push(d.db);
    return d;
  }

  it("saves on the device straight away, then sends it", async () => {
    const phone = open();
    const client = await phone.actions.createClient({ name: "Studio Nine" });
    const project = await phone.actions.createProject({ title: "Album", client_id: client.id });

    expect(await phone.db.projects.get(project.id)).toMatchObject({ title: "Album" });
    expect(await phone.db.outbox.count()).toBe(2);

    await phone.sync.sync();
    expect(await phone.db.outbox.count()).toBe(0);
    expect(server.table("projects").get(project.id)).toMatchObject({
      title: "Album",
      client_id: client.id,
    });
    expect(phone.sync.getStatus()).toMatchObject({ pending: 0, error: null, loaded: true });
  });

  it("keeps changes made offline and sends them when the connection returns", async () => {
    const phone = open();
    server.online = false;
    const project = await phone.actions.createProject({ title: "Offline gig" });
    await phone.sync.sync();
    expect(phone.sync.getStatus().error).toBeTruthy();
    expect(await phone.db.outbox.count()).toBe(1);
    expect(server.table("projects").size).toBe(0);

    server.online = true;
    await phone.sync.sync();
    expect(await phone.db.outbox.count()).toBe(0);
    expect(server.table("projects").get(project.id)).toMatchObject({ title: "Offline gig" });
  });

  it("brings in changes made on another device", async () => {
    const phone = open();
    const laptop = open();
    const project = await phone.actions.createProject({ title: "Poster" });
    await phone.sync.sync();

    await laptop.sync.sync();
    expect(await laptop.db.projects.get(project.id)).toMatchObject({ title: "Poster" });

    server.edit("projects", project.id, { title: "Poster v2" });
    await phone.sync.sync();
    expect(await phone.db.projects.get(project.id)).toMatchObject({ title: "Poster v2" });
  });

  it("never overwrites an unsent local change with an older server copy", async () => {
    const phone = open();
    const project = await phone.actions.createProject({ title: "Mix" });
    await phone.sync.sync();

    server.online = false;
    await phone.actions.updateProject(project.id, { title: "Mix (final)" });
    server.online = true;
    // Pull alone (as if the push hadn't happened yet).
    await phone.sync.pull();
    expect((await phone.db.projects.get(project.id))?.title).toBe("Mix (final)");

    await phone.sync.sync();
    expect(server.table("projects").get(project.id)?.title).toBe("Mix (final)");
  });

  it("sends deletes as soft deletes, so other devices learn about them", async () => {
    const phone = open();
    const laptop = open();
    const project = await phone.actions.createProject({ title: "Old job" });
    await phone.sync.sync();
    await laptop.sync.sync();

    await phone.actions.deleteProject(project.id);
    await phone.sync.sync();
    await laptop.sync.sync();
    expect((await laptop.db.projects.get(project.id))?.deleted_at).toBeTruthy();
  });

  it("clamps the stage when stages are edited, and records finishing", async () => {
    const phone = open();
    const project = await phone.actions.createProject({ title: "Shoot", stage: 4 });
    const shorter = await phone.actions.updateProject(project.id, { stages: ["Plan", "Shoot"] });
    expect(shorter.stage).toBe(1);

    const done = await phone.actions.setProjectStatus(project.id, "done");
    expect(done.finished_at).toBeTruthy();
    const reopened = await phone.actions.setProjectStatus(project.id, "active");
    expect(reopened.finished_at).toBeNull();
  });

  it("gives new clients different colours automatically", async () => {
    const phone = open();
    const a = await phone.actions.createClient({ name: "A" });
    const b = await phone.actions.createClient({ name: "B" });
    expect(a.color).toBe(0);
    expect(b.color).toBe(1);
  });
});

describe("leaving the signed-in screens", () => {
  it("a sync in progress ends quietly when the device database is closed", async () => {
    let release!: () => void;
    const slow: SyncBackend = {
      upsert: async () => ({ error: null }),
      pullSince: () =>
        new Promise((resolve) => {
          release = () => resolve({ rows: [], error: null });
        }),
    };
    const db = new SidequestDB(`test-${++n}`);
    const sync = new SyncEngine(db, slow);
    const running = sync.sync();
    await new Promise((r) => setTimeout(r, 20)); // now waiting on the server
    sync.dispose();
    db.close();
    release();
    await expect(running).resolves.toBeUndefined();
  });
});
