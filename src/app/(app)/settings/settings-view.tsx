"use client";

import Link from "next/link";
import { Loading } from "@/components/loading";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { clearSavedPages } from "@/components/service-worker";
import { SignOutButton } from "@/components/sign-out-button";
import { StageEditor, toRows, type StageRow } from "@/components/forms/stage-picker";
import { deleteAllLocalData } from "@/lib/data/db";
import { useData, useProfile, useStageTemplates } from "@/lib/data/provider";
import type { Profile, StageTemplateRow } from "@/lib/data/types";
import type { ProfileInput } from "@/lib/data/actions";
import { today } from "@/lib/rules/dates";
import { clientsCsv, datesCsv, exportJson, projectsCsv } from "@/lib/rules/export";
import { currencyOptions } from "@/lib/rules/money";
import {
  DEFAULT_TEMPLATE_ID,
  STAGE_TEMPLATES,
  TEMPLATE_GROUPS,
  ownTemplates,
  type StageTemplate,
} from "@/lib/rules/stage-templates";
import { createClient } from "@/lib/supabase/client";

export function SettingsView() {
  const profile = useProfile();

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">Settings</h1>
      {profile ? (
        <>
          <WorkSettings profile={profile} />
        </>
      ) : (
        <Loading what="your settings" />
      )}
      <Templates />
      <Export />
      <Account />
    </div>
  );
}

function Section({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="space-y-1">
        <h2 id={id} className="font-heading text-lg font-semibold">
          {title}
        </h2>
        {intro && <p className="text-sm text-muted">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

/** Saves one profile change straight away and says so. */
function useSaveProfile() {
  const { actions } = useData();
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  useEffect(() => {
    if (!note || note.error) return;
    const t = setTimeout(() => setNote(null), 2500);
    return () => clearTimeout(t);
  }, [note]);
  const save = async (patch: ProfileInput) => {
    try {
      await actions.updateProfile(patch);
      setNote({ text: "Saved" });
    } catch (e) {
      setNote({ text: `Couldn't save: ${e instanceof Error ? e.message : String(e)}`, error: true });
    }
  };
  const status = (
    <p role="status" className={`min-h-5 text-sm ${note?.error ? "text-overdue" : "text-muted"}`}>
      {note?.text ?? ""}
    </p>
  );
  return { save, status };
}

function WorkSettings({ profile }: { profile: Profile }) {
  const { save, status } = useSaveProfile();
  const saved = useStageTemplates();
  const own = useMemo(() => ownTemplates(saved), [saved]);
  const currencies = useMemo(() => currencyOptions(), []);
  const fieldId = useId();
  const currencyId = useId();

  const field = profile.field && [...own, ...STAGE_TEMPLATES].some((t) => t.id === profile.field)
    ? profile.field
    : DEFAULT_TEMPLATE_ID;

  return (
    <Section title="Your work">
      <div className="space-y-1.5">
        <label htmlFor={fieldId} className="block font-medium">
          Stages for new projects
        </label>
        <TemplateSelect
          id={fieldId}
          own={own}
          value={field}
          onChange={(value) => void save({ field: value })}
        />
        <p className="text-sm text-muted">
          New projects start with these stages. You can still pick others for each project.
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={currencyId} className="block font-medium">
          Currency
        </label>
        <select
          id={currencyId}
          className="input"
          value={profile.currency}
          onChange={(e) => void save({ currency: e.target.value })}
        >
          {currencies.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code} – {c.name}
            </option>
          ))}
        </select>
        <p className="text-sm text-muted">Used for totals and new fees. Fees you&apos;ve already added keep theirs.</p>
      </div>

      {status}
    </Section>
  );
}

