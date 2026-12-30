-- SeatSetu — Phase 9: QR Join Requests, Gender (optional), Extra/Corner Seats
-- NOT applied automatically — apply in Supabase SQL Editor or via CLI.
--
-- Security design:
-- 1. anon users can NEVER read public.libraries, public.students, public.payments,
--    public.waiting_list, or public.join_requests directly.
-- 2. anon users can only INSERT a pending row into public.join_requests (RLS policy).
-- 3. Public /join/[code] page uses two minimal SECURITY DEFINER RPCs:
--    - get_public_library_by_join_code(p_code): returns ONLY name, area, city,
--      owner_phone, and shifts (never owner_id, upi_id, students, or payments).
--    - submit_join_request(...): validates inputs, blocks spam/duplicates, and
--      inserts a pending request returning a clean status code.
-- 4. Owners can SELECT/UPDATE/DELETE only their own library's join requests.

-- ============================================================
-- 1. libraries.join_code (unique public code/slug)
-- ============================================================
alter table public.libraries
  add column if not exists join_code text;

-- Helper to generate a clean, short URL-safe join code from library name + random suffix
create or replace function public.generate_join_code(p_name text)
returns text
language plpgsql
as $$
declare
  v_slug text;
  v_suffix text;
  v_candidate text;
begin
  v_slug := regexp_replace(lower(coalesce(p_name, 'library')), '[^a-z0-9]+', '-', 'g');
  v_slug := trim(both '-' from left(v_slug, 20));
  if v_slug = '' then
    v_slug := 'library';
  end if;
  v_suffix := substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
  v_candidate := v_slug || '-' || v_suffix;
  return v_candidate;
end;
$$;

-- Backfill existing libraries that do not yet have a join_code
update public.libraries
set join_code = public.generate_join_code(name)
where join_code is null or trim(join_code) = '';

create unique index if not exists idx_libraries_join_code_unique
  on public.libraries (lower(join_code));

-- Auto-generate join_code on new library insert when omitted
create or replace function public.trg_set_library_join_code()
returns trigger
language plpgsql
as $$
begin
  if new.join_code is null or trim(new.join_code) = '' then
    new.join_code := public.generate_join_code(new.name);
  else
    new.join_code := trim(both '-' from regexp_replace(lower(new.join_code), '[^a-z0-9-]+', '-', 'g'));
  end if;
  return new;
end;
$$;

drop trigger if exists set_library_join_code on public.libraries;
create trigger set_library_join_code
  before insert on public.libraries
  for each row execute function public.trg_set_library_join_code();

-- ============================================================
-- 2. Optional gender on students & waiting_list + extra_seats on blocks
-- ============================================================
alter table public.students
  add column if not exists gender text default null;

alter table public.students
  drop constraint if exists chk_students_gender;
alter table public.students
  add constraint chk_students_gender
  check (gender is null or gender in ('male', 'female', 'other'));

alter table public.waiting_list
  add column if not exists gender text default null;

alter table public.waiting_list
  drop constraint if exists chk_waiting_list_gender;
alter table public.waiting_list
  add constraint chk_waiting_list_gender
  check (gender is null or gender in ('male', 'female', 'other'));

alter table public.blocks
  add column if not exists extra_seats jsonb not null default '[]'::jsonb;

comment on column public.blocks.extra_seats is
  'Optional array of one-sided extra/corner/wall/window seats: [{ seatNumber, label?, sectionLabel? }]';

-- ============================================================
-- 3. join_requests table
-- ============================================================
create table if not exists public.join_requests (
  id uuid primary key default gen_random_uuid(),
  library_id uuid not null references public.libraries (id) on delete cascade,
  name text not null,
  phone text not null,
  preferred_shift_id text not null check (preferred_shift_id in ('morning', 'evening', 'full_day')),
  exam_target text not null default 'Other',
  gender text default null check (gender is null or gender in ('male', 'female', 'other')),
  preferred_join_date date not null default current_date,
  notes text default null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'blocked')),
  decided_student_id uuid references public.students (id) on delete set null,
  decided_at timestamptz default null,
  created_at timestamptz not null default now()
);

create index if not exists idx_join_requests_library_id
  on public.join_requests (library_id, created_at desc);

create index if not exists idx_join_requests_status
  on public.join_requests (library_id, status);

-- Prevent duplicate pending request from the exact same mobile + library
create unique index if not exists idx_join_requests_no_dup_pending
  on public.join_requests (library_id, phone)
  where status = 'pending';

-- ============================================================
-- 4. Row-Level Security (RLS) for join_requests
-- ============================================================
alter table public.join_requests enable row level security;

