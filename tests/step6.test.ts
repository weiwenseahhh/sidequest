import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { DataActions } from "@/lib/data/actions";
import { SidequestDB } from "@/lib/data/db";
import { SyncEngine, type SyncBackend } from "@/lib/data/sync";
import type { Profile, Project, StageTemplateRow, SyncedTable } from "@/lib/data/types";
import { search } from "@/lib/rules/search";
import { clientsCsv, datesCsv, exportJson, projectsCsv, toCsv } from "@/lib/rules/export";
import { matchTemplate, ownTemplates, templateById } from "@/lib/rules/stage-templates";
import { client, item, project } from "./factories";

function template(overrides: Partial<StageTemplateRow> = {}): StageTemplateRow {
  return {
    id: overrides.id ?? crypto.randomUUID(),
    user_id: "u",
    created_at: "x",
    updated_at: "x",
    deleted_at: null,
    name: "Festival FOH",
    field: null,
    stages: ["Advance", "Show"],
    ...overrides,
  };
}

describe("your own stage templates", () => {
  const own = ownTemplates([
    template({ id: "t1", name: "Festival FOH", stages: ["Advance", "Show"] }),
    template({ id: "t2", name: "Gone", deleted_at: "2026-12-01" }),
  ]);

  it("sit next to the built-in ones, without deleted ones", () => {
    expect(own).toEqual([{ id: "t1", name: "Festival FOH", group: "Your own", stages: ["Advance", "Show"] }]);
  });

  it("can be found by id, and built-in ones still can", () => {
    expect(templateById("t1", own)?.name).toBe("Festival FOH");
    expect(templateById("producer", own)?.name).toBe("Producer");
    expect(templateById("t2", own)).toBeUndefined();
    expect(templateById(null, own)).toBeUndefined();
  });

  it("are recognised from a project's stages", () => {
    expect(matchTemplate(["Advance", "Show"], own)?.id).toBe("t1");
    expect(matchTemplate(["Advance", "Show"])).toBeUndefined();
    expect(matchTemplate(["Brief", "In progress", "Client review", "Revisions", "Delivered"], own)?.id).toBe(
      "general",
    );
  });
});

describe("export", () => {
  it("writes CSV that spreadsheets read correctly", () => {
    expect(toCsv(["A", "B"], [["plain", 'with "quotes", and comma'], ["two\nlines", null]])).toBe(
      'A,B\r\nplain,"with ""quotes"", and comma"\r\n"two\nlines",\r\n',
    );
  });

  it("stops text being run as a spreadsheet formula", () => {
    expect(toCsv(["A"], [["=HYPERLINK(1)"], ["+44 20 7946"], ["-"], ["@x"]])).toBe(
      "A\r\n'=HYPERLINK(1)\r\n'+44 20 7946\r\n'-\r\n'@x\r\n",
    );
  });

  const studio = client({ id: "c1", name: "Studio Nine", contact_name: "Ana" });
  const album = project({
    id: "p1",
    title: "Album mix",
    client_id: "c1",
    stages: ["Files received", "First mix", "Delivered"],
    stage_notes: ["", "Bounce stems too"],
    stage: 1,
    fee_amount: 150050,
    fee_currency: "SGD",
    payment_status: "invoiced",
    invoice_date: "2026-12-01",
    links: [{ label: "Drive", url: "https://example.com" }],
    created_at: "2026-11-02T10:00:00Z",
  });
  const deleted = project({ id: "p2", title: "Old", deleted_at: "2026-12-01" });

  it("lists projects with their client, stage and fee", () => {
    const lines = projectsCsv([album, deleted], [studio]).split("\r\n");
    expect(lines[0]).toMatch(/^Project,Client,Role,Status,Stage,Stages,Fee,Currency,/);
    expect(lines[1]).toBe(
      "Album mix,Studio Nine,,Active,First mix,Files received → First mix → Delivered,1500.50,SGD,Fixed fee,Invoiced,2026-12-01,30,,,Drive: https://example.com,,First mix: Bounce stems too,2026-11-02,",
    );
    expect(lines).toHaveLength(3); // header, one project, final line break
  });

  it("lists dates in order with their project and client", () => {
    const csv = datesCsv(
      [
        item({ title: "Mix due", kind: "deadline", date: "2026-12-20", project_id: "p1" }),
        item({ title: "Rehearsal", kind: "rehearsal", date: "2026-12-10", repeat_rule: "weekly", gear: ["IEMs", "Pedals"] }),
        item({ title: "Deleted", date: "2026-12-01", deleted_at: "x" }),
      ],
      [album],
      [studio],
    ).split("\r\n");
    expect(csv[1]).toBe("2026-12-10,,,Rehearsal,Rehearsal,,,No,Every week,,\"IEMs, Pedals\",");
    expect(csv[2]).toBe("2026-12-20,,,Mix due,Deadline,Album mix,Studio Nine,No,,,,");
    expect(csv).toHaveLength(4);
  });

  it("lists clients A–Z", () => {
    const csv = clientsCsv([client({ name: "Zed" }), studio]).split("\r\n");
    expect(csv.slice(1, 3)).toEqual(["Studio Nine,Ana,,,", "Zed,,,,"]);
  });

  it("puts everything that isn't deleted in the full export", () => {
    const json = JSON.parse(
      exportJson(
        {
          profile: null,
          clients: [studio],
          projects: [album, deleted],
          items: [],
          item_exceptions: [],
          stage_templates: [template({ deleted_at: "x" })],
        },
        "2026-12-06T00:00:00Z",
      ),
    );
    expect(json.app).toBe("Sidequest");
    expect(json.exported_at).toBe("2026-12-06T00:00:00Z");
    expect(json.projects.map((p: { id: string }) => p.id)).toEqual(["p1"]);
    expect(json.stage_templates).toEqual([]);
  });
});

