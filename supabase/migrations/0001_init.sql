-- SeatSetu — Initial Supabase Schema (Phase 2)
-- Run this entire file in Supabase SQL Editor in one paste.
-- Every table has Row-Level Security (RLS) enabled so each owner
-- can only access rows belonging to libraries they own.

create extension if not exists "pgcrypto";

-- ============================================================
-- 1. libraries
-- ============================================================
create table if not exists public.libraries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  area text not null,
  city text not null default 'Patna',
  owner_name text,
  owner_phone text not null default '',
  upi_id text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_libraries_owner_id on public.libraries (owner_id);

-- ============================================================
-- 2. blocks (halls / zones inside a library)
-- ============================================================
create table if not exists public.blocks (
  id uuid primary key default gen_random_uuid(),
  library_id uuid not null references public.libraries (id) on delete cascade,
  name text not null,
  seat_prefix text not null default '',
  seat_start integer not null default 1 check (seat_start >= 1),
  seat_count integer not null default 40 check (seat_count >= 1),
  seats_per_row integer not null default 8 check (seats_per_row >= 1),
  disabled_seats integer[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists idx_blocks_library_id on public.blocks (library_id);

-- ============================================================
-- 3. shifts (configurable timings & default fees per library)
-- ============================================================
create table if not exists public.shifts (
  id text not null check (id in ('morning', 'evening', 'full_day')),
  library_id uuid not null references public.libraries (id) on delete cascade,
  name text not null,
  start_time text not null,
  end_time text not null,
  default_fee integer not null default 600 check (default_fee >= 0),
  primary key (library_id, id)
);

create index if not exists idx_shifts_library_id on public.shifts (library_id);

-- ============================================================
-- 4. students
-- ============================================================
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  library_id uuid not null references public.libraries (id) on delete cascade,
  block_id uuid not null references public.blocks (id) on delete restrict,
  seat_number integer not null,
  shift_id text not null,
  name text not null,
  phone text not null,
  monthly_fee integer not null check (monthly_fee >= 0),
  join_date date not null default current_date,
  due_date date not null,
  exam_target text not null default 'Other',
  notes text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  constraint fk_students_shift
    foreign key (library_id, shift_id)
    references public.shifts (library_id, id)
    on delete restrict
);

create index if not exists idx_students_library_id on public.students (library_id);
create index if not exists idx_students_block_id on public.students (block_id);

-- Prevent double-booking of the exact same library + block + seat + shift
-- for active students. Note: full_day overlap with morning/evening is
-- enforced in application logic (see src/lib/seat-utils.ts).
create unique index if not exists idx_students_no_double_booking
  on public.students (library_id, block_id, seat_number, shift_id)
  where status = 'active';

-- ============================================================
-- 5. payments
-- ============================================================
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  library_id uuid not null references public.libraries (id) on delete cascade,
  student_id uuid references public.students (id) on delete set null,
  student_name text not null,
  block_id uuid,
  seat_number integer,
  shift_id text not null,
  amount integer not null check (amount >= 0),
  method text not null check (method in ('UPI', 'Cash')),
  paid_on date not null default current_date,
  month_label text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_payments_library_id on public.payments (library_id);
create index if not exists idx_payments_student_id on public.payments (student_id);

-- ============================================================
-- 6. waiting_list
-- ============================================================
create table if not exists public.waiting_list (
  id uuid primary key default gen_random_uuid(),
  library_id uuid not null references public.libraries (id) on delete cascade,
  name text not null,
  phone text not null,
  preferred_shift_id text not null,
  exam_target text not null default 'Other',
  requested_date date not null default current_date,
  budget_fee integer not null default 600 check (budget_fee >= 0),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_waiting_list_library_id on public.waiting_list (library_id);

-- ============================================================
-- Row-Level Security (RLS)
-- Owner can only read/write rows of libraries they own.
-- ============================================================
alter table public.libraries enable row level security;
alter table public.blocks enable row level security;
alter table public.shifts enable row level security;
alter table public.students enable row level security;
alter table public.payments enable row level security;
alter table public.waiting_list enable row level security;

-- libraries policies
drop policy if exists "libraries_owner_select" on public.libraries;
create policy "libraries_owner_select" on public.libraries
  for select using (owner_id = auth.uid());

drop policy if exists "libraries_owner_insert" on public.libraries;
create policy "libraries_owner_insert" on public.libraries
  for insert with check (owner_id = auth.uid());

drop policy if exists "libraries_owner_update" on public.libraries;
create policy "libraries_owner_update" on public.libraries
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "libraries_owner_delete" on public.libraries;
create policy "libraries_owner_delete" on public.libraries
  for delete using (owner_id = auth.uid());

-- Helper pattern used below: exists (select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid())

-- blocks policies
drop policy if exists "blocks_owner_select" on public.blocks;
create policy "blocks_owner_select" on public.blocks
  for select using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "blocks_owner_insert" on public.blocks;
create policy "blocks_owner_insert" on public.blocks
  for insert with check (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "blocks_owner_update" on public.blocks;
create policy "blocks_owner_update" on public.blocks
  for update using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  )) with check (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "blocks_owner_delete" on public.blocks;
create policy "blocks_owner_delete" on public.blocks
  for delete using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

-- shifts policies
drop policy if exists "shifts_owner_select" on public.shifts;
create policy "shifts_owner_select" on public.shifts
  for select using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "shifts_owner_insert" on public.shifts;
create policy "shifts_owner_insert" on public.shifts
  for insert with check (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "shifts_owner_update" on public.shifts;
create policy "shifts_owner_update" on public.shifts
  for update using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  )) with check (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "shifts_owner_delete" on public.shifts;
create policy "shifts_owner_delete" on public.shifts
  for delete using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

-- students policies
drop policy if exists "students_owner_select" on public.students;
create policy "students_owner_select" on public.students
  for select using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "students_owner_insert" on public.students;
create policy "students_owner_insert" on public.students
  for insert with check (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "students_owner_update" on public.students;
create policy "students_owner_update" on public.students
  for update using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  )) with check (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "students_owner_delete" on public.students;
create policy "students_owner_delete" on public.students
  for delete using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

-- payments policies
drop policy if exists "payments_owner_select" on public.payments;
create policy "payments_owner_select" on public.payments
  for select using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "payments_owner_insert" on public.payments;
create policy "payments_owner_insert" on public.payments
  for insert with check (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "payments_owner_update" on public.payments;
create policy "payments_owner_update" on public.payments
  for update using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  )) with check (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "payments_owner_delete" on public.payments;
create policy "payments_owner_delete" on public.payments
  for delete using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

-- waiting_list policies
drop policy if exists "waiting_list_owner_select" on public.waiting_list;
create policy "waiting_list_owner_select" on public.waiting_list
  for select using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "waiting_list_owner_insert" on public.waiting_list;
create policy "waiting_list_owner_insert" on public.waiting_list
  for insert with check (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "waiting_list_owner_update" on public.waiting_list;
create policy "waiting_list_owner_update" on public.waiting_list
  for update using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  )) with check (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "waiting_list_owner_delete" on public.waiting_list;
create policy "waiting_list_owner_delete" on public.waiting_list
  for delete using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));
