import { describe, expect, it } from "vitest";
import type { Item, ItemException, Project } from "@/lib/data/types";
import { agendaBadge, boardFigures, buildAgenda } from "@/lib/rules/agenda";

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
    project_id: null,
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

function project(overrides: Partial<Project> = {}): Project {
  return {
    id: overrides.id ?? crypto.randomUUID(),
    user_id: "u",
    created_at: "x",
    updated_at: "x",
    deleted_at: null,
    title: "P",
    client_id: null,
    role: null,
    stages: ["A"],
    stage_notes: [],
    stage: 0,
    status: "active",
    summary: null,
    next_step: null,
    fee_amount: null,
    fee_currency: null,
    fee_type: "fixed",
    payment_status: "not_invoiced",
    invoice_date: null,
    payment_terms_days: 30,
    notes: null,
    links: [],
    sort_order: 0,
    finished_at: null,
    ...overrides,
  };
}

const titles = (list: { title: string }[]) => list.map((o) => o.title);

describe("Today and Next 7 days", () => {
  it("puts overdue tasks first (oldest first), then today's things", () => {
    const items = [
      item({ title: "Today task" }),
      item({ title: "Old deadline", kind: "deadline", date: "2026-12-01" }),
      item({ title: "Yesterday task", date: "2026-12-09" }),
      item({ title: "Session", kind: "session" }),
      item({ title: "Past gig", kind: "show", date: "2026-12-08" }), // bookings are never overdue
      item({ title: "Done task", status: "done" }),
    ];
    const { today } = buildAgenda(items, [], [], TODAY);
    expect(titles(today)).toEqual(["Old deadline", "Yesterday task", "Session", "Today task"]);
  });

  it("includes a multi-day thing running across today", () => {
    const items = [item({ title: "Festival", kind: "event", date: "2026-12-08", end_date: "2026-12-12" })];
    expect(titles(buildAgenda(items, [], [], TODAY).today)).toEqual(["Festival"]);
    expect(buildAgenda(items, [], [], TODAY).next).toEqual([]);
  });

  it("lists tomorrow to 7 days out, by date, each repeat on its own date", () => {
    const items = [
      item({ title: "In 8 days", date: "2026-12-18" }),
      item({ title: "In 7 days", date: "2026-12-17" }),
      item({ title: "Tomorrow", date: "2026-12-11" }),
      item({ title: "Lesson", kind: "lesson", date: "2026-12-03", repeat_rule: "weekly" }),
    ];
    const { next, today } = buildAgenda(items, [], [], TODAY);
    expect(next.map((o) => `${o.date} ${o.title}`)).toEqual([
      "2026-12-11 Tomorrow",
      "2026-12-17 In 7 days",
      "2026-12-17 Lesson",
    ]);
    expect(titles(today)).toEqual(["Lesson"]);
  });

  it("leaves out ticked and skipped occurrences, and uses one-off changes", () => {
    const rehearsal = item({ id: "r", title: "Rehearsal", kind: "rehearsal", repeat_rule: "weekly" });
    const ex = (occurrence_date: string, patch: Partial<ItemException>): ItemException => ({
      id: crypto.randomUUID(), user_id: "u", created_at: "x", updated_at: "x", deleted_at: null,
      item_id: "r", occurrence_date, status: null, changes: {}, ...patch,
    });
    const { today, next } = buildAgenda(
      [rehearsal],
      [ex(TODAY, { status: "done" }), ex("2026-12-17", { changes: { date: "2026-12-16", time_label: "6pm" } })],
      [],
      TODAY,
    );
    expect(today).toEqual([]);
    expect(next.map((o) => [o.date, o.timeLabel])).toEqual([["2026-12-16", "6pm"]]);
  });

  it("ignores dates of finished or deleted projects, keeps ones with no project", () => {
    const done = project({ status: "done" });
    const gone = project({ deleted_at: "x" });
    const live = project();
    const items = [
      item({ title: "Finished job", project_id: done.id }),
      item({ title: "Deleted job", project_id: gone.id }),
      item({ title: "Live job", project_id: live.id }),
      item({ title: "Dentist" }),
    ];
    expect(titles(buildAgenda(items, [], [done, gone, live], TODAY).today).sort()).toEqual([
      "Dentist",
      "Live job",
    ]);
  });
});

describe("badges", () => {
  const badge = (o: Partial<Item>) => {
    const { today, next } = buildAgenda([item(o)], [], [], TODAY);
    return agendaBadge([...today, ...next][0], TODAY);
  };
  it("words them the brief's way, red only for urgent tasks", () => {
    expect(badge({ date: "2026-12-07" })).toEqual({ text: "3d overdue", red: true });
    expect(badge({})).toEqual({ text: "due today", red: true });
    expect(badge({ kind: "session" })).toEqual({ text: "session", red: false });
    expect(badge({ date: "2026-12-11" })).toEqual({ text: "tomorrow", red: true });
    expect(badge({ kind: "deadline", date: "2026-12-13" })).toEqual({ text: "in 3d", red: true });
    expect(badge({ date: "2026-12-14" })).toEqual({ text: "in 4d", red: false });
    expect(badge({ kind: "show", date: "2026-12-11" })).toEqual({ text: "tomorrow", red: false });
    expect(badge({ date: "2026-12-09", end_date: "2026-12-12" })).toEqual({ text: "due 12 Dec", red: false });
  });
});

describe("summary figures", () => {
  it("counts projects, clients, overdue, due soon, waiting and invoices", () => {
    const a = project({ client_id: "c1" });
    const b = project({ client_id: "c1", payment_status: "invoiced" });
    const c = project({ client_id: "c2", status: "done", payment_status: "invoiced" });
    const d = project({ payment_status: "paid" });
    const items = [
      item({ project_id: a.id, date: "2026-12-05" }), // overdue
      item({ project_id: a.id, date: "2026-12-12", kind: "deadline" }), // due soon
      item({ project_id: b.id, date: "2026-12-12", kind: "session" }), // a booking, not "due"
      item({ project_id: b.id, kind: "question", date: null }),
      item({ kind: "question", date: null, status: "done" }),
      item({ project_id: c.id, kind: "question", date: null }), // finished project
    ];
    const projects = [a, b, c, d];
    const agenda = buildAgenda(items, [], projects, TODAY);
    expect(boardFigures(agenda, items, projects, TODAY)).toEqual({
      activeProjects: 3,
      clientsWithOpenWork: 1,
      overdue: 1,
      dueNext7: 1,
      waiting: 1,
      awaitingPayment: 2,
    });
  });
});
