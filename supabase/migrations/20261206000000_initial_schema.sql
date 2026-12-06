-- Sidequest: initial database (build step 1)
--
-- Plain-language summary
-- ----------------------
-- * Six tables: profiles, clients, projects, items, item_exceptions, stage_templates.
-- * Every row belongs to one user (user_id). Row Level Security (RLS) means a
--   signed-in person can only read, add, change or delete their OWN rows.
--   Signed-out visitors can't touch any table at all.
-- * Every row has: a UUID id (can be made on the device, so offline-created
--   things already have their final id), created_at, updated_at (set
--   automatically on every change) and deleted_at (for "soft" deletes, so an
--   offline device can learn that something was deleted).
-- * A profile row is created automatically when someone signs up.
-- * Every table is switched on for Realtime, so changes appear on the user's
--   other open devices without a refresh.
--
-- This file is meant to be run once on a new, empty Supabase project.

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------

-- Keeps updated_at current and stops created_at from being rewritten.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.created_at := old.created_at;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles: one per user, created automatically on sign-up
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() unique references auth.users (id) on delete cascade,
  display_name text,
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  time_zone text not null default 'UTC',
  field text,                                   -- e.g. music, design, photo, video, writing
  morning_email_enabled boolean not null default false,
  morning_email_time time not null default '07:30',
  setup_done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------------------------------------------------------------------------
-- clients
-- ---------------------------------------------------------------------------

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  color smallint not null default 0 check (color between 0 and 7),
  contact_name text,
  email text,
  phone text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- Lets other tables check that a linked client belongs to the same user.
  unique (id, user_id)
);

-- ---------------------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------------------

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(btrim(title)) > 0),
  client_id uuid,
  role text,
  stages text[] not null
    default array['Brief', 'In progress', 'Client review', 'Revisions', 'Delivered'],
  stage integer not null default 0 check (stage >= 0),  -- index into stages, from 0
  status text not null default 'active' check (status in ('active', 'done')),
  summary text,
  next_step text,                               -- optional manual next step
  fee_amount bigint check (fee_amount >= 0),    -- minor units: 150000 = 1,500.00
  fee_currency text check (fee_currency ~ '^[A-Z]{3}$'),
  fee_type text not null default 'fixed' check (fee_type in ('fixed', 'hourly', 'day_rate')),
  payment_status text not null default 'not_invoiced'
    check (payment_status in ('not_invoiced', 'invoiced', 'paid')),
  invoice_date date,
  payment_terms_days integer not null default 30 check (payment_terms_days >= 0),
  notes text,
  links jsonb not null default '[]'::jsonb check (jsonb_typeof(links) = 'array'),  -- [{label, url}]
  sort_order double precision not null default 0,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id),
  -- The client must belong to the same user. If the client is deleted for
  -- good, the project stays and just loses its client.
  foreign key (client_id, user_id) references public.clients (id, user_id)
    on delete set null (client_id)
);

-- Stage never goes past the last stage (e.g. after stages are edited).
create or replace function public.clamp_project_stage()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.stage := greatest(0, least(new.stage, coalesce(cardinality(new.stages), 0) - 1));
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- items: anything with a date, or a question you're waiting on
-- ---------------------------------------------------------------------------

create table public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(btrim(title)) > 0),
  kind text not null default 'task' check (kind in (
    'task', 'deadline', 'target_date',                       -- "tasky": can be overdue
    'session', 'show', 'rehearsal', 'meeting', 'lesson',     -- bookings
    'event', 'travel',
    'question'                                               -- waiting on an answer
  )),
  project_id uuid,
  date date,                                    -- optional for questions
  end_date date,                                -- for multi-day things
  time_label text,                              -- free text, e.g. "7pm-10pm"
  note text,
  status text not null default 'todo' check (status in ('todo', 'done')),
  gear text[] not null default '{}',            -- "bring" list
  asked_on date,                                -- for questions: "waiting X days"
  repeat_rule text not null default 'none'
    check (repeat_rule in ('none', 'weekly', 'biweekly', 'monthly')),
  repeat_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id),
  check (end_date is null or (date is not null and end_date >= date)),
  check (repeat_until is null or (date is not null and repeat_until >= date)),
  foreign key (project_id, user_id) references public.projects (id, user_id)
    on delete cascade
);

