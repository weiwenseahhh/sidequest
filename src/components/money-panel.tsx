"use client";

import { useId, useState, type FormEvent } from "react";
import { useData, useProfile } from "@/lib/data/provider";
import type { Project } from "@/lib/data/types";
import { addDays, formatDay, isValidDate, today } from "@/lib/rules/dates";
import { useToday } from "@/lib/hooks/use-today";
import { feeText, moneyInputValue, parseMoney, paymentLateDays } from "@/lib/rules/money";

/**
 * Money on the project page. Invoicing happens at the end of a job: while a
 * project is running this only shows the fee; once it's finished it asks
 * for the invoice; then it tracks payment.
 */
export function MoneyPanel({ project, prominent }: { project: Project; prominent?: boolean }) {
  const { actions } = useData();
  const profile = useProfile();
  const currency = project.fee_currency ?? profile?.currency ?? "USD";
  const fee = feeText(project, currency);
  const [invoiceEarly, setInvoiceEarly] = useState(false);
  const todayDate = useToday();
  const late = paymentLateDays(project, todayDate);

  const finished = project.status === "done";
  // Ask for the invoice once a job with a fee is finished, or when asked to.
  const askForInvoice =
    project.payment_status === "not_invoiced" && ((finished && fee !== null) || invoiceEarly);

  return (
    <section
      aria-labelledby="money-heading"
      className={`rounded-xl bg-surface p-4 ${prominent ? "border-2 border-accent" : "border border-line"}`}
    >
      <h2 id="money-heading" className="font-heading text-lg font-semibold">
        {askForInvoice && finished ? "Time to invoice" : "Money"}
      </h2>

      {askForInvoice ? (
        <InvoiceForm
          key={project.id}
          project={project}
          currency={currency}
          wide={prominent}
          onCancel={invoiceEarly ? () => setInvoiceEarly(false) : undefined}
        />
      ) : (
        <div className="mt-2 space-y-2">
          <p className={fee ? "text-lg font-medium" : "text-sm text-muted"}>{fee ?? "No fee added."}</p>

          {project.payment_status === "not_invoiced" && (
            <>
              {!finished && (
                <p className="text-sm text-muted">
                  You&apos;ll record the invoice when you mark the project finished.
                </p>
              )}
              <button
                type="button"
                className="text-sm font-medium text-accent-text underline"
                onClick={() => setInvoiceEarly(true)}
              >
                Record an invoice now
              </button>
            </>
          )}

          {project.payment_status === "invoiced" && (
            <>
              {late && (
                <p className="font-semibold text-overdue">Payment {late}d late</p>
              )}
              <p className="text-sm">
                <span className="font-medium">Invoiced</span>
                {project.invoice_date && (
                  <span className="text-muted">
                    {" "}
                    {formatDay(project.invoice_date)} · payment due{" "}
                    {formatDay(addDays(project.invoice_date, project.payment_terms_days))}
                  </span>
                )}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => void actions.updateProject(project.id, { payment_status: "paid" })}
                >
                  Mark as paid
                </button>
                <button
                  type="button"
                  className="tap text-sm text-muted underline"
                  onClick={() =>
                    void actions.updateProject(project.id, { payment_status: "not_invoiced" })
                  }
                >
                  Undo invoice
                </button>
              </div>
            </>
          )}

          {project.payment_status === "paid" && (
            <p className="flex flex-wrap items-center gap-3 text-sm">
              <span className="font-medium">Paid ✓</span>
              <button
                type="button"
                className="text-muted underline"
                onClick={() => void actions.updateProject(project.id, { payment_status: "invoiced" })}
              >
                Undo
              </button>
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function InvoiceForm({
  project,
  currency,
  wide,
  onCancel,
}: {
  project: Project;
  currency: string;
  wide?: boolean;
  onCancel?: () => void;
}) {
  const { actions } = useData();
  const id = useId();
  const [amount, setAmount] = useState(moneyInputValue(project.fee_amount, currency));
  const [date, setDate] = useState(project.invoice_date ?? today());
  const [terms, setTerms] = useState(String(project.payment_terms_days));
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fee = parseMoney(amount, currency);
    const days = Number(terms.trim() || "30");
    if (fee === "invalid") return setError("Type the amount as a number, like 1500 or 1500.50.");
    if (!isValidDate(date)) return setError("Pick the invoice date.");
    if (!Number.isInteger(days) || days < 0 || days > 365) {
      return setError("Use a whole number of days for the payment terms, like 30.");
    }
    try {
      await actions.updateProject(project.id, {
        fee_amount: fee,
        fee_currency: fee !== null ? currency : project.fee_currency,
        invoice_date: date,
        payment_terms_days: days,
        payment_status: "invoiced",
      });
    } catch (e) {
      setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-2 space-y-3">
      <div className={`grid grid-cols-1 gap-3 ${wide ? "sm:grid-cols-3" : "sm:grid-cols-3 lg:grid-cols-1"}`}>
        <label className="block space-y-1" htmlFor={`${id}-amount`}>
          <span className="block text-sm font-medium">Amount ({currency})</span>
          <input
            id={`${id}-amount`}
            className="input"
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setError(null);
            }}
          />
        </label>
        <label className="block space-y-1" htmlFor={`${id}-date`}>
          <span className="block text-sm font-medium">Invoice date</span>
          <input
            id={`${id}-date`}
            type="date"
            className="input"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setError(null);
            }}
          />
        </label>
        <label className="block space-y-1" htmlFor={`${id}-terms`}>
          <span className="block text-sm font-medium">Payment terms (days)</span>
          <input
            id={`${id}-terms`}
            className="input"
            inputMode="numeric"
            value={terms}
            onChange={(e) => {
              setTerms(e.target.value);
              setError(null);
            }}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-sm text-overdue">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary">
          Mark as invoiced
        </button>
        {onCancel && (
          <button type="button" className="tap text-sm text-muted underline" onClick={onCancel}>
            Not yet
          </button>
        )}
      </div>
    </form>
  );
}
