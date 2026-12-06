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
  /** A note per stage, in the same order as stages ("" = none). May be shorter than stages. */
  stage_notes: string[];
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

export const ITEM_KINDS = [
  "task",
  "deadline",
  "target_date",
  "session",
  "show",
  "rehearsal",
  "meeting",
  "lesson",
  "event",
  "travel",
  "question",
] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
export type RepeatRule = "none" | "weekly" | "biweekly" | "monthly";

/** Anything with a date, or a question you're waiting on. */
export type Item = BaseRow & {
  title: string;
  kind: ItemKind;
  project_id: string | null;
  date: string | null; // YYYY-MM-DD; optional for questions
  end_date: string | null; // for multi-day things
  time_label: string | null; // free text, e.g. "7pm-10pm"
  note: string | null;
  status: "todo" | "done";
  gear: string[];
  asked_on: string | null; // questions: when it was asked
  repeat_rule: RepeatRule;
  repeat_until: string | null;
};

/** What can be changed for a single occurrence of a repeating item. */
export type OccurrenceChanges = Partial<Pick<Item, "title" | "date" | "time_label" | "note">>;

/** One occurrence of a repeating item ticked off, skipped (deleted) or changed. */
export type ItemException = BaseRow & {
  item_id: string;
  occurrence_date: string; // the date it would normally fall on
  status: "done" | "skipped" | null;
  changes: OccurrenceChanges;
};

/** A stage list the person saved for themselves (built-in ones live in the app). */
export type StageTemplateRow = BaseRow & {
  name: string;
  field: string | null;
  stages: string[];
};

/** Tables kept on the device and synced, in the order they must be sent
 *  (a client must reach the server before a project that links to it). */
export const SYNCED_TABLES = [
  "profiles",
  "clients",
  "projects",
  "items",
  "item_exceptions",
  "stage_templates",
] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];

export const DEFAULT_STAGES = ["Brief", "In progress", "Client review", "Revisions", "Delivered"];
