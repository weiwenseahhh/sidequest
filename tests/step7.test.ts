import { describe, expect, it } from "vitest";
import { moneyLists } from "@/lib/rules/money";
import { project } from "./factories";

describe("who owes you", () => {
  const today = "2026-12-20";

  it("lists unpaid invoices, latest-late first, then by due date", () => {
    const { unpaid } = moneyLists(
      [
        project({ title: "Due soon", payment_status: "invoiced", invoice_date: "2026-12-10", payment_terms_days: 30 }),
        project({ title: "Bit late", payment_status: "invoiced", invoice_date: "2026-11-15", payment_terms_days: 30 }),
        project({ title: "Very late", payment_status: "invoiced", invoice_date: "2026-10-01", payment_terms_days: 30 }),
        project({ title: "No date", payment_status: "invoiced", invoice_date: null }),
        project({ title: "Paid", payment_status: "paid", invoice_date: "2026-10-01" }),
        project({ title: "Deleted", payment_status: "invoiced", deleted_at: "x" }),
      ],
      today,
    );
    expect(unpaid.map((u) => [u.project.title, u.lateDays, u.due])).toEqual([
      ["Very late", 50, "2026-10-31"],
      ["Bit late", 5, "2026-12-15"],
      ["Due soon", null, "2027-01-09"],
      ["No date", null, null],
    ]);
  });

  it("lists finished jobs still to invoice, oldest first", () => {
    const { toInvoice } = moneyLists(
      [
        project({ title: "Newer", status: "done", fee_amount: 100, finished_at: "2026-12-10T00:00:00Z" }),
        project({ title: "Older", status: "done", fee_type: "hourly", finished_at: "2026-12-01T00:00:00Z" }),
        project({ title: "No fee", status: "done", fee_amount: null, fee_type: "fixed" }),
        project({ title: "Running", status: "active", fee_amount: 100 }),
        project({ title: "Invoiced", status: "done", fee_amount: 100, payment_status: "invoiced" }),
      ],
      today,
    );
    expect(toInvoice.map((p) => p.title)).toEqual(["Older", "Newer"]);
  });
});
