import type { FeeType, PaymentStatus, Project } from "../data/types";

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
 * The money line on a card. Invoicing happens at the end of a job, so:
 * still running → just the fee (quiet); finished but not invoiced → "To invoice";
 * invoiced → "Unpaid"; paid → nothing.
 */
export function paymentBadge(
  project: Pick<
    Project,
    "fee_amount" | "fee_currency" | "fee_type" | "payment_status" | "status"
  >,
  fallbackCurrency: string,
): { text: string; tone: "quiet" | "todo" | "owed" } | null {
  if (project.payment_status === "paid") return null;
  if (project.payment_status === "invoiced") {
    const owed = unpaidLabel(project, fallbackCurrency);
    return { text: owed ?? "Unpaid", tone: "owed" };
  }
  const fee = feeText(project, fallbackCurrency);
  if (!fee) return null; // no fee (e.g. personal work): nothing to invoice
  return project.status === "done" ? { text: `To invoice · ${fee}`, tone: "todo" } : { text: fee, tone: "quiet" };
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
