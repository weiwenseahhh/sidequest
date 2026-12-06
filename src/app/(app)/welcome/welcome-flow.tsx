"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Loading } from "@/components/loading";
import { StagePicker, toRows, type StageRow } from "@/components/forms/stage-picker";
import { useClients, useData, useProfile, useSyncStatus } from "@/lib/data/provider";
import { currencyOptions } from "@/lib/rules/money";
import { findClientByName } from "@/lib/rules/projects";
import {
  DEFAULT_TEMPLATE_ID,
  STAGE_TEMPLATES,
  TEMPLATE_GROUPS,
  templateById,
} from "@/lib/rules/stage-templates";

const LAST_TEMPLATE_KEY = "sidequest:last-template";
const STEPS = 3;

/**
 * First run, in three short steps: what you do (sets the stages new
 * projects start with), your first client, your first project.
 * Every step can be skipped.
 */
export function WelcomeFlow() {
  const router = useRouter();
  const { actions } = useData();
  const profile = useProfile();
  const status = useSyncStatus();
  const clients = useClients();

  const [step, setStep] = useState(1);
  const [field, setField] = useState<string | null>(null);
  const [currency, setCurrency] = useState<string | null>(null);
  const [clientName, setClientName] = useState("");
  const [clientId, setClientId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [role, setRole] = useState("");
  const [stages, setStages] = useState<StageRow[]>(() => toRows(templateById(DEFAULT_TEMPLATE_ID)!.stages));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  // Pages stay alive in the background: start from the top next time.
  useLayoutEffect(
    () => () => {
      setStep(1);
      setError(null);
    },
    [],
  );
  // Move focus to the new step's question so screen readers announce it.
  useEffect(() => heading.current?.focus(), [step]);

  const currencies = useMemo(() => currencyOptions(), []);
  const chosenField = field ?? (templateById(profile?.field) ? profile!.field! : DEFAULT_TEMPLATE_ID);
  const chosenCurrency = currency ?? profile?.currency ?? "USD";

  if (!profile) {
    return status?.loaded ? (
      <p className="text-muted">Couldn&apos;t load your settings. Check your connection.</p>
    ) : (
      <Loading what="your settings" />
    );
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  const skipAll = () =>
    run(async () => {
      await actions.updateProfile({ setup_done: true });
      router.replace("/board");
    });

  const saveWork = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await actions.updateProfile({ field: chosenField, currency: chosenCurrency });
      setStages(toRows(templateById(chosenField)!.stages));
      setStep(2);
    });
  };

  const saveClient = (event: FormEvent | null) => {
    event?.preventDefault();
    const name = clientName.trim();
    void run(async () => {
      if (!name) {
        setClientId(null);
      } else if (clientId) {
        await actions.updateClient(clientId, { name });
      } else {
        const existing = findClientByName(clients ?? [], name);
        setClientId(existing ? existing.id : (await actions.createClient({ name })).id);
      }
      setStep(3);
    });
  };

  const saveProject = (event: FormEvent) => {
    event.preventDefault();
    const names = stages.map((r) => r.name.trim()).filter(Boolean);
    if (!title.trim()) return setError("Give the project a name, or skip this step.");
    if (names.length === 0) return setError("Add at least one stage.");
    void run(async () => {
      const project = await actions.createProject({
        title: title.trim(),
        client_id: clientId,
        role: role.trim() || null,
        stages: names,
      });
      await actions.updateProfile({ setup_done: true });
      window.localStorage.setItem(LAST_TEMPLATE_KEY, chosenField);
      router.replace(`/projects/${project.id}`);
    });
  };

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-muted">
          Getting started · step {step} of {STEPS}
        </p>
        <button type="button" className="text-sm text-muted underline" disabled={busy} onClick={() => void skipAll()}>
          Skip setup
        </button>
      </div>
      <div aria-hidden="true" className="flex gap-1.5">
        {Array.from({ length: STEPS }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < step ? "bg-accent" : "bg-surface-2"}`} />
        ))}
      </div>

      {step === 1 && (
        <form onSubmit={saveWork} className="space-y-5">
          <div className="space-y-1">
            <h1 ref={heading} tabIndex={-1} className="font-heading text-2xl font-semibold tracking-tight outline-none">
              Welcome to Sidequest. What kind of work do you do?
            </h1>
            <p className="text-muted">
              Your projects will start with stages that fit it. You can change them for any project, or in Settings.
            </p>
          </div>
          <WorkChoice value={chosenField} onChange={setField} />
          <CurrencySelect currencies={currencies} value={chosenCurrency} onChange={setCurrency} />
          <StepError error={error} />
          <button type="submit" className="btn-primary" disabled={busy}>
            Next
          </button>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={saveClient} className="space-y-5">
          <div className="space-y-1">
            <h1 ref={heading} tabIndex={-1} className="font-heading text-2xl font-semibold tracking-tight outline-none">
              Who are you working for?
            </h1>
            <p className="text-muted">A band, artist, venue, label, production company or person.</p>
          </div>
          <TextField label="Client name" value={clientName} onChange={setClientName} />
          <StepError error={error} />
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" className="btn-primary" disabled={busy}>
              Next
            </button>
            <button type="button" className="btn-secondary" onClick={() => setStep(1)}>
              Back
            </button>
            <button
              type="button"
              className="text-sm text-muted underline"
              disabled={busy}
              onClick={() => {
                setClientName("");
                setClientId(null);
                setStep(3);
              }}
            >
              No client for now
            </button>
          </div>
        </form>
      )}

      {step === 3 && (
        <form onSubmit={saveProject} noValidate className="space-y-5">
          <div className="space-y-1">
            <h1 ref={heading} tabIndex={-1} className="font-heading text-2xl font-semibold tracking-tight outline-none">
              What&apos;s the job?
            </h1>
            <p className="text-muted">
              Start with the one you&apos;re most worried about
              {clientName.trim() ? ` for ${clientName.trim()}` : ""}. You can add its dates next.
            </p>
          </div>
          <TextField
            label="Project name"
            hint="For example Album mix, Spring tour, Theatre run."
            value={title}
            onChange={(v) => {
              setTitle(v);
              setError(null);
            }}
          />
          <TextField
            label="Your role (optional)"
            hint="For example FOH engineer, Session bassist, Musical director."
            value={role}
            onChange={setRole}
          />
          <StagePicker rows={stages} onChange={setStages} />
          <StepError error={error} />
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" className="btn-primary" disabled={busy}>
              Create project
            </button>
            <button type="button" className="btn-secondary" onClick={() => setStep(2)}>
              Back
            </button>
            <button type="button" className="text-sm text-muted underline" disabled={busy} onClick={() => void skipAll()}>
              I&apos;ll do this later
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function WorkChoice({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const name = useId();
  return (
    <fieldset className="space-y-4">
      <legend className="sr-only">Your work</legend>
      {[...TEMPLATE_GROUPS.filter((g) => g !== "General"), "General" as const].map((group) => (
        <div key={group} className="space-y-2">
          <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">
            {group === "General" ? "Something else" : group}
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {STAGE_TEMPLATES.filter((t) => t.group === group).map((t) => (
              <label
                key={t.id}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${
                  value === t.id ? "border-accent bg-surface-2" : "border-line bg-surface hover:bg-surface-2"
                }`}
              >
                <input
                  type="radio"
                  name={name}
                  value={t.id}
                  checked={value === t.id}
                  onChange={() => onChange(t.id)}
                  className="mt-1 size-4 accent-[var(--accent)]"
                />
                <span className="min-w-0">
                  <span className="block font-medium">{t.name}</span>
                  <span className="block text-sm text-muted">{t.stages.join(" → ")}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}

function CurrencySelect({
  currencies,
  value,
  onChange,
}: {
  currencies: { code: string; name: string }[];
  value: string;
  onChange: (code: string) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block font-medium">
        Currency you usually charge in
      </label>
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {currencies.map((c) => (
          <option key={c.code} value={c.code}>
            {c.code} – {c.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function TextField({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block font-medium">
        {label}
      </label>
      <input
        id={id}
        className="input"
        value={value}
        autoComplete="off"
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

function StepError({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="text-sm text-overdue">
      {error}
    </p>
  );
}
