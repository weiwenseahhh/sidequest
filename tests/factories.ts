import type { Client, Item, ItemException, Project } from "@/lib/data/types";

/** Plain rows for tests, with sensible defaults. */
export function item(overrides: Partial<Item> = {}): Item {
  return {
    id: overrides.id ?? crypto.randomUUID(),
    user_id: "u",
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    deleted_at: null,
    title: "Thing",
    kind: "task",
    project_id: null,
    date: null,
    end_date: null,
    time_label: null,
    note: null,
    status: "todo",
    gear: [],
    asked_on: null,
    repeat_rule: "none",
    repeat_until: null,
    ...overrides,
  };
}

export function project(overrides: Partial<Project> = {}): Project {
  return {
    id: overrides.id ?? crypto.randomUUID(),
    user_id: "u",
    created_at: "x",
    updated_at: "x",
    deleted_at: null,
    title: "P",
    client_id: null,
    role: null,
    stages: ["A"],
    stage_notes: [],
    stage: 0,
    status: "active",
    summary: null,
    next_step: null,
    fee_amount: null,
    fee_currency: null,
    fee_type: "fixed",
    payment_status: "not_invoiced",
    invoice_date: null,
    payment_terms_days: 30,
    notes: null,
    links: [],
    sort_order: 0,
    finished_at: null,
    ...overrides,
  };
}

export function client(overrides: Partial<Client> = {}): Client {
  return {
    id: overrides.id ?? crypto.randomUUID(),
    user_id: "u",
    created_at: "x",
    updated_at: "x",
    deleted_at: null,
    name: "Client",
    color: 0,
    contact_name: null,
    email: null,
    phone: null,
    notes: null,
    ...overrides,
  };
}

export function exception(itemId: string, occurrence_date: string, patch: Partial<ItemException> = {}): ItemException {
  return {
    id: crypto.randomUUID(),
    user_id: "u",
    created_at: "x",
    updated_at: "x",
    deleted_at: null,
    item_id: itemId,
    occurrence_date,
    status: null,
    changes: {},
    ...patch,
  };
}
