import { describe, expect, it } from "vitest";
import type { Project } from "@/lib/data/types";
import {
  currencyDigits,
  formatMoney,
  moneyInputValue,
  parseMoney,
  paymentBadge,
  unpaidLabel,
} from "@/lib/rules/money";
import {
  clampStage,
  findClientByName,
  finishedThisYear,
  nextSortOrder,
  normalizeUrl,
  parseStages,
  pickClientColor,
  sortProjects,
  stageInfo,
} from "@/lib/rules/projects";

function project(overrides: Partial<Project> = {}): Project {
  return {
    id: overrides.id ?? crypto.randomUUID(),
    user_id: "u",
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    deleted_at: null,
    title: "A project",
    client_id: null,
    role: null,
    stages: ["Brief", "In progress", "Client review", "Revisions", "Delivered"],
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
    sort_order: 1,
    finished_at: null,
    ...overrides,
  };
}

describe("stages", () => {
  it("never goes below 0 or past the last stage", () => {
    const stages = ["A", "B", "C"];
    expect(clampStage(-1, stages)).toBe(0);
    expect(clampStage(1, stages)).toBe(1);
    expect(clampStage(9, stages)).toBe(2);
    expect(clampStage(3, [])).toBe(0);
  });

  it("describes the current stage for the meter", () => {
    expect(stageInfo({ stage: 1, stages: ["Brief", "Draft", "Final", "Done"] })).toEqual({
      index: 1,
      total: 4,
      name: "Draft",
      label: "Stage 2 of 4",
    });
    // Stages were edited and the old stage no longer fits.
    expect(stageInfo({ stage: 7, stages: ["Brief", "Done"] }).label).toBe("Stage 2 of 2");
  });

  it("reads one stage per line, ignoring blank lines, with a fallback", () => {
    expect(parseStages(" Brief \n\nMix\n  Master  \n", ["X"])).toEqual(["Brief", "Mix", "Master"]);
    expect(parseStages("  \n ", ["Brief", "Done"])).toEqual(["Brief", "Done"]);
  });
});

describe("Board order", () => {
  it("puts overdue first, then by next date, then by order; nothing scheduled goes last", () => {
    const a = project({ id: "a", sort_order: 1 });
    const b = project({ id: "b", sort_order: 2 });
    const c = project({ id: "c", sort_order: 3 });
    const d = project({ id: "d", sort_order: 0 });
    const schedules = new Map([
      ["a", { overdueCount: 0, nextDate: "2026-12-20" }],
      ["b", { overdueCount: 1, nextDate: "2026-12-01" }],
      ["c", { overdueCount: 0, nextDate: "2026-12-10" }],
    ]);
    expect(sortProjects([a, b, c, d], schedules).map((p) => p.id)).toEqual(["b", "c", "a", "d"]);
  });

  it("uses the project's own order when nothing is scheduled (step 2)", () => {
    const list = [project({ id: "x", sort_order: 3 }), project({ id: "y", sort_order: 1 })];
    expect(sortProjects(list).map((p) => p.id)).toEqual(["y", "x"]);
    expect(nextSortOrder(list)).toBe(4);
    expect(nextSortOrder([])).toBe(1);
  });
});

describe("client colours", () => {
  it("picks the least-used colour, lowest first", () => {
    expect(pickClientColor([])).toBe(0);
    expect(pickClientColor([{ color: 0, deleted_at: null }, { color: 1, deleted_at: null }])).toBe(2);
    // Deleted clients free up their colour.
    expect(pickClientColor([{ color: 0, deleted_at: "2026-12-01" }])).toBe(0);
    const all = Array.from({ length: 8 }, (_, i) => ({ color: i, deleted_at: null }));
    expect(pickClientColor([...all, { color: 0, deleted_at: null }])).toBe(1);
  });

  it("matches client names ignoring case and spaces", () => {
    const clients = [{ name: "Studio  Nine", deleted_at: null }, { name: "Old", deleted_at: "x" }];
    expect(findClientByName(clients, " studio nine ")).toBe(clients[0]);
    expect(findClientByName(clients, "old")).toBeUndefined();
    expect(findClientByName(clients, "")).toBeUndefined();
  });
});

