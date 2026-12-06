import type { FeeType, PaymentStatus, Project } from "../data/types";
import { addDays, daysBetween, type ISODate } from "./dates";

/** How many decimal places a currency uses (JPY 0, SGD 2, BHD 3). */
export function currencyDigits(currency: string) {
  try {
    return (
      new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
        .maximumFractionDigits ?? 2
    );
  } catch {
    return 2;
  }
}

/**
 * Turn what someone typed ("1,500", "1500.50", "$ 1 500") into minor units
 * (150000). Returns null for an empty box, or "invalid".
 */
export function parseMoney(text: string, currency: string): number | null | "invalid" {
  const cleaned = text.replace(/[\s,'_]/g, "").replace(/^[^\d.]+/, "");
  if (cleaned === "") return text.trim() === "" ? null : "invalid";
  const match = /^(\d+)(?:\.(\d*))?$/.exec(cleaned);
  if (!match) return "invalid";
  const digits = currencyDigits(currency);
  const fraction = match[2] ?? "";
  if (fraction.length > digits) return "invalid";
  const minor = Number(match[1]) * 10 ** digits + Number(fraction.padEnd(digits, "0") || 0);
  return Number.isSafeInteger(minor) ? minor : "invalid";
}

/** Minor units back to a plain number for a form box: 150050 -> "1500.50". */
export function moneyInputValue(minor: number | null, currency: string) {
  if (minor === null) return "";
  const digits = currencyDigits(currency);
  if (digits === 0) return String(minor);
  const whole = Math.trunc(minor / 10 ** digits);
  const fraction = String(minor % 10 ** digits).padStart(digits, "0");
  return /^0+$/.test(fraction) ? String(whole) : `${whole}.${fraction}`;
}

/** 150000 + "SGD" -> "$1,500" in Singapore, "SGD 1,500" elsewhere (no decimals when they're zero). */
export function formatMoney(minor: number, currency: string, locale?: string) {
  const digits = currencyDigits(currency);
  const amount = minor / 10 ** digits;
  const whole = Number.isInteger(amount);
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: whole ? 0 : digits,
      maximumFractionDigits: digits,
    }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

export const FEE_TYPE_LABELS: Record<FeeType, string> = {
  fixed: "Fixed fee",
  hourly: "Hourly",
  day_rate: "Day rate",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  not_invoiced: "Not invoiced",
  invoiced: "Invoiced",
  paid: "Paid",
};

/**
 * The "Unpaid" badge on a card: shown when there's a fee (or an hourly or
 * day-rate job) that hasn't been paid yet. Returns null when there's nothing to show.
 */
export function unpaidLabel(
  project: Pick<Project, "fee_amount" | "fee_currency" | "fee_type" | "payment_status">,
  fallbackCurrency: string,
) {
  if (project.payment_status === "paid") return null;
  if (project.fee_amount !== null) {
    return `Unpaid · ${formatMoney(project.fee_amount, project.fee_currency ?? fallbackCurrency)}`;
  }
  if (project.fee_type !== "fixed") return `Unpaid · ${FEE_TYPE_LABELS[project.fee_type].toLowerCase()}`;
  return null;
}

/** The fee in words: "$2,400", "$600 · day rate", "Hourly", or null when there's no fee. */
export function feeText(
  project: Pick<Project, "fee_amount" | "fee_currency" | "fee_type">,
  fallbackCurrency: string,
) {
  const type = project.fee_type === "fixed" ? null : FEE_TYPE_LABELS[project.fee_type];
  if (project.fee_amount !== null) {
    const amount = formatMoney(project.fee_amount, project.fee_currency ?? fallbackCurrency);
    return type ? `${amount} · ${type.toLowerCase()}` : amount;
  }
  return type;
}

/**
 * Days an invoice is past its payment terms (invoice date + terms), or null
 * if it isn't invoiced, has no invoice date, or isn't late yet.
 */
export function paymentLateDays(
  project: Pick<Project, "payment_status" | "invoice_date" | "payment_terms_days">,
  todayDate: ISODate,
) {
  if (project.payment_status !== "invoiced" || !project.invoice_date) return null;
  const due = addDays(project.invoice_date, project.payment_terms_days);
  const late = daysBetween(due, todayDate);
  return late > 0 ? late : null;
}

/**
 * The money line on a card. Invoicing happens at the end of a job, so:
 * still running → just the fee (quiet); finished but not invoiced → "To invoice";
 * invoiced → "Unpaid" ("Payment 5d late" in red once past its terms); paid → nothing.
 */
export function paymentBadge(
  project: Pick<
    Project,
    | "fee_amount"
    | "fee_currency"
    | "fee_type"
    | "payment_status"
    | "status"
    | "invoice_date"
    | "payment_terms_days"
  >,
  fallbackCurrency: string,
  todayDate?: ISODate,
): { text: string; tone: "quiet" | "todo" | "owed" | "late" } | null {
  if (project.payment_status === "paid") return null;
  if (project.payment_status === "invoiced") {
    const late = todayDate ? paymentLateDays(project, todayDate) : null;
    const fee = feeText(project, fallbackCurrency);
    if (late) return { text: `Payment ${late}d late${fee ? ` · ${fee}` : ""}`, tone: "late" };
    return { text: unpaidLabel(project, fallbackCurrency) ?? "Unpaid", tone: "owed" };
  }
  const fee = feeText(project, fallbackCurrency);
  if (!fee) return null; // no fee (e.g. personal work): nothing to invoice
  return project.status === "done" ? { text: `To invoice · ${fee}`, tone: "todo" } : { text: fee, tone: "quiet" };
}

/** Amounts per currency. Different currencies are never added together. */
export type Totals = Map<string, number>;

export type MoneySummary = {
  /** Invoiced and not yet paid. */
  owed: Totals;
  /** Invoiced and past the payment terms (also counted in `owed`). */
  late: Totals;
  lateCount: number;
  /** Finished, with a fee, not invoiced yet. */
  toInvoice: Totals;
  /** Hourly or day-rate jobs with no amount: listed, not counted. */
  uncounted: number;
};

/** Add up what's owed and what's still to invoice, per currency. */
export function moneySummary(
  projects: Project[],
  fallbackCurrency: string,
  todayDate: ISODate,
): MoneySummary {
  const summary: MoneySummary = {
    owed: new Map(),
    late: new Map(),
    lateCount: 0,
    toInvoice: new Map(),
    uncounted: 0,
  };
  const add = (totals: Totals, p: Project) => {
    const currency = p.fee_currency ?? fallbackCurrency;
    totals.set(currency, (totals.get(currency) ?? 0) + p.fee_amount!);
  };
  for (const p of projects) {
    if (p.deleted_at || p.payment_status === "paid") continue;
    const invoiced = p.payment_status === "invoiced";
    const finishedWithFee =
      p.status === "done" && (p.fee_amount !== null || p.fee_type !== "fixed");
    if (!invoiced && !finishedWithFee) continue;
    if (p.fee_amount === null) {
      if (p.fee_type !== "fixed") summary.uncounted += 1;
      continue;
    }
    if (invoiced) {
      add(summary.owed, p);
      if (paymentLateDays(p, todayDate)) {
        add(summary.late, p);
        summary.lateCount += 1;
      }
    } else {
      add(summary.toInvoice, p);
    }
  }
  return summary;
}

/** "S$4,200 + US$300", biggest first; "–" when there's nothing. */
export function formatTotals(totals: Totals) {
  if (totals.size === 0) return "–";
  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([currency, minor]) => formatMoney(minor, currency))
    .join(" + ");
}

/** Every currency the browser knows, with names, for the currency picker. */
export function currencyOptions(locale?: string) {
  const codes = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("currency") : [];
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames(locale ? [locale] : undefined, { type: "currency" });
  } catch {
    names = null;
  }
  return codes.map((code) => ({ code, name: names?.of(code) ?? code }));
}

