import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { DataActions, exceptionId } from "@/lib/data/actions";
import { SidequestDB } from "@/lib/data/db";
import { SyncEngine } from "@/lib/data/sync";
import type { Item, ItemException } from "@/lib/data/types";
import {
  addDays,
  addMonths,
  countdown,
  daysBetween,
  formatDay,
  isValidDate,
  today,
} from "@/lib/rules/dates";
import {
  expandOccurrences,
  isOverdue,
  keyDateLabel,
  seriesDates,
  summarizeProject,
  waitingDays,
} from "@/lib/rules/items";

const TODAY = "2026-12-10";

function item(overrides: Partial<Item> = {}): Item {
  return {
    id: overrides.id ?? crypto.randomUUID(),
    user_id: "u",
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    deleted_at: null,
    title: "Thing",
    kind: "task",
    project_id: "p",
    date: TODAY,
    end_date: null,
    time_label: null,
    note: null,
    status: "todo",
    gear: [],
    asked_on: null,
    repeat_rule: "none",
    repeat_until: null,
    ...overrides,
  };
}

function exception(itemId: string, occurrence_date: string, patch: Partial<ItemException>): ItemException {
  return {
    id: crypto.randomUUID(),
    user_id: "u",
    created_at: "x",
    updated_at: "x",
    deleted_at: null,
    item_id: itemId,
    occurrence_date,
    status: null,
    changes: {},
    ...patch,
  };
}

describe("calendar dates", () => {
  it("adds days and months, clamping the end of the month", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-11-15", 2)).toBe("2027-01-15");
    expect(daysBetween("2026-12-10", "2026-12-27")).toBe(17);
  });

  it("uses the brief's countdown wording", () => {
    expect(countdown("2026-12-10", TODAY)).toBe("today");
    expect(countdown("2026-12-11", TODAY)).toBe("tomorrow");
    expect(countdown("2026-12-14", TODAY)).toBe("in 4d");
    expect(countdown("2026-12-07", TODAY)).toBe("3d overdue");
  });

  it("formats and checks dates", () => {
    expect(formatDay("2026-12-23", TODAY)).toBe("Wed 23 Dec");
    expect(formatDay("2027-01-05", TODAY)).toBe("Tue 5 Jan 2027");
    expect(isValidDate("2026-02-30")).toBe(false);
    expect(isValidDate("2026-02-28")).toBe(true);
    expect(today(new Date(2026, 11, 6, 23, 59))).toBe("2026-12-06");
  });
});

describe("repeating dates", () => {
  it("lists weekly, every-2-weeks and monthly dates up to an end date", () => {
    expect(seriesDates({ date: "2026-12-01", repeat_rule: "weekly", repeat_until: "2026-12-20" }, "2027-12-31")).toEqual([
      "2026-12-01",
      "2026-12-08",
      "2026-12-15",
    ]);
    expect(seriesDates({ date: "2026-12-01", repeat_rule: "biweekly", repeat_until: null }, "2026-12-31")).toEqual([
      "2026-12-01",
      "2026-12-15",
      "2026-12-29",
    ]);
    expect(seriesDates({ date: "2026-10-31", repeat_rule: "monthly", repeat_until: null }, "2027-01-31")).toEqual([
      "2026-10-31",
      "2026-11-30",
      "2026-12-31",
      "2027-01-31",
    ]);
  });

  it("ticks off one occurrence and leaves the rest open; skips and moves single ones", () => {
    const lesson = item({ id: "L", kind: "lesson", date: "2026-12-01", repeat_rule: "weekly" });
    const occ = expandOccurrences(
      [lesson],
      [
        exception("L", "2026-12-08", { status: "done" }),
        exception("L", "2026-12-15", { status: "skipped" }),
        exception("L", "2026-12-22", { changes: { date: "2026-12-23", title: "Lesson (moved)" } }),
      ],
      "2026-12-31",
    );
    expect(occ.map((o) => [o.occurrenceDate, o.date, o.done, o.title])).toEqual([
      ["2026-12-01", "2026-12-01", false, "Thing"],
      ["2026-12-08", "2026-12-08", true, "Thing"],
      ["2026-12-22", "2026-12-23", false, "Lesson (moved)"],
      ["2026-12-29", "2026-12-29", false, "Thing"],
    ]);
  });
});