describe("money", () => {
  it("knows how many decimals each currency uses", () => {
    expect(currencyDigits("SGD")).toBe(2);
    expect(currencyDigits("JPY")).toBe(0);
  });

  it("reads what people type into minor units", () => {
    expect(parseMoney("1500", "SGD")).toBe(150000);
    expect(parseMoney("1,500.5", "SGD")).toBe(150050);
    expect(parseMoney("$ 2 000", "USD")).toBe(200000);
    expect(parseMoney("8000", "JPY")).toBe(8000);
    expect(parseMoney("", "SGD")).toBeNull();
    expect(parseMoney("12.345", "SGD")).toBe("invalid");
    expect(parseMoney("abc", "SGD")).toBe("invalid");
    expect(parseMoney("1.5", "JPY")).toBe("invalid");
  });

  it("round-trips through the form box", () => {
    expect(moneyInputValue(150000, "SGD")).toBe("1500");
    expect(moneyInputValue(150050, "SGD")).toBe("1500.50");
    expect(moneyInputValue(8000, "JPY")).toBe("8000");
    expect(moneyInputValue(null, "SGD")).toBe("");
  });

  it("formats amounts for cards", () => {
    expect(formatMoney(150000, "USD", "en-US")).toBe("$1,500");
    expect(formatMoney(150050, "USD", "en-US")).toBe("$1,500.50");
  });

  it("shows Unpaid only when something is owed", () => {
    expect(unpaidLabel(project({ fee_amount: 150000, fee_currency: "USD" }), "USD")).toMatch(/^Unpaid · /);
    expect(unpaidLabel(project({ fee_amount: 150000, payment_status: "paid" }), "USD")).toBeNull();
    expect(unpaidLabel(project(), "USD")).toBeNull();
    expect(unpaidLabel(project({ fee_type: "hourly" }), "USD")).toBe("Unpaid · hourly");
  });

  it("leaves invoicing until the job is finished", () => {
    const fee = { fee_amount: 240000, fee_currency: "USD" };
    expect(paymentBadge(project(fee), "USD")).toEqual({ text: expect.stringMatching(/2,400$/), tone: "quiet" });
    expect(paymentBadge(project({ ...fee, status: "done" }), "USD")).toEqual({
      text: expect.stringMatching(/^To invoice · .*2,400$/),
      tone: "todo",
    });
    expect(paymentBadge(project({ status: "done" }), "USD")).toBeNull(); // no fee, nothing to invoice
    expect(paymentBadge(project({ status: "done", fee_type: "day_rate" }), "USD")).toEqual({
      text: "To invoice · Day rate",
      tone: "todo",
    });
    expect(paymentBadge(project({ ...fee, payment_status: "invoiced" }), "USD")).toEqual({
      text: expect.stringMatching(/^Unpaid · /),
      tone: "owed",
    });
    expect(paymentBadge(project({ ...fee, status: "done", payment_status: "paid" }), "USD")).toBeNull();
    expect(paymentBadge(project(), "USD")).toBeNull();
  });
});

describe("links", () => {
  it("adds https:// and refuses anything that isn't a web or email link", () => {
    expect(normalizeUrl("drive.google.com/x")).toBe("https://drive.google.com/x");
    expect(normalizeUrl("https://example.com")).toBe("https://example.com/");
    expect(normalizeUrl("mailto:a@b.co")).toBe("mailto:a@b.co");
    expect(normalizeUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeUrl("not a link")).toBeNull();
    expect(normalizeUrl("")).toBeNull();
  });
});

describe("quests completed this year", () => {
  it("counts projects finished this calendar year", () => {
    const now = new Date("2026-12-06T12:00:00");
    const list = [
      project({ status: "done", finished_at: "2026-03-01T10:00:00Z" }),
      project({ status: "done", finished_at: "2025-11-01T10:00:00Z" }),
      project({ status: "active" }),
    ];
    expect(finishedThisYear(list, now)).toBe(1);
  });
});
