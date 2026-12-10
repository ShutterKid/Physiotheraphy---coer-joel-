-- COER Joel Physio — Supabase database setup.
-- Run once: Supabase dashboard → SQL Editor → New query → paste this whole file → Run.
-- Safe to run again: it only creates what is missing and replaces the policies.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- One row per patient.
create table if not exists public.patients (
  phone      text primary key check (phone ~ '^[6-9][0-9]{9}$'),
  name       text not null check (char_length(name) between 1 and 100),
  created_at timestamptz not null default now()
);

-- One row per appointment.
create table if not exists public.bookings (
  id            text primary key check (char_length(id) between 1 and 40),
  phone         text not null check (phone ~ '^[6-9][0-9]{9}$'),
  name          text not null check (char_length(name) between 1 and 100),
  date          date not null,                                         -- YYYY-MM-DD (clinic's local date)
  time          text not null check (time ~ '^[0-9]{2}:[0-9]{2}$'),     -- HH:mm, 24h (clinic's local time)
  minutes       integer check (minutes between 5 and 240),             -- session length
  status        text not null check (status in ('pending', 'confirmed', 'declined', 'cancelled', 'expired', 'completed')),
  booked_by     text not null check (booked_by in ('patient', 'doctor')),
  created_at    timestamptz not null default now(),
  completed_by  text check (completed_by in ('auto', 'doctor')),
  reason        text check (char_length(reason) <= 100),
  note          text check (char_length(note) <= 300),
  decided_at    timestamptz,
  doctor_note   text check (char_length(doctor_note) <= 300),
  patient_seen  boolean,
  change        jsonb,   -- patient's cancel/reschedule request {type, date?, time?, note?, requestedAt}
  change_result jsonb,   -- latest change {type, outcome, fromDate?, fromTime?, doctorNote?, at}
  cancelled_by  text check (cancelled_by in ('patient', 'doctor'))
);

create index if not exists bookings_date_idx  on public.bookings (date);
create index if not exists bookings_phone_idx on public.bookings (phone);

-- Clinic settings. Only one row for now: key = 'schedule'
-- value = {slotMinutes, days: [7 × {open, start, end, lunch}], lunchOverrides: {"YYYY-MM-DD": {start, end} | null}}
create table if not exists public.settings (
  key        text primary key check (key in ('schedule')),
  value      jsonb not null check (
    case when key = 'schedule' then
      jsonb_typeof(value -> 'slotMinutes') = 'number'
      and jsonb_typeof(value -> 'days') = 'array'
      and jsonb_array_length(case when jsonb_typeof(value -> 'days') = 'array' then value -> 'days' else '[]'::jsonb end) = 7
    else true end
  ),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Access rules (same as the old Firebase rules)
-- Anyone with the site can read and add/change rows; the CHECKs above validate
-- every write, and nothing can be deleted.
-- ---------------------------------------------------------------------------

alter table public.patients enable row level security;
alter table public.bookings enable row level security;
alter table public.settings enable row level security;

grant select, insert, update on public.patients, public.bookings, public.settings to anon, authenticated;
revoke delete, truncate on public.patients, public.bookings, public.settings from anon, authenticated;

drop policy if exists "read patients"   on public.patients;
drop policy if exists "add patients"    on public.patients;
drop policy if exists "change patients" on public.patients;
create policy "read patients"   on public.patients for select to anon, authenticated using (true);
create policy "add patients"    on public.patients for insert to anon, authenticated with check (true);
create policy "change patients" on public.patients for update to anon, authenticated using (true) with check (true);

drop policy if exists "read bookings"   on public.bookings;
drop policy if exists "add bookings"    on public.bookings;
drop policy if exists "change bookings" on public.bookings;
create policy "read bookings"   on public.bookings for select to anon, authenticated using (true);
create policy "add bookings"    on public.bookings for insert to anon, authenticated with check (true);
create policy "change bookings" on public.bookings for update to anon, authenticated using (true) with check (true);

drop policy if exists "read settings"   on public.settings;
drop policy if exists "add settings"    on public.settings;
drop policy if exists "change settings" on public.settings;
create policy "read settings"   on public.settings for select to anon, authenticated using (true);
create policy "add settings"    on public.settings for insert to anon, authenticated with check (true);
create policy "change settings" on public.settings for update to anon, authenticated using (true) with check (true);

-- ---------------------------------------------------------------------------
-- Live updates: every open phone/computer hears about changes at once.
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['patients', 'bookings', 'settings'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