export function TemplateSelect({
  id,
  own,
  value,
  onChange,
}: {
  id: string;
  own: StageTemplate[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {TEMPLATE_GROUPS.map((group) => (
        <optgroup key={group} label={group}>
          {STAGE_TEMPLATES.filter((t) => t.group === group).map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </optgroup>
      ))}
      {own.length > 0 && (
        <optgroup label="Your own">
          {own.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </optgroup>
      )}
    </select>
  );
}

// --- stage templates ---------------------------------------------------------

type Editing = { id: string | null; name: string; rows: StageRow[] } | null;

function Templates() {
  const { actions } = useData();
  const saved = useStageTemplates();
  const [editing, setEditing] = useState<Editing>(null);
  const [armed, setArmed] = useState<string | null>(null);
  // Pages stay alive in the background: close the editor on the way out.
  useLayoutEffect(() => () => setEditing(null), []);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(null), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  const startNew = (from?: { name: string; stages: string[] }) =>
    setEditing({
      id: null,
      name: from ? `${from.name} (my version)` : "",
      rows: toRows(from ? from.stages : ["", "", ""]),
    });

  return (
    <Section
      title="Stage templates"
      intro="Save the stages you use again and again. They appear in the Stages list on every project."
    >
      {editing ? (
        <TemplateForm
          key={editing.id ?? "new"}
          editing={editing}
          onDone={() => setEditing(null)}
          onSave={async (name, stages) => {
            if (editing.id) await actions.updateTemplate(editing.id, { name, stages });
            else await actions.createTemplate({ name, stages });
            setEditing(null);
          }}
        />
      ) : (
        <>
          <div className="space-y-2">
            <h3 className="font-medium">Your templates</h3>
            {!saved ? (
              <p className="text-sm text-muted">Loading…</p>
            ) : saved.length === 0 ? (
              <p className="text-sm text-muted">None yet.</p>
            ) : (
              <ul className="divide-y divide-line rounded-lg border border-line">
                {saved.map((t: StageTemplateRow) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{t.name}</p>
                      <p className="text-sm text-muted">{t.stages.join(" → ")}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className="btn-secondary min-h-11 px-3 text-sm"
                        aria-label={`Edit ${t.name}`}
                        onClick={() => setEditing({ id: t.id, name: t.name, rows: toRows(t.stages) })}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        aria-label={armed === t.id ? `Really delete ${t.name}` : `Delete ${t.name}`}
                        className={`min-h-11 rounded-lg border px-3 text-sm font-medium ${
                          armed === t.id
                            ? "border-overdue bg-overdue text-overdue-ink"
                            : "border-line text-overdue hover:bg-surface-2"
                        }`}
                        onClick={() => {
                          if (armed !== t.id) return setArmed(t.id);
                          setArmed(null);
                          void actions.deleteTemplate(t.id);
                        }}
                      >
                        {armed === t.id ? "Tap again to delete" : "Delete"}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" className="btn-primary" onClick={() => startNew()}>
              + New template
            </button>
            <p className="text-sm text-muted">Projects already using a template keep their stages if you change or delete it.</p>
          </div>

          <details className="rounded-lg border border-line">
            <summary className="flex min-h-11 cursor-pointer items-center px-3 font-medium">
              Built-in templates ({STAGE_TEMPLATES.length})
            </summary>
            <ul className="divide-y divide-line border-t border-line">
              {STAGE_TEMPLATES.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {t.name} <span className="text-sm font-normal text-muted">· {t.group}</span>
                    </p>
                    <p className="text-sm text-muted">{t.stages.join(" → ")}</p>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary min-h-11 px-3 text-sm"
                    aria-label={`Copy ${t.name} and change it`}
                    onClick={() => startNew(t)}
                  >
                    Copy &amp; change
                  </button>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </Section>
  );
}

function TemplateForm({
  editing,
  onSave,
  onDone,
}: {
  editing: NonNullable<Editing>;
  onSave: (name: string, stages: string[]) => Promise<void>;
  onDone: () => void;
}) {
  const nameId = useId();
  const [name, setName] = useState(editing.name);
  const [rows, setRows] = useState(editing.rows);
  const [error, setError] = useState<string | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  useEffect(() => nameInput.current?.focus(), []);

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const stages = rows.map((r) => r.name.trim()).filter(Boolean);
        if (!name.trim()) return setError("Give the template a name.");
        if (stages.length === 0) return setError("Add at least one stage.");
        try {
          await onSave(name, stages);
        } catch (err) {
          setError(`Couldn't save: ${err instanceof Error ? err.message : String(err)}`);
        }
      }}
    >
      <h3 className="font-medium">{editing.id ? "Edit template" : "New template"}</h3>
      <div className="space-y-1.5">
        <label htmlFor={nameId} className="block font-medium">
          Template name
        </label>
        <input
          ref={nameInput}
          id={nameId}
          className="input"
          value={name}
          placeholder="For example Festival FOH"
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
        />
      </div>
      <fieldset className="space-y-1.5">
        <legend className="font-medium">Stages</legend>
        <StageEditor
          rows={rows}
          onChange={(next) => {
            setRows(next);
            setError(null);
          }}
        />
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-overdue">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn-primary">
          Save template
        </button>
        <button type="button" className="btn-secondary" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// --- export ------------------------------------------------------------------

function download(filename: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Export() {
  const { db } = useData();
  const [error, setError] = useState<string | null>(null);

  async function run(kind: "json" | "projects" | "dates" | "clients") {
    setError(null);
    try {
      const [profiles, clients, projects, items, item_exceptions, stage_templates] = await Promise.all([
        db.profiles.toArray(),
        db.clients.toArray(),
        db.projects.toArray(),
        db.items.toArray(),
        db.item_exceptions.toArray(),
        db.stage_templates.toArray(),
      ]);
      const stamp = today();
      // A byte-order mark so Excel reads accents and symbols correctly.
      const csv = (name: string, text: string) =>
        download(`sidequest-${name}-${stamp}.csv`, `﻿${text}`, "text/csv;charset=utf-8");
      if (kind === "json") {
        download(
          `sidequest-export-${stamp}.json`,
          exportJson({ profile: profiles[0] ?? null, clients, projects, items, item_exceptions, stage_templates }),
          "application/json",
        );
      } else if (kind === "projects") csv("projects", projectsCsv(projects, clients));
      else if (kind === "dates") csv("dates", datesCsv(items, projects, clients));
      else csv("clients", clientsCsv(clients));
    } catch (e) {
      setError(`Couldn't export: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return (
    <Section
      title="Export your data"
      intro="Download a copy of everything on this device. Spreadsheets open in Excel, Numbers or Google Sheets; the full file has everything, for keeping or moving."
    >
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={() => void run("json")}>
          Everything (JSON)
        </button>
        <button type="button" className="btn-secondary" onClick={() => void run("projects")}>
          Projects (CSV)
        </button>
        <button type="button" className="btn-secondary" onClick={() => void run("dates")}>
          Dates (CSV)
        </button>
        <button type="button" className="btn-secondary" onClick={() => void run("clients")}>
          Clients (CSV)
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-overdue">
          {error}
        </p>
      )}
    </Section>
  );
}

// --- account -----------------------------------------------------------------

const CONFIRM_WORD = "DELETE";

function Account() {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirmId = useId();
  useLayoutEffect(
    () => () => {
      setOpen(false);
      setTyped("");
    },
    [],
  );

  async function deleteAccount() {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error: rpcError } = await supabase.rpc("delete_my_account");
    if (rpcError) {
      setBusy(false);
      setError(
        /delete_my_account/.test(rpcError.message)
          ? "Deleting accounts isn't set up on the server yet (the step 6 database update hasn't been run). Nothing was deleted."
          : `Couldn't delete your account: ${rpcError.message}. Nothing was deleted. Check your connection and try again.`,
      );
      return;
    }
    await Promise.all([deleteAllLocalData(), clearSavedPages()]).catch(() => undefined);
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    // A full page load, so nothing from the deleted account stays in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/sign-in?deleted=1");
  }

  return (
    <Section
      title="Account"
      intro={
        <>
          What&apos;s stored, who can see it and how stats are counted:{" "}
          <Link href="/privacy" className="font-medium text-accent-text">
            Privacy
          </Link>
          .
        </>
      }
    >
      <SignOutButtonRow />
      <div className="space-y-3 border-t border-line pt-4">
        <h3 className="font-medium">Delete your account</h3>
        {!open ? (
          <>
            <p className="text-sm text-muted">
              Deletes your account and every client, project, date and template in it, on every device. This
              can&apos;t be undone, so export your data first if you might want it.
            </p>
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 font-medium text-overdue hover:bg-surface-2"
              onClick={() => setOpen(true)}
            >
              Delete my account…
            </button>
          </>
        ) : (
          <form
            className="space-y-3 rounded-lg border-2 border-overdue p-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.trim().toUpperCase() === CONFIRM_WORD) void deleteAccount();
            }}
          >
            <p className="font-medium">
              This permanently deletes everything in Sidequest for this account. It can&apos;t be undone.
            </p>
            <div className="space-y-1.5">
              <label htmlFor={confirmId} className="block text-sm font-medium">
                Type {CONFIRM_WORD} to confirm
              </label>
              <input
                id={confirmId}
                className="input w-48"
                autoComplete="off"
                autoCapitalize="characters"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-overdue">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={busy || typed.trim().toUpperCase() !== CONFIRM_WORD}
                className="inline-flex min-h-11 items-center rounded-lg border border-overdue bg-overdue px-4 font-medium text-overdue-ink disabled:opacity-40"
              >
                {busy ? "Deleting…" : "Delete everything"}
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setOpen(false);
                  setTyped("");
                  setError(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </Section>
  );
}

function SignOutButtonRow() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted">Sign out of Sidequest on this device.</p>
      <SignOutButton className="btn-secondary" />
    </div>
  );
}
