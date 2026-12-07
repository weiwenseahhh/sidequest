"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState, type FormEvent, useRef } from "react";
import { useClients, useData, useProfile, useProjects, useStageTemplates } from "@/lib/data/provider";
import {
  type FeeType,
  type PaymentStatus,
  type Project,
  type ProjectLink,
} from "@/lib/data/types";
import {
  FEE_TYPE_LABELS,
  PAYMENT_STATUS_LABELS,
  currencyOptions,
  moneyInputValue,
  parseMoney,
} from "@/lib/rules/money";
import { findClientByName, normalizeUrl } from "@/lib/rules/projects";
import {
  DEFAULT_TEMPLATE_ID,
  matchTemplate,
  ownTemplates,
  templateById,
  type StageTemplate,
} from "@/lib/rules/stage-templates";
import { ConfirmDeleteButton, Field } from "./fields";
import { celebrate } from "@/components/celebration";
import { StagePicker, toRows, type StageRow } from "./stage-picker";

type LinkDraft = { key: string; label: string; url: string };

type Draft = {
  title: string;
  clientName: string;
  role: string;
  stages: StageRow[];
  summary: string;
  nextStep: string;
  fee: string;
  currency: string;
  feeType: FeeType;
  paymentStatus: PaymentStatus;
  invoiceDate: string;
  paymentTerms: string;
  links: LinkDraft[];
  notes: string;
};

type Errors = Partial<Record<"title" | "stages" | "fee" | "paymentTerms" | "links" | "save", string>>;

const LAST_TEMPLATE_KEY = "sidequest:last-template";

/** New projects start with the template used last on this device, else the profile's field. */
function startingStages(profileField: string | null, own: StageTemplate[]) {
  const saved = typeof window !== "undefined" ? window.localStorage.getItem(LAST_TEMPLATE_KEY) : null;
  return (
    templateById(saved, own) ??
    templateById(profileField, own) ??
    templateById(DEFAULT_TEMPLATE_ID)!
  ).stages;
}

let linkKey = 0;
const newLinkKey = () => `link-${++linkKey}`;

function draftFrom(
  project: Project | null,
  clientName: string,
  currency: string,
  newStages: string[],
): Draft {
  const cur = project?.fee_currency ?? currency;
  return {
    title: project?.title ?? "",
    clientName,
    role: project?.role ?? "",
    stages: project
      ? toRows(project.stages, project.stage_notes).map((r, i) => (i === project.stage ? { ...r, current: true } : r))
      : toRows(newStages),
    summary: project?.summary ?? "",
    nextStep: project?.next_step ?? "",
    fee: moneyInputValue(project?.fee_amount ?? null, cur),
    currency: cur,
    feeType: project?.fee_type ?? "fixed",
    paymentStatus: project?.payment_status ?? "not_invoiced",
    invoiceDate: project?.invoice_date ?? "",
    paymentTerms: String(project?.payment_terms_days ?? 30),
    links: (project?.links ?? []).map((l) => ({ key: newLinkKey(), ...l })),
    notes: project?.notes ?? "",
  };
}

const text = (value: string) => (value.trim() === "" ? null : value.trim());

