"use client";

import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type Status =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent"; email: string }
  | { kind: "error"; message: string };

function callbackUrl() {
  // Keep the "?next=" part: the email template in the README adds
  // "&token_hash=..." to the end of this address.
  return `${window.location.origin}/auth/callback?next=/board`;
}

function deviceTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

export function SignInForm() {
  const searchParams = useSearchParams();
  const linkFailed = searchParams.get("error") === "link";
  const accountDeleted = searchParams.get("deleted") === "1";
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>(
    linkFailed
      ? {
          kind: "error",
          message: "That sign-in link didn't work. It may have expired or been used already. Ask for a new one below.",
        }
      : { kind: "idle" },
  );

  async function sendLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = email.trim();
    if (!address) return;
    setStatus({ kind: "sending" });
    const { error } = await createClient().auth.signInWithOtp({
      email: address,
      options: {
        emailRedirectTo: callbackUrl(),
        // Saved on the new user's profile so "today" matches their clock.
        data: { time_zone: deviceTimeZone() },
      },
    });
    setStatus(
      error
        ? { kind: "error", message: `We couldn't send the link: ${error.message}` }
        : { kind: "sent", email: address },
    );
  }

  async function signInWithGoogle() {
    setStatus({ kind: "sending" });
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl() },
    });
    if (error) {
      setStatus({ kind: "error", message: `Google sign-in didn't start: ${error.message}` });
    }
  }

  if (status.kind === "sent") {
    return (
      <div role="status" className="space-y-3">
        <h2 className="font-heading text-xl font-semibold">Check your email</h2>
        <p>
          We sent a sign-in link to <strong className="break-all">{status.email}</strong>. Open it on
          any device to sign in.
        </p>
        <button
          type="button"
          className="btn-secondary w-full"
          onClick={() => setStatus({ kind: "idle" })}
        >
          Use a different email
        </button>
      </div>
    );
  }

  const busy = status.kind === "sending";

  return (
    <div className="space-y-5">
      {accountDeleted && status.kind === "idle" && (
        <p role="status" className="rounded-lg bg-surface-2 px-3 py-2 text-sm">
          Your account and everything in it has been deleted.
        </p>
      )}
      <form onSubmit={sendLink} className="space-y-3">
        <label htmlFor="email" className="block font-medium">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="input"
          placeholder="you@example.com"
        />
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? "Sending…" : "Email me a sign-in link"}
        </button>
      </form>

      <div className="flex items-center gap-3 text-sm text-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>

      <button type="button" className="btn-secondary w-full" onClick={signInWithGoogle} disabled={busy}>
        <GoogleMark />
        Continue with Google
      </button>

      {status.kind === "error" && (
        <p role="alert" className="text-sm text-overdue">
          {status.message}
        </p>
      )}
    </div>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-5">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  );
}