/** A pretend server that just keeps what it's sent. */
class Server implements SyncBackend {
  rows = new Map<SyncedTable, Map<string, Record<string, unknown>>>();
  async upsert(table: SyncedTable, rows: Record<string, unknown>[]) {
    if (!this.rows.has(table)) this.rows.set(table, new Map());
    for (const r of rows) this.rows.get(table)!.set(r.id as string, r);
    return { error: null };
  }
  async pullSince() {
    return { rows: [], error: null };
  }
}

describe("settings and templates are saved and synced", () => {
  const opened: SidequestDB[] = [];
  let n = 0;
  afterEach(async () => {
    for (const db of opened.splice(0)) {
      db.close();
      await db.delete();
    }
  });
  function open() {
    const server = new Server();
    const db = new SidequestDB(`step6-${++n}`);
    opened.push(db);
    const sync = new SyncEngine(db, server);
    return { db, server, sync, actions: new DataActions(db, sync, "user-1") };
  }

  const profile: Profile = {
    id: "prof",
    user_id: "user-1",
    created_at: "x",
    updated_at: "x",
    deleted_at: null,
    display_name: null,
    currency: "USD",
    time_zone: "UTC",
    field: null,
    morning_email_enabled: false,
    morning_email_time: "07:30:00",
    setup_done: false,
  };

  it("won't change settings before they've arrived from the server", async () => {
    const { actions } = open();
    await expect(actions.updateProfile({ currency: "SGD" })).rejects.toThrow(/haven't loaded/);
  });

  it("changes settings and sends them", async () => {
    const { db, server, sync, actions } = open();
    await db.profiles.put(profile);
    await actions.updateProfile({ currency: "SGD", field: "producer", setup_done: true });
    expect(await db.profiles.get("prof")).toMatchObject({ currency: "SGD", field: "producer", setup_done: true });
    await sync.sync();
    expect(server.rows.get("profiles")?.get("prof")).toMatchObject({ currency: "SGD", setup_done: true });
  });

  it("creates, changes and deletes templates", async () => {
    const { db, server, sync, actions } = open();
    const t = await actions.createTemplate({ name: "  Festival FOH ", stages: [" Advance", "", "Show "] });
    expect(t).toMatchObject({ name: "Festival FOH", stages: ["Advance", "Show"], user_id: "user-1" });

    await actions.updateTemplate(t.id, { stages: ["Advance", "Line check", "Show"] });
    expect((await db.stage_templates.get(t.id))?.stages).toEqual(["Advance", "Line check", "Show"]);

    await actions.deleteTemplate(t.id);
    expect((await db.stage_templates.get(t.id))?.deleted_at).toBeTruthy();

    await sync.sync();
    expect(server.rows.get("stage_templates")?.get(t.id)).toMatchObject({ name: "Festival FOH" });
  });

  it("refuses a template with no stages", async () => {
    const { actions } = open();
    await expect(actions.createTemplate({ name: "Empty", stages: [" ", ""] })).rejects.toThrow(/at least one stage/);
  });
});

describe("stage notes", () => {
  const opened: SidequestDB[] = [];
  let n = 0;
  afterEach(async () => {
    for (const db of opened.splice(0)) {
      db.close();
      await db.delete();
    }
  });
  function open() {
    const db = new SidequestDB(`notes-${++n}`);
    opened.push(db);
    const sync = new SyncEngine(db, new Server());
    return { db, actions: new DataActions(db, sync, "user-1") };
  }

  it("starts with an empty note for every stage", async () => {
    const { actions } = open();
    const p = await actions.createProject({ title: "Tour", stages: ["Advance", "Show", "Load-out"] });
    expect(p.stage_notes).toEqual(["", "", ""]);
  });

  it("saves a note on one stage and clears it again", async () => {
    const { db, actions } = open();
    const p = await actions.createProject({ title: "Tour", stages: ["Advance", "Show"] });
    await actions.setStageNote(p.id, 1, "  Bring spare XLRs \n");
    expect((await db.projects.get(p.id))?.stage_notes).toEqual(["", "Bring spare XLRs"]);
    await actions.setStageNote(p.id, 1, "");
    expect((await db.projects.get(p.id))?.stage_notes).toEqual(["", ""]);
    await expect(actions.setStageNote(p.id, 5, "x")).rejects.toThrow(/stage no longer exists/);
  });

  it("copes with projects saved before stage notes existed", async () => {
    const { db, actions } = open();
    const p = await actions.createProject({ title: "Old", stages: ["A", "B"] });
    // A row from the server before the new column: no stage_notes at all.
    const old: Partial<Project> = { ...(await db.projects.get(p.id))! };
    delete old.stage_notes;
    await db.projects.put(old as Project);
    await actions.setStageNote(p.id, 0, "First");
    expect((await db.projects.get(p.id))?.stage_notes).toEqual(["First", ""]);
  });

  it("keeps one note per stage when the stages change", async () => {
    const { db, actions } = open();
    const p = await actions.createProject({ title: "Tour", stages: ["A", "B", "C"], stage_notes: ["a", "b", "c"] });
    await actions.updateProject(p.id, { stages: ["A", "B"], stage_notes: ["a", "b", "c"] });
    expect((await db.projects.get(p.id))?.stage_notes).toEqual(["a", "b"]);
  });

  it("can be searched", () => {
    const found = search("xlr", {
      projects: [project({ title: "Tour", stages: ["Advance", "Show"], stage_notes: ["", "Bring spare XLRs"] })],
      clients: [],
      items: [],
      exceptions: [],
    }, "2026-12-06");
    expect(found.projects.map((p) => p.title)).toEqual(["Tour"]);
  });
});
