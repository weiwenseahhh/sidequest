/**
 * Privacy test: user B must never be able to read or change user A's rows.
 *
 * It builds a brand-new, throwaway Postgres database, applies the same
 * migrations you run on Supabase (supabase/migrations), signs in as two
 * different users and tries everything user B shouldn't be able to do.
 *
 * Needs a Postgres server. Set TEST_DATABASE_URL to an admin connection, e.g.
 *   TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres npm run test:privacy
 * Without it, this test is skipped (so `npm test` still works on any machine).
 */
import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const adminUrl = process.env.TEST_DATABASE_URL;
const root = path.resolve(__dirname, "../..");

const TABLES = [
  "profiles",
  "clients",
  "projects",
  "items",
  "item_exceptions",
  "stage_templates",
] as const;

const userA = randomUUID();
const userB = randomUUID();

const ids = {
  client: randomUUID(),
  project: randomUUID(),
  item: randomUUID(),
  exception: randomUUID(),
  template: randomUUID(),
};

let admin: Client;
let db: Client;
const dbName = `sidequest_privacy_${Date.now()}`;

/** Run queries as a signed-in user (role "authenticated" + their user id), then roll back. */
async function asUser<T>(userId: string | null, fn: (c: Client) => Promise<T>): Promise<T> {
  await db.query("begin");
  try {
    if (userId) {
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: userId, role: "authenticated" }),
      ]);
    } else {
      await db.query("set local role anon");
    }
    return await fn(db);
  } finally {
    await db.query("rollback");
  }
}

/** Same as asUser, but keeps the changes. */
async function asUserCommit<T>(userId: string, fn: (c: Client) => Promise<T>): Promise<T> {
  await db.query("begin");
  try {
    await db.query("set local role authenticated");
    await db.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ sub: userId, role: "authenticated" }),
    ]);
    const result = await fn(db);
    await db.query("commit");
    return result;
  } catch (error) {
    await db.query("rollback");
    throw error;
  }
}

const RLS = /row-level security/;
const OTHER_OWNER = /foreign key constraint/;

/** Expect a query to be refused for the given reason, and roll back afterwards. */
async function expectRefused(userId: string, reason: RegExp, sql: string, params: unknown[] = []) {
  await db.query("begin");
  try {
    await db.query("set local role authenticated");
    await db.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ sub: userId, role: "authenticated" }),
    ]);
    await expect(db.query(sql, params)).rejects.toThrow(reason);
  } finally {
    await db.query("rollback");
  }
}

