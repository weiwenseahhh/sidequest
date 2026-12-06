/**
 * The shapes of rows as they are stored, both in Supabase and on the device.
 * Field names match the database columns (see supabase/migrations).
 */

export type BaseRow = {
  id: string;
  user_id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type Profile = BaseRow & {
  display_name: string | null;
  currency: string;
  time_zone: string;
  field: string | null;
  morning_email_enabled: boolean;
  morning_email_time: string;
  setup_done: boolean;
};

export type Client = BaseRow & {
  name: string;
  color: number;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
};

export type ProjectLink = { label: string; url: string };
export type FeeType = "fixed" | "hourly" | "day_rate";
export type PaymentStatus = "not_invoiced" | "invoiced" | "paid";
export type ProjectStatus = "active" | "done";

export type Project = BaseRow & {
  title: string;
  client_id: string | null;
  role: string | null;
  stages: string[];
  stage: number;
  status: ProjectStatus;
  summary: string | null;
  next_step: string | null;
  fee_amount: number | null; // minor units, e.g. 150000 = 1,500.00
  fee_currency: string | null;
  fee_type: FeeType;
  payment_status: PaymentStatus;
  invoice_date: string | null; // YYYY-MM-DD
  payment_terms_days: number;
  notes: string | null;
  links: ProjectLink[];
  sort_order: number;
  finished_at: string | null;
};

/** Tables kept on the device and synced, in the order they must be sent
 *  (a client must reach the server before a project that links to it). */
export const SYNCED_TABLES = ["profiles", "clients", "projects"] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];

export type RowFor<T extends SyncedTable> = T extends "profiles"
  ? Profile
  : T extends "clients"
    ? Client
    : Project;

export const DEFAULT_STAGES = ["Brief", "In progress", "Client review", "Revisions", "Delivered"];
