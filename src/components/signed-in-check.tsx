import { requireUser } from "@/lib/supabase/server";

/**
 * Confirms with Supabase that the visitor is really signed in (sending them
 * to /sign-in if not) and shows which account they're using.
 */
export async function SignedInCheck() {
  const user = await requireUser();
  return <p className="text-sm text-muted">Signed in as {user.email ?? "your Google account"}</p>;
}
