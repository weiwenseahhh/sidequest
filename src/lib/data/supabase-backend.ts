import type { SupabaseClient } from "@supabase/supabase-js";
import type { SyncBackend } from "./sync";

/** The real backend: Supabase, protected by the database's privacy rules. */
export function supabaseBackend(supabase: SupabaseClient): SyncBackend {
  return {
    async upsert(table, rows) {
      const { error } = await supabase.from(table).upsert(rows, { onConflict: "id" });
      return { error: error?.message ?? null };
    },
    async pullSince(table, since, from, to) {
      let query = supabase.from(table).select("*");
      if (since) query = query.gt("updated_at", since);
      const { data, error } = await query
        .order("updated_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to);
      return { rows: (data as Record<string, unknown>[]) ?? [], error: error?.message ?? null };
    },
  };
}
