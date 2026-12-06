import type { SidequestDB } from "./db";
import type { SyncEngine } from "./sync";
import {
  DEFAULT_STAGES,
  type Client,
  type Item,
  type ItemException,
  type OccurrenceChanges,
  type Profile,
  type Project,
  type StageTemplateRow,
  type SyncedTable,
} from "./types";
import { addDays, daysBetween } from "../rules/dates";
import { clampStage, nextSortOrder, pickClientColor } from "../rules/projects";

export type ClientInput = Pick<Client, "name"> &
  Partial<Pick<Client, "color" | "contact_name" | "email" | "phone" | "notes">>;

export type ItemInput = Pick<Item, "title" | "kind"> &
  Partial<Omit<Item, "id" | "user_id" | "created_at" | "updated_at" | "deleted_at" | "title" | "kind">>;

export type ProfileInput = Partial<
  Pick<
    Profile,
    | "display_name"
    | "currency"
    | "time_zone"
    | "field"
    | "morning_email_enabled"
    | "morning_email_time"
    | "setup_done"
  >
>;

export type TemplateInput = Pick<StageTemplateRow, "name" | "stages">;

export type ProjectInput = Pick<Project, "title"> &
  Partial<
    Omit<Project, "id" | "user_id" | "created_at" | "updated_at" | "deleted_at" | "title">
  >;

const now = () => new Date().toISOString();

function newId() {
  return crypto.randomUUID();
}

/**
 * The same id for the same occurrence on every device (item + date), so two
 * offline devices ticking the same occurrence don't create two rows.
 */
