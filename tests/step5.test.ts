import { describe, expect, it } from "vitest";
import { weekLabel, weekStart } from "@/lib/rules/dates";
import { formatTotals, moneySummary, paymentBadge, paymentLateDays } from "@/lib/rules/money";
import { fold, matches, search } from "@/lib/rules/search";
import { buildTimeline } from "@/lib/rules/timeline";
import { client, exception, item, project } from "./factories";

const TODAY = "2026-12-10"; // a Thursday

describe("late payment", () => {
  const invoiced = { payment_status: "invoiced" as const, invoice_date: "2026-11-01", payment_terms_days: 30 };
  it("counts days past invoice date + terms", () => {
    expect(paymentLateDays(project(invoiced), TODAY)).toBe(9); // due 1 Dec
    expect(paymentLateDays(project({ ...invoiced, payment_terms_days: 39 }), TODAY)).toBeNull(); // due today
    expect(paymentLateDays(project({ ...invoiced, payment_status: "paid" }), TODAY)).toBeNull();
    expect(paymentLateDays(project({ ...invoiced, invoice_date: null }), TODAY)).toBeNull();
  });
  it("shows on the card in red", () => {
    const p = project({ ...invoiced, fee_amount: 50000, fee_currency: "USD" });
    expect(paymentBadge(p, "USD", TODAY)).toEqual({ text: expect.stringMatching(/^Payment 9d late · /), tone: "late" });
    expect(paymentBadge(p, "USD", "2026-11-20")?.tone).toBe("owed");
  });
});

describe("unpaid totals", () => {
  it("adds per currency, never mixing, and lists hourly jobs with no amount", () => {
    const projects = [
      project({ payment_status: "invoiced", fee_amount: 100000, fee_currency: "SGD", invoice_date: "2026-10-01" }),
      project({ payment_status: "invoiced", fee_amount: 50000, fee_currency: "SGD", invoice_date: TODAY }),
      project({ payment_status: "invoiced", fee_amount: 30000, fee_currency: "USD", invoice_date: TODAY }),
      project({ status: "done", fee_amount: 70000 }), // falls back to SGD
      project({ status: "done", fee_type: "hourly" }), // no amount: not counted
      project({ fee_amount: 99900, fee_currency: "SGD" }), // still running: not counted
      project({ payment_status: "paid", fee_amount: 99900 }),
      project({ payment_status: "invoiced", fee_amount: 99900, deleted_at: "x" }),
    ];
    const s = moneySummary(projects, "SGD", TODAY);
    expect(Object.fromEntries(s.owed)).toEqual({ SGD: 150000, USD: 30000 });
    expect(Object.fromEntries(s.late)).toEqual({ SGD: 100000 });
    expect(s.lateCount).toBe(1);
    expect(Object.fromEntries(s.toInvoice)).toEqual({ SGD: 70000 });
    expect(s.uncounted).toBe(1);
    expect(formatTotals(s.owed)).toMatch(/1,500.*\+.*300/);
    expect(formatTotals(new Map())).toBe("–");
  });
});

describe("weeks", () => {
  it("start on Monday and are labelled from today", () => {
    expect(weekStart("2026-12-10")).toBe("2026-12-07");
    expect(weekStart("2026-12-07")).toBe("2026-12-07");
    expect(weekStart("2026-12-13")).toBe("2026-12-07"); // Sunday
    expect(weekLabel("2026-12-07", TODAY)).toBe("This week");
    expect(weekLabel("2026-12-14", TODAY)).toBe("Next week");
    expect(weekLabel("2026-12-21", TODAY)).toBe("Week of 21 Dec");
  });
});

describe("timeline", () => {
  const live = project();
  const done = project({ status: "done" });
  const items = [
    item({ title: "Overdue", date: "2026-12-05", project_id: live.id }),
    item({ title: "Gig", kind: "show", date: "2026-12-12", project_id: live.id }),
    item({ title: "Holiday", kind: "travel", date: "2026-12-09", end_date: "2026-12-11" }),
    item({ title: "Far away", date: "2027-01-20" }),
    item({ title: "Old job", date: "2026-12-11", project_id: done.id }),
    item({ title: "Ticked", date: "2026-12-11", status: "done" }),
    item({ id: "w", title: "Lesson", kind: "lesson", date: "2026-12-03", repeat_rule: "weekly" }),
  ];
  const ex = [exception("w", "2026-12-17", { status: "done" })];
  const flat = (weeks: ReturnType<typeof buildTimeline>) =>
    weeks.flatMap((w) => w.days.map((d) => `${w.label} ${d.date}: ${d.entries.map((o) => o.title).join(", ")}`));

  it("shows the next 7 days by default, overdue and running things on today", () => {
    expect(flat(buildTimeline(items, ex, [live, done], TODAY, { all: false, finished: false }))).toEqual([
      "This week 2026-12-10: Overdue, Holiday, Lesson",
      "This week 2026-12-12: Gig",
    ]);
  });

  it("shows every future date and finished things when asked", () => {
    const weeks = buildTimeline(items, ex, [live, done], TODAY, { all: true, finished: true });
    const lines = flat(weeks);
    expect(lines.slice(0, 4)).toEqual([
      "This week 2026-12-10: Overdue, Holiday, Lesson",
      "This week 2026-12-11: Old job, Ticked",
      "This week 2026-12-12: Gig",
      "Next week 2026-12-17: Lesson",
    ]);
    expect(lines).toContain("Week of 18 Jan 2027 2027-01-20: Far away");
  });
});

describe("search", () => {
  it("ignores case and accents and needs every word", () => {
    expect(fold("Café ÉCOLE")).toBe("cafe ecole");
    expect(matches("cafe gig", ["Café Mozart", "gig night"])).toBe(true);
    expect(matches("cafe jazz", ["Café Mozart", "gig night"])).toBe(false);
    expect(matches("  ", ["anything"])).toBe(false);
  });

  it("finds projects (also by client name), clients and dates", () => {
    const venue = client({ name: "Esplanade", contact_name: "Mei" });
    const tour = project({ title: "Winter tour", client_id: venue.id });
    const oldJob = project({ title: "Winter EP", status: "done" });
    const data = {
      clients: [venue, client({ name: "Gone", deleted_at: "x" })],
      projects: [oldJob, tour],
      items: [
        item({ title: "Soundcheck", date: "2026-12-12", project_id: tour.id, gear: ["DI box"] }),
        item({ title: "Old soundcheck", date: "2026-11-01" }),
        item({ id: "r", title: "Soundcheck rehearsal", kind: "rehearsal", date: "2026-12-03", repeat_rule: "weekly" }),
        item({ title: "Soundcheck deleted", date: "2026-12-12", deleted_at: "x" }),
      ],
      exceptions: [],
    };
    expect(search("esplanade", data, TODAY).projects.map((p) => p.title)).toEqual(["Winter tour"]);
    expect(search("winter", data, TODAY).projects.map((p) => p.title)).toEqual(["Winter tour", "Winter EP"]);
    expect(search("mei", data, TODAY).clients.map((c) => c.name)).toEqual(["Esplanade"]);
    expect(search("gone", data, TODAY).clients).toEqual([]);
    expect(search("di box", data, TODAY).dates.map((o) => o.title)).toEqual(["Soundcheck"]);
    expect(search("soundcheck", data, TODAY).dates.map((o) => `${o.title} ${o.date}`)).toEqual([
      "Soundcheck rehearsal 2026-12-10",
      "Soundcheck 2026-12-12",
      "Old soundcheck 2026-11-01",
    ]);
  });
});
