-- SeatSetu — Phase 11: Single-plan pricing, QR Attendance, Student Portal
-- NOT applied automatically — apply in Supabase SQL Editor or via CLI.
--
-- Security design:
-- 1. Subscriptions: widens plan check constraint to allow 'standard' alongside
--    legacy 'trial', 'basic', and 'pro' so existing subscriptions keep working.
-- 2. libraries.attendance_secret: private per-library secret used server-side to
--    derive the permanent static entrance QR code (never exposed to anon).
--    Owners can regenerate it from Settings if misused (requires reprinting poster).
-- 3. students.portal_token: unique random token per student for /me/[token].
-- 4. attendance table: RLS enabled. Owners can manage ONLY their own library's
--    records. NO anon SELECT/INSERT/UPDATE/DELETE policies — public QR check-in
--    and student portal reads go strictly through server API routes that validate
--    the static attendance code or portal_token and return minimal single-student data.

-- ============================================================
-- 1. Widen subscriptions.plan constraint for single-plan ('standard')
-- ============================================================
alter table public.subscriptions
  drop constraint if exists subscriptions_plan_check;

alter table public.subscriptions
  add constraint subscriptions_plan_check
  check (plan in ('trial', 'basic', 'pro', 'standard'));

-- ============================================================
-- 2. libraries: attendance_secret, report_day, kiosk_pin
-- ============================================================
alter table public.libraries
  add column if not exists attendance_secret text;

alter table public.libraries
  add column if not exists report_day smallint not null default 0;

alter table public.libraries
  drop constraint if exists chk_libraries_report_day;
alter table public.libraries
  add constraint chk_libraries_report_day
  check (report_day between 0 and 6);

alter table public.libraries
  add column if not exists kiosk_pin text default null;

alter table public.libraries
  drop constraint if exists chk_libraries_kiosk_pin;
alter table public.libraries
  add constraint chk_libraries_kiosk_pin
  check (kiosk_pin is null or kiosk_pin ~ '^[0-9]{4,6}$');

-- Backfill attendance_secret for existing libraries
update public.libraries
set attendance_secret = replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')
where attendance_secret is null or trim(attendance_secret) = '';

create or replace function public.trg_set_library_attendance_secret()
returns trigger
language plpgsql
as $$
begin
  if new.attendance_secret is null or trim(new.attendance_secret) = '' then
    new.attendance_secret := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  end if;
  return new;
end;
$$;

drop trigger if exists set_library_attendance_secret on public.libraries;
create trigger set_library_attendance_secret
  before insert on public.libraries
  for each row execute function public.trg_set_library_attendance_secret();

-- ============================================================
-- 3. students.portal_token (unique, random)
-- ============================================================
alter table public.students
  add column if not exists portal_token text;

update public.students
set portal_token = replace(gen_random_uuid()::text, '-', '')
where portal_token is null or trim(portal_token) = '';

create unique index if not exists idx_students_portal_token_unique
  on public.students (portal_token)
  where portal_token is not null;

create or replace function public.trg_set_student_portal_token()
returns trigger
language plpgsql
as $$
begin
  if new.portal_token is null or trim(new.portal_token) = '' then
    new.portal_token := replace(gen_random_uuid()::text, '-', '');
  end if;
  return new;
end;
$$;

drop trigger if exists set_student_portal_token on public.students;
create trigger set_student_portal_token
  before insert on public.students
  for each row execute function public.trg_set_student_portal_token();

-- ============================================================
-- 4. public.attendance table
-- ============================================================
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  library_id uuid not null references public.libraries (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  attendance_date date not null default current_date,
  check_in timestamptz not null default now(),
  check_out timestamptz default null,
  source text not null default 'qr' check (source in ('qr', 'manual', 'kiosk')),
  flagged boolean not null default false,
  flag_reason text default null,
  created_at timestamptz not null default now()
);

create index if not exists idx_attendance_library_date
  on public.attendance (library_id, attendance_date desc);

create index if not exists idx_attendance_student_date
  on public.attendance (student_id, attendance_date desc);

create index if not exists idx_attendance_open_sessions
  on public.attendance (library_id, student_id)
  where check_out is null;

-- ============================================================
-- 5. Row-Level Security (RLS) for attendance
-- ============================================================
alter table public.attendance enable row level security;

drop policy if exists "attendance_owner_select" on public.attendance;
create policy "attendance_owner_select" on public.attendance
  for select using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "attendance_owner_insert" on public.attendance;
create policy "attendance_owner_insert" on public.attendance
  for insert with check (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "attendance_owner_update" on public.attendance;
create policy "attendance_owner_update" on public.attendance
  for update using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  )) with check (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "attendance_owner_delete" on public.attendance;
create policy "attendance_owner_delete" on public.attendance
  for delete using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

-- Optional admin SELECT policy if public.is_admin() exists (from 0004_admin.sql)
do $$
begin
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'is_admin'
  ) then
    execute 'drop policy if exists "attendance_admin_select" on public.attendance';
    execute 'create policy "attendance_admin_select" on public.attendance for select using (public.is_admin())';
  end if;
end $$;

-- Intentionally NO anon policies on public.attendance or public.students.
-- Public QR check-in and student portal operate via Next.js API routes using
-- service role with strict daily rotating token / portal_token validation.