-- ---------------------------------------------------------------------------
-- item_exceptions: one occurrence of a repeating item ticked off, skipped or changed
-- ---------------------------------------------------------------------------

create table public.item_exceptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id uuid not null,
  occurrence_date date not null,
  status text check (status in ('done', 'skipped')),   -- empty = only changed
  changes jsonb not null default '{}'::jsonb check (jsonb_typeof(changes) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (item_id, occurrence_date),
  foreign key (item_id, user_id) references public.items (id, user_id)
    on delete cascade
);

-- ---------------------------------------------------------------------------
-- stage_templates: the user's own saved stage lists (built-in ones live in the app)
-- ---------------------------------------------------------------------------

create table public.stage_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  field text,
  stages text[] not null check (cardinality(stages) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------------------------------------------------------------------------
-- Indexes (for loading one user's data and syncing "what changed since...")
-- ---------------------------------------------------------------------------

create index clients_user_updated_idx on public.clients (user_id, updated_at);
create index projects_user_updated_idx on public.projects (user_id, updated_at);
create index projects_client_idx on public.projects (client_id);
create index items_user_updated_idx on public.items (user_id, updated_at);
create index items_user_date_idx on public.items (user_id, date);
create index items_project_idx on public.items (project_id);
create index item_exceptions_user_updated_idx on public.item_exceptions (user_id, updated_at);
create index stage_templates_user_updated_idx on public.stage_templates (user_id, updated_at);

-- ---------------------------------------------------------------------------
-- Triggers, privacy rules (RLS), permissions and Realtime for every table
-- ---------------------------------------------------------------------------

create trigger projects_clamp_stage
  before insert or update of stage, stages on public.projects
  for each row execute function public.clamp_project_stage();

do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'clients', 'projects', 'items', 'item_exceptions', 'stage_templates']
  loop
    execute format(
      'create trigger %I before update on public.%I
         for each row execute function public.set_updated_at()',
      t || '_set_updated_at', t);

    execute format('alter table public.%I enable row level security', t);

    -- Owner-only rules: user_id must be the signed-in user, for every action.
    execute format(
      'create policy "Owners can read their own rows" on public.%I
         for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "Owners can add their own rows" on public.%I
         for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "Owners can change their own rows" on public.%I
         for update to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "Owners can delete their own rows" on public.%I
         for delete to authenticated using (user_id = (select auth.uid()))', t);

    -- Signed-out visitors get nothing; signed-in users get only what the rules allow.
    execute format('revoke all on table public.%I from anon', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
  end loop;
end;
$$;

-- Realtime: send changes on these tables to the owner's other open devices.
-- (Realtime also respects the privacy rules above.)
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end;
$$;

alter publication supabase_realtime add table
  public.profiles,
  public.clients,
  public.projects,
  public.items,
  public.item_exceptions,
  public.stage_templates;

-- ---------------------------------------------------------------------------
-- New user -> new profile
-- ---------------------------------------------------------------------------

-- Runs with elevated rights because it is triggered by Supabase's sign-up,
-- not by the user. It only ever creates the new user's own profile.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  tz text := meta ->> 'time_zone';
begin
  -- Only keep the device's time zone if Postgres recognises it.
  if tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = tz) then
    tz := 'UTC';
  end if;

  insert into public.profiles (user_id, display_name, time_zone)
  values (
    new.id,
    nullif(btrim(coalesce(meta ->> 'full_name', meta ->> 'name', '')), ''),
    tz
  )
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