-- Owner can read/update/delete ONLY their own library's requests
drop policy if exists "join_requests_owner_select" on public.join_requests;
create policy "join_requests_owner_select" on public.join_requests
  for select using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "join_requests_owner_update" on public.join_requests;
create policy "join_requests_owner_update" on public.join_requests
  for update using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  )) with check (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "join_requests_owner_delete" on public.join_requests;
create policy "join_requests_owner_delete" on public.join_requests
  for delete using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

-- Public/anon INSERT only (status MUST be pending, basic phone/name validation).
-- Intentionally NO SELECT policy for anon so no one can read requests or library data.
drop policy if exists "join_requests_anon_insert" on public.join_requests;
create policy "join_requests_anon_insert" on public.join_requests
  for insert to anon, authenticated
  with check (
    status = 'pending'
    and decided_at is null
    and decided_student_id is null
    and length(trim(name)) between 1 and 120
    and phone ~ '^[0-9]{10}$'
  );

-- Optional admin SELECT policy if public.is_admin() exists (from 0004_admin.sql)
do $$
begin
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'is_admin'
  ) then
    execute 'drop policy if exists "join_requests_admin_select" on public.join_requests';
    execute 'create policy "join_requests_admin_select" on public.join_requests for select using (public.is_admin())';
  end if;
end $$;

-- ============================================================
-- 5. Minimal Public RPCs for /join/[code]
-- ============================================================
create or replace function public.get_public_library_by_join_code(p_code text)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_lib record;
  v_shifts jsonb;
begin
  if p_code is null or trim(p_code) = '' then
    return null;
  end if;

  select id, join_code, name, area, city, owner_phone
  into v_lib
  from public.libraries
  where lower(join_code) = lower(trim(p_code))
  limit 1;

  if not found then
    return null;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', s.id,
        'name', s.name,
        'startTime', s.start_time,
        'endTime', s.end_time,
        'defaultFee', s.default_fee
      )
      order by case s.id when 'morning' then 0 when 'evening' then 1 when 'full_day' then 2 else 3 end
    ),
    '[]'::jsonb
  )
  into v_shifts
  from public.shifts s
  where s.library_id = v_lib.id;

  return jsonb_build_object(
    'id', v_lib.id,
    'joinCode', v_lib.join_code,
    'name', v_lib.name,
    'area', v_lib.area,
    'city', v_lib.city,
    'ownerPhone', v_lib.owner_phone,
    'shifts', v_shifts
  );
end;
$$;

grant execute on function public.get_public_library_by_join_code(text) to anon, authenticated;

create or replace function public.submit_join_request(
  p_code text,
  p_name text,
  p_phone text,
  p_shift text,
  p_exam text default 'Other',
  p_gender text default null,
  p_join_date date default current_date,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lib_id uuid;
  v_clean_phone text;
  v_clean_name text;
  v_clean_gender text;
begin
  v_clean_name := trim(coalesce(p_name, ''));
  v_clean_phone := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10);

  if length(v_clean_name) < 2 or length(v_clean_name) > 120 then
    return jsonb_build_object('ok', false, 'error', 'invalid_name');
  end if;

  if v_clean_phone !~ '^[0-9]{10}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_phone');
  end if;

  if p_shift not in ('morning', 'evening', 'full_day') then
    return jsonb_build_object('ok', false, 'error', 'invalid_shift');
  end if;

  v_clean_gender := case
    when p_gender in ('male', 'female', 'other') then p_gender
    else null
  end;

  select id into v_lib_id
  from public.libraries
  where lower(join_code) = lower(trim(coalesce(p_code, '')))
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'library_not_found');
  end if;

  if exists (
    select 1 from public.join_requests
    where library_id = v_lib_id and phone = v_clean_phone and status = 'blocked'
  ) then
    return jsonb_build_object('ok', false, 'error', 'blocked');
  end if;

  if exists (
    select 1 from public.join_requests
    where library_id = v_lib_id and phone = v_clean_phone and status = 'pending'
  ) then
    return jsonb_build_object('ok', false, 'error', 'duplicate_pending');
  end if;

  insert into public.join_requests (
    library_id,
    name,
    phone,
    preferred_shift_id,
    exam_target,
    gender,
    preferred_join_date,
    notes,
    status
  ) values (
    v_lib_id,
    v_clean_name,
    v_clean_phone,
    p_shift,
    left(coalesce(nullif(trim(p_exam), ''), 'Other'), 40),
    v_clean_gender,
    coalesce(p_join_date, current_date),
    nullif(left(trim(coalesce(p_notes, '')), 300), ''),
    'pending'
  );

  return jsonb_build_object('ok', true);
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'duplicate_pending');
end;
$$;

grant execute on function public.submit_join_request(text, text, text, text, text, text, date, text) to anon, authenticated;