/** New project (project = null) or edit project. */
export function ProjectForm({ project }: { project: Project | null }) {
  const router = useRouter();
  const { actions } = useData();
  const clients = useClients();
  const projects = useProjects();
  const profile = useProfile();
  const savedTemplates = useStageTemplates();
  const own = useMemo(() => ownTemplates(savedTemplates), [savedTemplates]);
  const clientListId = useId();

  // The currency to suggest: the one used last, else the profile's.
  const defaultCurrency = useMemo(() => {
    const latest = [...(projects ?? [])]
      .filter((p) => p.fee_currency)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
    return latest?.fee_currency ?? profile?.currency ?? "USD";
  }, [projects, profile]);

  const currentClientName =
    (project?.client_id && clients?.find((c) => c.id === project.client_id)?.name) || "";

  const profileField = profile?.field ?? null;
  const [draft, setDraft] = useState<Draft>(() =>
    draftFrom(project, currentClientName, defaultCurrency, startingStages(profileField, own)),
  );
  // A ref, not state: the fill-in below can run a moment after the first
  // keystroke, and must already see that typing has started.
  const touched = useRef(false);
  const setTouched = (value: boolean) => {
    touched.current = value;
  };
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Data loads a moment after the form appears: fill in what arrived, unless
  // the person has already started typing.
  useEffect(() => {
    if (touched.current) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync the untouched form with loaded data
    setDraft(draftFrom(project, currentClientName, defaultCurrency, startingStages(profileField, own)));
  }, [project, currentClientName, defaultCurrency, profileField, own]);

  useEffect(() => {
    if (!confirmDelete) return;
    const t = setTimeout(() => setConfirmDelete(false), 4000);
    return () => clearTimeout(t);
  }, [confirmDelete]);

  const currencies = useMemo(() => currencyOptions(), []);
  // Invoicing happens at the end of a job: only shown once there is one to record.
  const showInvoice = Boolean(
    project && (project.status === "done" || project.payment_status !== "not_invoiced"),
  );

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setTouched(true);
    setDraft((d) => ({ ...d, [key]: value }));
    // Clear a field's warning as soon as it's being fixed.
    const errorKey = key === "currency" ? "fee" : key;
    setErrors((e) => {
      if (!(errorKey in e) && !e.save) return e;
      const next = { ...e };
      delete next[errorKey as keyof Errors];
      delete next.save;
      return next;
    });
  };

  const setLink = (key: string, patch: Partial<LinkDraft>) => {
    setTouched(true);
    setErrors((e) => {
      if (!e.links) return e;
      const next = { ...e };
      delete next.links;
      return next;
    });
    setDraft((d) => ({ ...d, links: d.links.map((l) => (l.key === key ? { ...l, ...patch } : l)) }));
  };

  function validate() {
    const next: Errors = {};
    if (!draft.title.trim()) next.title = "Give the project a name.";
    const kept = draft.stages.filter((r) => r.name.trim());
    const stages = kept.map((r) => r.name.trim());
    const stageNotes = kept.map((r) => r.note.trim());
    // The current stage stays the same stage even if stages were moved around.
    const currentAt = kept.findIndex((r) => r.current);
    if (stages.length === 0) next.stages = "Keep at least one stage.";
    const fee = parseMoney(draft.fee, draft.currency);
    if (fee === "invalid") next.fee = "Type the fee as a number, like 1500 or 1500.50.";
    const terms = Number(draft.paymentTerms.trim() || "30");
    if (!Number.isInteger(terms) || terms < 0 || terms > 365) {
      next.paymentTerms = "Use a whole number of days, like 30.";
    }
    const links: ProjectLink[] = [];
    for (const l of draft.links) {
      if (!l.url.trim() && !l.label.trim()) continue;
      const url = normalizeUrl(l.url);
      if (!url) {
        next.links = `"${l.url || l.label}" doesn't look like a web address.`;
        break;
      }
      links.push({ label: l.label.trim() || new URL(url).hostname || url, url });
    }
    return { errors: next, fee: fee === "invalid" ? null : fee, terms, links, stages, stageNotes, currentAt };
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { errors: found, fee, terms, links, stages, stageNotes, currentAt } = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      let clientId: string | null = null;
      const clientName = draft.clientName.trim();
      if (clientName) {
        const existing = findClientByName(clients ?? [], clientName);
        clientId = existing ? existing.id : (await actions.createClient({ name: clientName })).id;
      }
      const fields = {
        title: draft.title,
        client_id: clientId,
        role: text(draft.role),
        stages,
        stage_notes: stageNotes,
        ...(project && currentAt >= 0 ? { stage: currentAt } : {}),
        summary: text(draft.summary),
        next_step: text(draft.nextStep),
        fee_amount: fee,
        fee_currency: fee !== null || draft.feeType !== "fixed" ? draft.currency : null,
        fee_type: draft.feeType,
        payment_status: draft.paymentStatus,
        invoice_date: draft.invoiceDate || null,
        payment_terms_days: terms,
        links,
        notes: text(draft.notes),
      };
      const saved = project
        ? await actions.updateProject(project.id, fields)
        : await actions.createProject(fields);

      // This page is kept in the background after leaving it, so start fresh next time.
      const template = matchTemplate(stages, own);
      if (template) window.localStorage.setItem(LAST_TEMPLATE_KEY, template.id);
      setTouched(false);
      setDraft(draftFrom(null, "", defaultCurrency, startingStages(profileField, own)));
      router.push(`/projects/${saved.id}`);
    } catch (e) {
      // Keep everything typed; just say what went wrong.
      setErrors({ save: `Couldn't save: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setSaving(false);
    }
  }

  async function toggleFinished() {
    if (!project) return;
    const finishing = project.status !== "done";
    await actions.setProjectStatus(project.id, finishing ? "done" : "active");
    if (finishing) celebrate(project.title);
    router.push(`/projects/${project.id}`);
  }

  async function remove() {
    if (!project) return;
    await actions.deleteProject(project.id);
    router.push("/board");
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <section className="space-y-5">
        <Field label="Project name" error={errors.title}>
          {(p) => (
            <input
              {...p}
              className="input"
              value={draft.title}
              onChange={(e) => set("title", e.target.value)}
              autoComplete="off"
              required
            />
          )}
        </Field>

        <Field label="Client" hint="Type a new client or pick one you've used before. Leave empty for personal work.">
          {(p) => (
            <>
              <input
                {...p}
                className="input"
                list={clientListId}
                value={draft.clientName}
                onChange={(e) => set("clientName", e.target.value)}
                autoComplete="off"
              />
              <datalist id={clientListId}>
                {(clients ?? []).map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </>
          )}
        </Field>

        <Field label="Your role" hint="For example FOH engineer, Session bassist, Musical director.">
          {(p) => (
            <input {...p} className="input" value={draft.role} onChange={(e) => set("role", e.target.value)} />
          )}
        </Field>

        <StagePicker rows={draft.stages} onChange={(rows) => set("stages", rows)} error={errors.stages} />

        <Field label="One-line summary">
          {(p) => (
            <input {...p} className="input" value={draft.summary} onChange={(e) => set("summary", e.target.value)} />
          )}
        </Field>

        <Field label="Next step (optional)" hint="Shown on the card instead of the next date.">
          {(p) => (
            <input {...p} className="input" value={draft.nextStep} onChange={(e) => set("nextStep", e.target.value)} />
          )}
        </Field>
      </section>

      <fieldset className="space-y-5 rounded-xl border border-line bg-surface p-4">
        <legend className="px-1 font-heading text-lg font-semibold">Fee</legend>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Field
            label="Fee"
            error={errors.fee}
            hint="For hourly or day-rate work, the total if you know it."
          >
            {(p) => (
              <input
                {...p}
                className="input"
                inputMode="decimal"
                value={draft.fee}
                onChange={(e) => set("fee", e.target.value)}
                autoComplete="off"
              />
            )}
          </Field>
          <Field label="Currency">
            {(p) => (
              <select {...p} className="input" value={draft.currency} onChange={(e) => set("currency", e.target.value)}>
                {currencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} – {c.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Fee type">
            {(p) => (
              <select
                {...p}
                className="input"
                value={draft.feeType}
                onChange={(e) => set("feeType", e.target.value as FeeType)}
              >
                {Object.entries(FEE_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        {showInvoice ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <Field label="Payment">
              {(p) => (
                <select
                  {...p}
                  className="input"
                  value={draft.paymentStatus}
                  onChange={(e) => set("paymentStatus", e.target.value as PaymentStatus)}
                >
                  {Object.entries(PAYMENT_STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Invoice date">
              {(p) => (
                <input
                  {...p}
                  type="date"
                  className="input"
                  value={draft.invoiceDate}
                  onChange={(e) => set("invoiceDate", e.target.value)}
                />
              )}
            </Field>
            <Field label="Payment terms (days)" error={errors.paymentTerms}>
              {(p) => (
                <input
                  {...p}
                  className="input"
                  inputMode="numeric"
                  value={draft.paymentTerms}
                  onChange={(e) => set("paymentTerms", e.target.value)}
                />
              )}
            </Field>
          </div>
        ) : (
          <p className="text-sm text-muted">
            You&apos;ll record the invoice when you mark the project finished.
          </p>
        )}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="font-heading text-lg font-semibold">Links</legend>
        <p className="text-sm text-muted">The brief, the file folder, drafts – anything you open often.</p>
        {draft.links.map((link, i) => (
          <div key={link.key} className="grid grid-cols-1 gap-2 rounded-xl border border-line bg-surface p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]">
            <label className="sr-only" htmlFor={`${link.key}-label`}>
              Link {i + 1} label
            </label>
            <input
              id={`${link.key}-label`}
              className="input"
              placeholder="Label, e.g. Brief"
              value={link.label}
              onChange={(e) => setLink(link.key, { label: e.target.value })}
            />
            <label className="sr-only" htmlFor={`${link.key}-url`}>
              Link {i + 1} address
            </label>
            <input
              id={`${link.key}-url`}
              className="input"
              inputMode="url"
              autoCapitalize="none"
              placeholder="Address, e.g. drive.google.com/…"
              value={link.url}
              onChange={(e) => setLink(link.key, { url: e.target.value })}
            />
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setTouched(true);
                setDraft((d) => ({ ...d, links: d.links.filter((l) => l.key !== link.key) }));
              }}
            >
              Remove<span className="sr-only"> link {i + 1}</span>
            </button>
          </div>
        ))}
        {errors.links && <p className="text-sm text-overdue">{errors.links}</p>}
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            setTouched(true);
            setDraft((d) => ({ ...d, links: [...d.links, { key: newLinkKey(), label: "", url: "" }] }));
          }}
        >
          + Add link
        </button>
      </fieldset>

      <Field label="Notes">
        {(p) => (
          <textarea
            {...p}
            className="input py-2"
            rows={5}
            value={draft.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
        )}
      </Field>

      {Object.keys(errors).length > 0 && (
        <p role="alert" className="text-overdue">
          {errors.save ?? "Please check the highlighted fields above."}
        </p>
      )}

      <div className="flex flex-wrap gap-3 border-t border-line pt-5">
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? "Saving…" : project ? "Save changes" : "Create project"}
        </button>
        <Link href="/board" className="btn-secondary no-underline">
          Cancel
        </Link>
        {project && (
          <>
            <button type="button" className="btn-secondary" onClick={toggleFinished}>
              {project.status === "done" ? "Reopen project" : "Mark finished"}
            </button>
            <span className="sm:ml-auto">
              <ConfirmDeleteButton
                label="Delete project"
                confirmLabel="Tap again to delete"
                armed={confirmDelete}
                onArm={() => setConfirmDelete(true)}
                onConfirm={remove}
              />
            </span>
          </>
        )}
      </div>
      {project && confirmDelete && (
        <p role="status" className="-mt-3 text-sm text-muted sm:text-right">
          This also deletes the project&apos;s dates.
        </p>
      )}
    </form>
  );
}
