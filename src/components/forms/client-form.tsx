"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties, type FormEvent, useRef } from "react";
import { useClients, useData } from "@/lib/data/provider";
import type { Client } from "@/lib/data/types";
import { CLIENT_COLOR_NAMES, clientColor } from "@/lib/palette";
import { findClientByName, pickClientColor } from "@/lib/rules/projects";
import { ConfirmDeleteButton, Field } from "./fields";

type Draft = {
  name: string;
  color: number | null; // null = choose automatically
  contactName: string;
  email: string;
  phone: string;
  notes: string;
};

const draftFrom = (client: Client | null): Draft => ({
  name: client?.name ?? "",
  color: client?.color ?? null,
  contactName: client?.contact_name ?? "",
  email: client?.email ?? "",
  phone: client?.phone ?? "",
  notes: client?.notes ?? "",
});

const text = (value: string) => (value.trim() === "" ? null : value.trim());

/** New client (client = null) or edit client. */
export function ClientForm({ client }: { client: Client | null }) {
  const router = useRouter();
  const { actions } = useData();
  const clients = useClients();
  const [draft, setDraft] = useState<Draft>(() => draftFrom(client));
  // A ref, not state: the fill-in below can run a moment after the first
  // keystroke, and must already see that typing has started.
  const touched = useRef(false);
  const setTouched = (value: boolean) => {
    touched.current = value;
  };
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (touched.current) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync the untouched form with loaded data
    setDraft(draftFrom(client));
  }, [client]);

  useEffect(() => {
    if (!confirmDelete) return;
    const t = setTimeout(() => setConfirmDelete(false), 4000);
    return () => clearTimeout(t);
  }, [confirmDelete]);

  const autoColor = pickClientColor(clients ?? []);
  const shownColor = draft.color ?? autoColor;

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setTouched(true);
    setDraft((d) => ({ ...d, [key]: value }));
    if (key === "name") setError(null);
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name) {
      setError("Give the client a name.");
      return;
    }
    const clash = findClientByName(clients ?? [], name);
    if (clash && clash.id !== client?.id) {
      setError(`You already have a client called "${clash.name}".`);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const fields = {
        name,
        color: shownColor,
        contact_name: text(draft.contactName),
        email: text(draft.email),
        phone: text(draft.phone),
        notes: text(draft.notes),
      };
      if (client) await actions.updateClient(client.id, fields);
      else await actions.createClient(fields);
      setTouched(false);
      setDraft(draftFrom(null));
      router.push("/clients");
    } catch (e) {
      setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!client) return;
    await actions.deleteClient(client.id);
    router.push("/clients");
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <Field label="Client name" error={error && !draft.name.trim() ? error : undefined}>
        {(p) => (
          <input
            {...p}
            className="input"
            value={draft.name}
            onChange={(e) => set("name", e.target.value)}
            autoComplete="off"
            required
          />
        )}
      </Field>

      <fieldset>
        <legend className="mb-2 font-medium">Colour</legend>
        <div className="flex flex-wrap gap-2">
          {CLIENT_COLOR_NAMES.map((name, i) => {
            const selected = shownColor === i;
            return (
              <label
                key={name}
                className="relative flex size-11 cursor-pointer items-center justify-center rounded-full has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-text"
                style={{ "--swatch": clientColor(i) } as CSSProperties}
              >
                <input
                  type="radio"
                  name="client-colour"
                  value={i}
                  checked={selected}
                  onChange={() => set("color", i)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`size-8 rounded-full bg-[var(--swatch)] ${
                    selected ? "ring-2 ring-text ring-offset-2 ring-offset-bg" : ""
                  }`}
                />
                <span className="sr-only">{name}</span>
              </label>
            );
          })}
        </div>
        <p className="mt-2 text-sm text-muted">
          {CLIENT_COLOR_NAMES[shownColor]}
          {draft.color === null && !client ? " (picked for you – tap another to change)" : ""}
        </p>
      </fieldset>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Contact name">
          {(p) => (
            <input {...p} className="input" value={draft.contactName} onChange={(e) => set("contactName", e.target.value)} />
          )}
        </Field>
        <Field label="Email">
          {(p) => (
            <input
              {...p}
              type="email"
              inputMode="email"
              autoCapitalize="none"
              className="input"
              value={draft.email}
              onChange={(e) => set("email", e.target.value)}
            />
          )}
        </Field>
        <Field label="Phone">
          {(p) => (
            <input {...p} type="tel" className="input" value={draft.phone} onChange={(e) => set("phone", e.target.value)} />
          )}
        </Field>
      </div>

      <Field label="Notes">
        {(p) => (
          <textarea {...p} rows={4} className="input py-2" value={draft.notes} onChange={(e) => set("notes", e.target.value)} />
        )}
      </Field>

      {error && (
        <p role="alert" className="text-overdue">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-3 border-t border-line pt-5">
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? "Saving…" : client ? "Save changes" : "Add client"}
        </button>
        <Link href="/clients" className="btn-secondary no-underline">
          Cancel
        </Link>
        {client && (
          <span className="sm:ml-auto">
            <ConfirmDeleteButton
              label="Delete client"
              confirmLabel="Tap again to delete"
              armed={confirmDelete}
              onArm={() => setConfirmDelete(true)}
              onConfirm={remove}
            />
          </span>
        )}
      </div>
      {client && confirmDelete && (
        <p role="status" className="-mt-3 text-sm text-muted sm:text-right">
          Their projects stay, just without a client.
        </p>
      )}
    </form>
  );
}