export type UnpaidInvoice = {
  project: Project;
  /** When payment is due (invoice date + terms), or null with no invoice date. */
  due: ISODate | null;
  lateDays: number | null;
};

/**
 * Who owes you: invoiced projects (late ones first, then by due date) and
 * finished jobs that still need an invoice (oldest finished first).
 */
export function moneyLists(projects: Project[], todayDate: ISODate) {
  const live = projects.filter((p) => !p.deleted_at);
  const unpaid: UnpaidInvoice[] = live
    .filter((p) => p.payment_status === "invoiced")
    .map((p) => ({
      project: p,
      due: p.invoice_date ? addDays(p.invoice_date, p.payment_terms_days) : null,
      lateDays: paymentLateDays(p, todayDate),
    }))
    .sort(
      (a, b) =>
        (b.lateDays ?? 0) - (a.lateDays ?? 0) ||
        (a.due ?? "9999").localeCompare(b.due ?? "9999") ||
        a.project.title.localeCompare(b.project.title),
    );
  const toInvoice = live
    .filter(
      (p) =>
        p.status === "done" &&
        p.payment_status === "not_invoiced" &&
        (p.fee_amount !== null || p.fee_type !== "fixed"),
    )
    .sort((a, b) => (a.finished_at ?? "").localeCompare(b.finished_at ?? ""));
  return { unpaid, toInvoice };
}