describe("overdue and what's next", () => {
  it("only tasky things that aren't done can be overdue", () => {
    const [task, show, done] = expandOccurrences(
      [
        item({ kind: "task", date: "2026-12-08" }),
        item({ kind: "show", date: "2026-12-08" }),
        item({ kind: "deadline", date: "2026-12-08", status: "done" }),
      ],
      [],
      "2026-12-31",
    );
    expect(isOverdue(task, TODAY)).toBe(true);
    expect(isOverdue(show, TODAY)).toBe(false);
    expect(isOverdue(done, TODAY)).toBe(false);
  });

  it("picks the next item: oldest overdue, else tasky within 14 days, else next upcoming", () => {
    const occ = (items: Item[]) => expandOccurrences(items, [], "2027-12-31");
    const overdue1 = item({ title: "old", date: "2026-12-01" });
    const overdue2 = item({ title: "older", date: "2026-11-20" });
    const show = item({ title: "gig", kind: "show", date: "2026-12-12" });
    const task = item({ title: "mix due", kind: "deadline", date: "2026-12-20" });
    const farTask = item({ title: "far", kind: "task", date: "2027-02-01" });

    expect(summarizeProject(occ([overdue1, overdue2, show, task]), TODAY).next?.title).toBe("older");
    expect(summarizeProject(occ([show, task]), TODAY).next?.title).toBe("mix due");
    expect(summarizeProject(occ([show, farTask]), TODAY).next?.title).toBe("gig");
    expect(summarizeProject(occ([]), TODAY).next).toBeNull();

    const s = summarizeProject(occ([overdue1, show, task]), TODAY);
    expect(s.overdueCount).toBe(1);
    expect(s.keyDate?.title).toBe("gig");
  });

  it("shows only the next occurrence of a repeating item under upcoming", () => {
    const weekly = item({ kind: "rehearsal", date: "2026-12-03", repeat_rule: "weekly" });
    const s = summarizeProject(expandOccurrences([weekly], [], "2027-03-01"), TODAY);
    // 3 Dec + 7 = today (10 Dec): today's rehearsal is the next one.
    expect(s.upcoming.map((o) => o.date)).toEqual(["2026-12-10"]);
    // Rehearsals are bookings: the past one isn't overdue.
    expect(s.overdue).toEqual([]);
  });

  it("labels the key date and colours it by urgency", () => {
    const [o] = expandOccurrences([item({ kind: "deadline", date: "2026-12-27" })], [], "2027-01-31");
    expect(keyDateLabel(o, TODAY)).toEqual({ text: "Due 27 Dec · in 17d", tone: "blue" });
    const [soon] = expandOccurrences([item({ kind: "show", date: "2026-12-12" })], [], "2027-01-31");
    expect(keyDateLabel(soon, TODAY)).toEqual({ text: "Show 12 Dec · in 2d", tone: "red" });
  });

  it("counts how long a question has been waiting", () => {
    expect(waitingDays({ asked_on: "2026-12-01", created_at: "" }, TODAY)).toEqual({
      days: 9,
      label: "waiting 9 days",
      late: true,
    });
    expect(waitingDays({ asked_on: TODAY, created_at: "" }, TODAY).label).toBe("asked today");
  });
});

describe("date actions on the device", () => {
  function setup() {
    const db = new SidequestDB(`dates-${crypto.randomUUID()}`);
    const sync = new SyncEngine(db, {
      upsert: async () => ({ error: null }),
      pullSince: async () => ({ rows: [], error: null }),
    });
    return { db, actions: new DataActions(db, sync, "u") };
  }

  it("gives the same occurrence the same id on every device", async () => {
    const a = await exceptionId("item-1", "2026-12-08");
    expect(a).toBe(await exceptionId("item-1", "2026-12-08"));
    expect(a).not.toBe(await exceptionId("item-1", "2026-12-15"));
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("ticks one occurrence, changes all future ones by splitting the series", async () => {
    const { db, actions } = setup();
    const lesson = await actions.createItem({
      title: "Piano lesson",
      kind: "lesson",
      date: "2026-12-01",
      repeat_rule: "weekly",
    });
    await actions.setDone(lesson, "2026-12-08", true);
    const future = await actions.editFuture(lesson, "2026-12-15", { title: "Piano lesson (new time)", time_label: "5pm" });

    const items = await db.items.toArray();
    const occ = expandOccurrences(items, await db.item_exceptions.toArray(), "2026-12-29").sort(
      (a, b) => a.date!.localeCompare(b.date!),
    );
    expect(occ.map((o) => [o.date, o.title, o.done])).toEqual([
      ["2026-12-01", "Piano lesson", false],
      ["2026-12-08", "Piano lesson", true],
      ["2026-12-15", "Piano lesson (new time)", false],
      ["2026-12-22", "Piano lesson (new time)", false],
      ["2026-12-29", "Piano lesson (new time)", false],
    ]);
    expect(future.time_label).toBe("5pm");
    db.close();
  });

  it("deletes one occurrence, or this and all future ones", async () => {
    const { db, actions } = setup();
    const r = await actions.createItem({ title: "Band rehearsal", kind: "rehearsal", date: "2026-12-01", repeat_rule: "weekly" });
    await actions.skipOccurrence(r, "2026-12-08");
    const updated = (await db.items.get(r.id))!;
    await actions.deleteFuture(updated, "2026-12-22");
    const occ = expandOccurrences(await db.items.toArray(), await db.item_exceptions.toArray(), "2027-01-31");
    expect(occ.map((o) => o.date)).toEqual(["2026-12-01", "2026-12-15"]);
    db.close();
  });

  it("deleting a project also deletes its dates", async () => {
    const { db, actions } = setup();
    const p = await actions.createProject({ title: "Tour" });
    await actions.createItem({ title: "Gig", kind: "show", date: "2026-12-20", project_id: p.id });
    await actions.deleteProject(p.id);
    expect((await db.items.toArray()).every((i) => i.deleted_at)).toBe(true);
    db.close();
  });
});