export async function exceptionId(itemId: string, occurrenceDate: string) {
  const bytes = new Uint8Array(
    await crypto.subtle.digest("SHA-1", new TextEncoder().encode(`${itemId}|${occurrenceDate}`)),
  ).slice(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50; // version 5 (name-based)
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** One note per stage: pad with "" or cut to the number of stages. */
function alignNotes(notes: string[], stages: string[]) {
  return stages.map((_, i) => (notes[i] ?? "").trim());
}

function cleanStages(stages: string[]) {
  const clean = stages.map((s) => s.trim()).filter(Boolean);
  if (clean.length === 0) throw new Error("A template needs at least one stage.");
  return clean;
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

  // --- profile --------------------------------------------------------------

  /** Change settings. The profile is made by the server when someone signs up. */
  async updateProfile(patch: ProfileInput) {
    const current = (await this.db.profiles.toArray())[0];
    if (!current) throw new Error("Your settings haven't loaded yet. Check your connection and try again.");
    const next: Profile = { ...current, ...patch, updated_at: now() };
    await this.save("profiles", [next]);
    return next;
  }

  // --- stage templates ------------------------------------------------------

  async createTemplate(input: TemplateInput): Promise<StageTemplateRow> {
    const template: StageTemplateRow = {
      ...this.base(),
      name: input.name.trim(),
      field: null,
      stages: cleanStages(input.stages),
    };
    await this.save("stage_templates", [template]);
    return template;
  }

  async updateTemplate(id: string, patch: Partial<TemplateInput>) {
    const current = await this.db.stage_templates.get(id);
    if (!current) throw new Error("That template no longer exists.");
    const next: StageTemplateRow = { ...current, updated_at: now() };
    if (patch.name !== undefined) next.name = patch.name.trim();
    if (patch.stages !== undefined) next.stages = cleanStages(patch.stages);
    await this.save("stage_templates", [next]);
    return next;
  }

  /** Projects already using these stages keep them. */
  async deleteTemplate(id: string) {
    const current = await this.db.stage_templates.get(id);
    if (!current) return;
    await this.save("stage_templates", [{ ...current, deleted_at: now(), updated_at: now() }]);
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
      stage_notes: alignNotes(input.stage_notes ?? [], stages),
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
    next.stage_notes = alignNotes(next.stage_notes ?? [], next.stages);
    await this.save("projects", [next]);
    return next;
  }

  async setProjectStatus(id: string, status: Project["status"]) {
    return this.updateProject(id, {
      status,
      finished_at: status === "done" ? now() : null,
    });
  }

  /** Move to a stage (kept within the list of stages). */
  /** Write (or clear, with "") the note for one stage of a project. */
  async setStageNote(id: string, stageIndex: number, note: string) {
    const current = await this.db.projects.get(id);
    if (!current) throw new Error("That project no longer exists.");
    if (stageIndex < 0 || stageIndex >= current.stages.length) throw new Error("That stage no longer exists.");
    const notes = alignNotes(current.stage_notes ?? [], current.stages);
    notes[stageIndex] = note.trim();
    return this.updateProject(id, { stage_notes: notes });
  }

  async setProjectStage(id: string, stage: number) {
    return this.updateProject(id, { stage });
  }

  /** Soft delete, together with the project's dates. */
  async deleteProject(id: string) {
    const current = await this.db.projects.get(id);
    if (!current) return;
    const time = now();
    const items = (await this.db.items.where("project_id").equals(id).toArray()).filter(
      (i) => !i.deleted_at,
    );
    if (items.length > 0) {
      await this.save(
        "items",
        items.map((i) => ({ ...i, deleted_at: time, updated_at: time })),
      );
    }
    await this.save("projects", [{ ...current, deleted_at: time, updated_at: time }]);
  }

  // --- dates (items) ----------------------------------------------------------

  async createItem(input: ItemInput): Promise<Item> {
    const item: Item = {
      ...this.base(),
      title: input.title.trim(),
      kind: input.kind,
      project_id: input.project_id ?? null,
      date: input.date ?? null,
      end_date: input.end_date ?? null,
      time_label: input.time_label ?? null,
      note: input.note ?? null,
      status: input.status ?? "todo",
      gear: input.gear ?? [],
      asked_on: input.asked_on ?? null,
      repeat_rule: input.repeat_rule ?? "none",
      repeat_until: input.repeat_until ?? null,
    };
    await this.save("items", [item]);
    return item;
  }

  async updateItem(id: string, patch: Partial<ItemInput>) {
    const current = await this.db.items.get(id);
    if (!current) throw new Error("That date no longer exists.");
    const next: Item = { ...current, ...patch, updated_at: now() };
    if (patch.title !== undefined) next.title = patch.title.trim();
    await this.save("items", [next]);
    return next;
  }

  /** Delete a whole item (every occurrence, if it repeats). */
  async deleteItem(id: string) {
    const current = await this.db.items.get(id);
    if (!current) return;
    await this.save("items", [{ ...current, deleted_at: now(), updated_at: now() }]);
  }

  private async upsertException(
    itemId: string,
    occurrenceDate: string,
    patch: Partial<Pick<ItemException, "status" | "changes">>,
  ) {
    const id = await exceptionId(itemId, occurrenceDate);
    const existing = await this.db.item_exceptions.get(id);
    const time = now();
    const row: ItemException = existing
      ? { ...existing, ...patch, deleted_at: null, updated_at: time }
      : {
          id,
          user_id: this.userId,
          created_at: time,
          updated_at: time,
          deleted_at: null,
          item_id: itemId,
          occurrence_date: occurrenceDate,
          status: patch.status ?? null,
          changes: patch.changes ?? {},
        };
    await this.save("item_exceptions", [row]);
    return row;
  }

  /**
   * Tick off (or un-tick) one occurrence. For a repeating item only that
   * date is ticked; the rest stay open.
   */
  async setDone(item: Item, occurrenceDate: string | null, done: boolean) {
    if (item.repeat_rule === "none" || !occurrenceDate) {
      return this.updateItem(item.id, { status: done ? "done" : "todo" });
    }
    return this.upsertException(item.id, occurrenceDate, { status: done ? "done" : null });
  }

  /**
   * Change only one occurrence of a repeating item. `changes` is the full set
   * of differences from the series (anything left out goes back to normal).
   */
  async editOccurrence(item: Item, occurrenceDate: string, changes: OccurrenceChanges) {
    return this.upsertException(item.id, occurrenceDate, { changes });
  }

  /** Delete only one occurrence of a repeating item. */
  async skipOccurrence(item: Item, occurrenceDate: string) {
    return this.upsertException(item.id, occurrenceDate, { status: "skipped" });
  }

  /**
   * "Change all future ones": the series stops the day before this
   * occurrence, and a new series with the changes starts from it.
   * From the very first occurrence, the whole series is simply changed.
   */
  async editFuture(item: Item, occurrenceDate: string, patch: Partial<ItemInput>) {
    if (!item.date || occurrenceDate <= item.date) return this.updateItem(item.id, patch);
    await this.updateItem(item.id, { repeat_until: addDays(occurrenceDate, -1) });
    const copy: ItemInput = {
      title: item.title,
      kind: item.kind,
      project_id: item.project_id,
      end_date: item.end_date,
      time_label: item.time_label,
      note: item.note,
      gear: item.gear,
      asked_on: item.asked_on,
      repeat_rule: item.repeat_rule,
      repeat_until: item.repeat_until,
    };
    // A multi-day item keeps its length in the new series.
    if (item.end_date && item.date) {
      copy.end_date = addDays(occurrenceDate, daysBetween(item.date, item.end_date));
    }
    return this.createItem({ ...copy, date: occurrenceDate, ...patch });
  }

  /** "Delete this and all future ones". */
  async deleteFuture(item: Item, occurrenceDate: string) {
    if (!item.date || occurrenceDate <= item.date) return this.deleteItem(item.id);
    return this.updateItem(item.id, { repeat_until: addDays(occurrenceDate, -1) });
  }
}
