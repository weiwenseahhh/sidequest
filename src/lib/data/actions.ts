import type { SidequestDB } from "./db";
import type { SyncEngine } from "./sync";
import { DEFAULT_STAGES, type Client, type Project, type SyncedTable } from "./types";
import { clampStage, nextSortOrder, pickClientColor } from "../rules/projects";

export type ClientInput = Pick<Client, "name"> &
  Partial<Pick<Client, "color" | "contact_name" | "email" | "phone" | "notes">>;

export type ProjectInput = Pick<Project, "title"> &
  Partial<
    Omit<Project, "id" | "user_id" | "created_at" | "updated_at" | "deleted_at" | "title">
  >;

const now = () => new Date().toISOString();

function newId() {
  return crypto.randomUUID();
}

/**
 * Every change goes through here: it is saved on the device straight away
 * (so nothing is lost with bad signal) and queued to be sent to the server.
 */
export class DataActions {
  constructor(
    private db: SidequestDB,
    private sync: SyncEngine,
    private userId: string,
  ) {}

  private async save<T extends { id: string }>(table: SyncedTable, rows: T[]) {
    const queuedAt = now();
    await this.db.transaction("rw", this.db.table(table), this.db.outbox, async () => {
      await this.db.table(table).bulkPut(rows);
      await this.db.outbox.bulkAdd(rows.map((r) => ({ table, rowId: r.id, queuedAt })));
    });
    this.sync.scheduleSync();
  }

  private base() {
    const time = now();
    return { id: newId(), user_id: this.userId, created_at: time, updated_at: time, deleted_at: null };
  }

  // --- clients --------------------------------------------------------------

  async createClient(input: ClientInput): Promise<Client> {
    const existing = await this.db.clients.toArray();
    const client: Client = {
      ...this.base(),
      name: input.name.trim(),
      color: input.color ?? pickClientColor(existing),
      contact_name: input.contact_name ?? null,
      email: input.email ?? null,
      phone: input.phone ?? null,
      notes: input.notes ?? null,
    };
    await this.save("clients", [client]);
    return client;
  }

  async updateClient(id: string, patch: Partial<ClientInput>) {
    const current = await this.db.clients.get(id);
    if (!current) throw new Error("That client no longer exists.");
    const next: Client = { ...current, ...patch, updated_at: now() };
    if (patch.name !== undefined) next.name = patch.name.trim();
    await this.save("clients", [next]);
    return next;
  }

  /** Projects keep going; they just lose their client. */
  async deleteClient(id: string) {
    const current = await this.db.clients.get(id);
    if (!current) return;
    await this.save("clients", [{ ...current, deleted_at: now(), updated_at: now() }]);
  }

  // --- projects -------------------------------------------------------------

  async createProject(input: ProjectInput): Promise<Project> {
    const all = await this.db.projects.toArray();
    const stages = input.stages && input.stages.length > 0 ? input.stages : [...DEFAULT_STAGES];
    const project: Project = {
      ...this.base(),
      title: input.title.trim(),
      client_id: input.client_id ?? null,
      role: input.role ?? null,
      stages,
      stage: clampStage(input.stage ?? 0, stages),
      status: input.status ?? "active",
      summary: input.summary ?? null,
      next_step: input.next_step ?? null,
      fee_amount: input.fee_amount ?? null,
      fee_currency: input.fee_currency ?? null,
      fee_type: input.fee_type ?? "fixed",
      payment_status: input.payment_status ?? "not_invoiced",
      invoice_date: input.invoice_date ?? null,
      payment_terms_days: input.payment_terms_days ?? 30,
      notes: input.notes ?? null,
      links: input.links ?? [],
      sort_order: input.sort_order ?? nextSortOrder(all),
      finished_at: input.status === "done" ? now() : null,
    };
    await this.save("projects", [project]);
    return project;
  }

  async updateProject(id: string, patch: Partial<ProjectInput>) {
    const current = await this.db.projects.get(id);
    if (!current) throw new Error("That project no longer exists.");
    const next: Project = { ...current, ...patch, updated_at: now() };
    if (patch.title !== undefined) next.title = patch.title.trim();
    next.stage = clampStage(next.stage, next.stages);
    await this.save("projects", [next]);
    return next;
  }

  async setProjectStatus(id: string, status: Project["status"]) {
    return this.updateProject(id, {
      status,
      finished_at: status === "done" ? now() : null,
    });
  }

  /** Soft delete. (Its dates are removed too once dates exist, in step 3.) */
  async deleteProject(id: string) {
    const current = await this.db.projects.get(id);
    if (!current) return;
    await this.save("projects", [{ ...current, deleted_at: now(), updated_at: now() }]);
  }
}
