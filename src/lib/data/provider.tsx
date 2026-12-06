"use client";

import { Loading } from "@/components/loading";
import { useLiveQuery } from "dexie-react-hooks";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { Celebration } from "@/components/celebration";
import { createClient } from "@/lib/supabase/client";
import { DataActions } from "./actions";
import { SidequestDB, localDbName } from "./db";
import { SaveErrorNotice, reportingFailures } from "./save-errors";
import { supabaseBackend } from "./supabase-backend";
import { SyncEngine, type SyncStatus } from "./sync";
import { SYNCED_TABLES } from "./types";

type DataContextValue = {
  userId: string;
  db: SidequestDB;
  sync: SyncEngine;
  actions: DataActions;
};

const DataContext = createContext<DataContextValue | null>(null);

const RETRY_EVERY_MS = 60_000;

/**
 * Opens this person's on-device data, keeps it in sync with Supabase, and
 * makes it available to every signed-in screen.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<DataContextValue | null>(null);
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    const cleanups: Array<() => void> = [];
    const supabase = createClient();

    (async () => {
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user.id;
      if (!userId) {
        router.replace("/sign-in");
        return;
      }
      const db = new SidequestDB(localDbName(userId));
      const loadedBefore = Boolean(await db.meta.get("loaded"));
      if (cancelled) return;

      const sync = new SyncEngine(db, supabaseBackend(supabase), loadedBefore);
      const actions = reportingFailures(new DataActions(db, sync, userId));
      setValue({ userId, db, sync, actions });

      // When to sync: now, when the connection returns, when the app comes
      // back to the front, every minute, and when another device changes something.
      void sync.sync();
      const online = () => {
        sync.setOffline(false);
        void sync.sync();
      };
      const offline = () => sync.setOffline(true);
      const visible = () => {
        if (document.visibilityState === "visible") void sync.sync();
      };
      window.addEventListener("online", online);
      window.addEventListener("offline", offline);
      document.addEventListener("visibilitychange", visible);
      const timer = setInterval(() => void sync.sync(), RETRY_EVERY_MS);

      let channel = supabase.channel(`changes-${userId}`);
      for (const table of SYNCED_TABLES) {
        channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, () =>
          sync.scheduleSync(500),
        );
      }
      channel.subscribe();

      cleanups.push(() => {
        window.removeEventListener("online", online);
        window.removeEventListener("offline", offline);
        document.removeEventListener("visibilitychange", visible);
        clearInterval(timer);
        void supabase.removeChannel(channel);
        sync.dispose();
        db.close();
      });
    })();

    return () => {
      cancelled = true;
      cleanups.forEach((fn) => fn());
    };
  }, [router]);

  if (!value) {
    return <Loading what="your board" />;
  }
  return (
    <DataContext.Provider value={value}>
      {children}
      <SaveErrorNotice />
      <Celebration />
    </DataContext.Provider>
  );
}

export function useData() {
  const value = useContext(DataContext);
  if (!value) throw new Error("useData must be used inside <DataProvider>");
  return value;
}

/** The current sync status (pending changes, offline, errors). */
export function useSyncStatus(): SyncStatus | null {
  const value = useContext(DataContext);
  return useSyncExternalStore(
    value?.sync.subscribe ?? noopSubscribe,
    value?.sync.getStatus ?? nullStatus,
    nullStatus,
  );
}

const noopSubscribe = () => () => {};
const nullStatus = () => null;

/** All clients that haven't been deleted, A–Z. `undefined` while loading. */
export function useClients() {
  const { db } = useData();
  return useLiveQuery(
    async () =>
      (await db.clients.toArray())
        .filter((c) => !c.deleted_at)
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" })),
    [db],
  );
}

/** All projects that haven't been deleted. `undefined` while loading. */
export function useProjects() {
  const { db } = useData();
  return useLiveQuery(async () => (await db.projects.toArray()).filter((p) => !p.deleted_at), [db]);
}

export function useProject(id: string) {
  const { db } = useData();
  return useLiveQuery(async () => (await db.projects.get(id)) ?? null, [db, id]);
}

export function useClient(id: string) {
  const { db } = useData();
  return useLiveQuery(async () => (await db.clients.get(id)) ?? null, [db, id]);
}

/** All dates (items) that haven't been deleted. `undefined` while loading. */
export function useItems() {
  const { db } = useData();
  return useLiveQuery(async () => (await db.items.toArray()).filter((i) => !i.deleted_at), [db]);
}

/** Ticks, skips and one-off changes for repeating items. */
export function useItemExceptions() {
  const { db } = useData();
  return useLiveQuery(
    async () => (await db.item_exceptions.toArray()).filter((e) => !e.deleted_at),
    [db],
  );
}

export function useItem(id: string) {
  const { db } = useData();
  return useLiveQuery(async () => (await db.items.get(id)) ?? null, [db, id]);
}

/** The person's profile (currency etc.), or null if it hasn't arrived yet. */
export function useProfile() {
  const { db } = useData();
  return useLiveQuery(async () => (await db.profiles.toArray())[0] ?? null, [db]);
}

/** The person's own stage templates, A–Z. `undefined` while loading. */
export function useStageTemplates() {
  const { db } = useData();
  return useLiveQuery(
    async () =>
      (await db.stage_templates.toArray())
        .filter((t) => !t.deleted_at)
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" })),
    [db],
  );
}
