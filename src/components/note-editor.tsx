"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

/**
 * A note you can read, add, change or clear in place. Save with the button
 * or Ctrl/⌘ + Enter.
 */
export function NoteEditor({
  text,
  label,
  addLabel,
  placeholder,
  onSave,
}: {
  text: string;
  /** What the note is for, e.g. "Note for Mixing" (used for the text box and buttons). */
  label: string;
  addLabel: string;
  placeholder?: string;
  onSave: (text: string) => Promise<unknown>;
}) {
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);

  // Pages stay alive in the background: stop editing on the way out.
  useLayoutEffect(() => () => setEditing(false), []);
  useEffect(() => {
    if (editing) {
      const el = box.current;
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    } else if (wasEditing.current) {
      opener.current?.focus();
    }
    wasEditing.current = editing;
  }, [editing]);

  async function save(value: string) {
    setSaving(true);
    setError(null);
    try {
      await onSave(value.trim());
      setEditing(false);
    } catch (e) {
      setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return text ? (
      <div className="space-y-1">
        <p className="whitespace-pre-line break-words">{text}</p>
        <button
          ref={opener}
          type="button"
          aria-label={`Edit ${label.toLowerCase()}`}
          className="min-h-11 text-sm font-medium text-accent-text underline-offset-2 hover:underline"
          onClick={() => {
            setDraft(text);
            setEditing(true);
          }}
        >
          Edit note
        </button>
      </div>
    ) : (
      <button
        ref={opener}
        type="button"
        className="min-h-11 text-sm font-medium text-accent-text underline-offset-2 hover:underline"
        onClick={() => {
          setDraft("");
          setEditing(true);
        }}
      >
        {addLabel}
      </button>
    );
  }

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        void save(draft);
      }}
    >
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <textarea
        ref={box}
        id={id}
        rows={4}
        className="input min-h-28 py-2"
        placeholder={placeholder}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            void save(draft);
          }
          if (e.key === "Escape") setEditing(false);
        }}
      />
      {error && (
        <p role="alert" className="text-sm text-overdue">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="btn-primary" disabled={saving}>
          Save note
        </button>
        <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>
          Cancel
        </button>
        {text && (
          <button
            type="button"
            className="ml-auto text-sm text-overdue underline"
            disabled={saving}
            onClick={() => void save("")}
          >
            Delete note
          </button>
        )}
      </div>
    </form>
  );
}