describe.skipIf(!adminUrl)("Row Level Security: each user only sees their own data", () => {
  beforeAll(async () => {
    admin = new Client({ connectionString: adminUrl });
    await admin.connect();
    await admin.query(`create database ${dbName}`);

    const url = new URL(adminUrl!);
    url.pathname = `/${dbName}`;
    db = new Client({ connectionString: url.toString() });
    await db.connect();

    await db.query(readFileSync(path.join(__dirname, "supabase-stand-in.sql"), "utf8"));
    const migrationsDir = path.join(root, "supabase/migrations");
    for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort()) {
      await db.query(readFileSync(path.join(migrationsDir, file), "utf8"));
    }

    // Two people sign up.
    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data) values
         ($1, 'a@example.test', '{"full_name":"User A","time_zone":"Asia/Singapore"}'),
         ($2, 'b@example.test', '{"time_zone":"Not/A_Zone"}')`,
      [userA, userB],
    );

    // User A creates one of everything.
    await asUserCommit(userA, async (c) => {
      await c.query(`insert into clients (id, name, color) values ($1, 'A client', 3)`, [ids.client]);
      await c.query(
        `insert into projects (id, title, client_id, fee_amount, fee_currency)
         values ($1, 'A project', $2, 150000, 'SGD')`,
        [ids.project, ids.client],
      );
      await c.query(
        `insert into items (id, title, kind, project_id, date, repeat_rule)
         values ($1, 'A item', 'deadline', $2, '2026-12-20', 'weekly')`,
        [ids.item, ids.project],
      );
      await c.query(
        `insert into item_exceptions (id, item_id, occurrence_date, status)
         values ($1, $2, '2026-12-27', 'done')`,
        [ids.exception, ids.item],
      );
      await c.query(
        `insert into stage_templates (id, name, stages) values ($1, 'A template', '{One,Two}')`,
        [ids.template],
      );
    });
  });

  afterAll(async () => {
    await db?.end();
    if (admin) {
      await admin.query(`drop database if exists ${dbName}`);
      await admin.end();
    }
  });

  it("creates a profile automatically for each new user", async () => {
    const { rows } = await db.query(
      "select user_id, display_name, time_zone from profiles order by display_name nulls last",
    );
    expect(rows).toEqual([
      { user_id: userA, display_name: "User A", time_zone: "Asia/Singapore" },
      // An unrecognised time zone falls back to UTC.
      { user_id: userB, display_name: null, time_zone: "UTC" },
    ]);
  });

  it("lets user A read their own rows", async () => {
    await asUser(userA, async (c) => {
      for (const table of TABLES) {
        const { rowCount } = await c.query(`select 1 from ${table}`);
        expect(rowCount, `user A reading own ${table}`).toBe(1);
      }
    });
  });

  it("stops user B reading any of user A's rows", async () => {
    await asUser(userB, async (c) => {
      for (const table of TABLES) {
        const { rows } = await c.query(`select user_id from ${table}`);
        const others = rows.filter((r) => r.user_id !== userB);
        expect(others, `user B reading ${table}`).toEqual([]);
      }
      // Even when asking for A's rows by id.
      const { rowCount } = await c.query("select 1 from projects where id = $1", [ids.project]);
      expect(rowCount).toBe(0);
    });
  });

  it("stops user B changing or deleting user A's rows", async () => {
    const targets: Array<[string, string, string]> = [
      ["profiles", "display_name = 'hacked'", "user_id = $1"],
      ["clients", "name = 'hacked'", "id = $1"],
      ["projects", "title = 'hacked'", "id = $1"],
      ["items", "title = 'hacked'", "id = $1"],
      ["item_exceptions", "status = 'skipped'", "id = $1"],
      ["stage_templates", "name = 'hacked'", "id = $1"],
    ];
    const keyFor: Record<string, string> = {
      profiles: userA,
      clients: ids.client,
      projects: ids.project,
      items: ids.item,
      item_exceptions: ids.exception,
      stage_templates: ids.template,
    };

    await asUser(userB, async (c) => {
      for (const [table, set, where] of targets) {
        const updated = await c.query(`update ${table} set ${set} where ${where}`, [keyFor[table]]);
        expect(updated.rowCount, `user B updating A's ${table}`).toBe(0);
        const softDeleted = await c.query(`update ${table} set deleted_at = now() where ${where}`, [
          keyFor[table],
        ]);
        expect(softDeleted.rowCount, `user B soft-deleting A's ${table}`).toBe(0);
        const deleted = await c.query(`delete from ${table} where ${where}`, [keyFor[table]]);
        expect(deleted.rowCount, `user B deleting A's ${table}`).toBe(0);
      }
    });

    // Checked with full admin rights: A's data is untouched.
    const { rows } = await db.query(
      `select
         (select name from clients where id = $1) as client,
         (select title from projects where id = $2) as project,
         (select title from items where id = $3) as item,
         (select status from item_exceptions where id = $4) as exception,
         (select name from stage_templates where id = $5) as template,
         (select display_name from profiles where user_id = $6) as profile`,
      [ids.client, ids.project, ids.item, ids.exception, ids.template, userA],
    );
    expect(rows[0]).toEqual({
      client: "A client",
      project: "A project",
      item: "A item",
      exception: "done",
      template: "A template",
      profile: "User A",
    });
  });

  it("stops user B adding rows in user A's name", async () => {
    await expectRefused(userB, RLS, "insert into clients (name, user_id) values ('sneaky', $1)", [userA]);
    await expectRefused(userB, RLS, "insert into projects (title, user_id) values ('sneaky', $1)", [userA]);
    await expectRefused(userB, RLS, "insert into items (title, user_id) values ('sneaky', $1)", [userA]);
    await expectRefused(
      userB,
      RLS,
      "insert into stage_templates (name, stages, user_id) values ('sneaky', '{x}', $1)",
      [userA],
    );
    await expectRefused(userB, RLS, "insert into profiles (user_id) values ($1)", [userA]);
  });

  it("stops user B handing their own rows over to user A", async () => {
    await db.query("begin");
    try {
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: userB, role: "authenticated" }),
      ]);
      const { rows } = await db.query("insert into clients (name) values ('B client') returning id");
      await expect(
        db.query("update clients set user_id = $1 where id = $2", [userA, rows[0].id]),
      ).rejects.toThrow(RLS);
    } finally {
      await db.query("rollback");
    }
  });

  it("stops user B linking their rows to user A's client, project or item", async () => {
    await expectRefused(
      userB,
      OTHER_OWNER,
      "insert into projects (title, client_id) values ('B project', $1)",
      [ids.client],
    );
    await expectRefused(
      userB,
      OTHER_OWNER,
      "insert into items (title, project_id) values ('B item', $1)",
      [ids.project],
    );
    await expectRefused(
      userB,
      OTHER_OWNER,
      "insert into item_exceptions (item_id, occurrence_date) values ($1, '2027-01-03')",
      [ids.item],
    );
  });

  it("gives signed-out visitors no access at all", async () => {
    for (const table of TABLES) {
      await db.query("begin");
      try {
        await db.query("set local role anon");
        await expect(db.query(`select 1 from ${table}`), `anon reading ${table}`).rejects.toThrow(
          /permission denied/,
        );
      } finally {
        await db.query("rollback");
      }
    }
  });

  it("lets user B use their own data normally", async () => {
    await asUser(userB, async (c) => {
      const client = await c.query("insert into clients (name) values ('B client') returning id");
      const project = await c.query(
        "insert into projects (title, client_id) values ('B project', $1) returning id, stage",
        [client.rows[0].id],
      );
      await c.query("insert into items (title, project_id, date) values ('B item', $1, '2026-12-24')", [
        project.rows[0].id,
      ]);
      const { rows } = await c.query("select title from projects");
      expect(rows).toEqual([{ title: "B project" }]);
    });
  });

  it("keeps updated_at current and the stage within the list of stages", async () => {
    await asUser(userA, async (c) => {
      // Even if a device sends an old timestamp, the database sets the real time.
      const after = await c.query(
        "update projects set stage = 99, updated_at = '2000-01-01' where id = $1 returning stage, updated_at, created_at",
        [ids.project],
      );
      expect(after.rows[0].stage).toBe(4); // 5 default stages -> last index is 4
      expect(after.rows[0].updated_at.getFullYear()).toBeGreaterThanOrEqual(2026);
      const created = await c.query(
        "update projects set created_at = '2000-01-01' where id = $1 returning created_at",
        [ids.project],
      );
      expect(created.rows[0].created_at.getTime()).toBe(after.rows[0].created_at.getTime());
      const shrunk = await c.query(
        "update projects set stages = '{Brief,Done}' where id = $1 returning stage",
        [ids.project],
      );
      expect(shrunk.rows[0].stage).toBe(1);
    });
  });

  it("has the required columns, privacy rules and Realtime on every table", async () => {
    const tables = await db.query(
      `select c.relname as name, c.relrowsecurity as rls
         from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'r' order by 1`,
    );
    expect(tables.rows.map((r) => r.name).sort()).toEqual([...TABLES].sort());

    for (const { name, rls } of tables.rows) {
      expect(rls, `${name} has Row Level Security on`).toBe(true);

      const cols = await db.query(
        `select column_name, data_type from information_schema.columns
          where table_schema = 'public' and table_name = $1`,
        [name],
      );
      const types = Object.fromEntries(cols.rows.map((r) => [r.column_name, r.data_type]));
      expect(types.id, `${name}.id`).toBe("uuid");
      expect(types.user_id, `${name}.user_id`).toBe("uuid");
      expect(types.created_at, `${name}.created_at`).toBe("timestamp with time zone");
      expect(types.updated_at, `${name}.updated_at`).toBe("timestamp with time zone");
      expect(types.deleted_at, `${name}.deleted_at`).toBe("timestamp with time zone");

      const trigger = await db.query(
        `select 1 from pg_trigger where tgrelid = ('public.' || $1)::regclass and tgname = $1 || '_set_updated_at'`,
        [name],
      );
      expect(trigger.rowCount, `${name} has an updated_at trigger`).toBe(1);

      const policies = await db.query(
        `select cmd, roles::text[] as roles, qual, with_check from pg_policies
          where schemaname = 'public' and tablename = $1 order by cmd`,
        [name],
      );
      expect(policies.rows.map((p) => p.cmd).sort(), `${name} policies`).toEqual(
        ["DELETE", "INSERT", "SELECT", "UPDATE"],
      );
      for (const p of policies.rows) {
        expect(p.roles).toEqual(["authenticated"]);
        for (const expr of [p.qual, p.with_check].filter(Boolean)) {
          expect(expr).toMatch(/user_id = \( SELECT auth\.uid\(\)/);
        }
      }
    }

    const realtime = await db.query(
      "select tablename from pg_publication_tables where pubname = 'supabase_realtime' order by 1",
    );
    expect(realtime.rows.map((r) => r.tablename)).toEqual([...TABLES].sort());
  });

  it("stops signed-out visitors deleting any account", async () => {
    await db.query("begin");
    try {
      await db.query("set local role anon");
      await expect(db.query("select public.delete_my_account()")).rejects.toThrow(/permission denied/);
    } finally {
      await db.query("rollback");
    }
  });

  // Runs last: it really deletes user B.
  it("deletes only the caller's own account, with all of their data", async () => {
    await asUserCommit(userB, async (c) => {
      const client = await c.query("insert into clients (name) values ('B client') returning id");
      await c.query("insert into projects (title, client_id) values ('B project', $1)", [client.rows[0].id]);
      await c.query("insert into stage_templates (name, stages) values ('B template', '{One}')");
    });

    await asUserCommit(userB, (c) => c.query("select public.delete_my_account()"));

    const users = await db.query("select id from auth.users order by email");
    expect(users.rows).toEqual([{ id: userA }]);
    for (const table of TABLES) {
      const { rows } = await db.query(`select user_id from ${table}`);
      expect(rows, `${table} after B deleted their account`).toEqual([{ user_id: userA }]);
    }
  });
});
