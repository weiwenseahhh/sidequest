import { useId, type ReactNode } from "react";

/** A labelled form row with optional help text and error message. */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => ReactNode;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ");
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block font-medium">
        {label}
      </label>
      {children({
        id,
        "aria-describedby": describedBy || undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-overdue">
          {error}
        </p>
      )}
    </div>
  );
}

/** A delete button that needs a second tap within a few seconds. */
export function ConfirmDeleteButton({
  label,
  confirmLabel,
  armed,
  onArm,
  onConfirm,
}: {
  label: string;
  confirmLabel: string;
  armed: boolean;
  onArm: () => void;
  onConfirm: () => void;
}) {
  return (
    <button
      type="button"
      onClick={armed ? onConfirm : onArm}
      className={`inline-flex min-h-11 items-center justify-center rounded-lg border px-4 font-medium ${
        armed
          ? "border-overdue bg-overdue text-overdue-ink"
          : "border-line bg-surface text-overdue hover:bg-surface-2"
      }`}
    >
      {armed ? confirmLabel : label}
    </button>
  );
}
