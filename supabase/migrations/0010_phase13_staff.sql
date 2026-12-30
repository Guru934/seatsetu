-- SeatSetu — Phase 13: Staff Login, Owner-Granted Permissions & Light Payment Audit
-- NOT applied automatically — apply in Supabase SQL Editor or via CLI.
--
-- Security design:
-- 1. library_staff stores staff invites/memberships per library with granular
--    JSONB permissions: { admission, fees, attendance, reports }.
-- 2. Settings, plan/billing, staff management, and library delete remain
--    STRICTLY owner-only (never granted to staff).
-- 3. Staff can ONLY see/act inside libraries where they have status = 'active'
--    and ONLY perform actions matching their granted permissions.
-- 4. claim_staff_invites() uses auth.jwt() ->> 'email' inside SECURITY DEFINER
--    so a logged-in user (email or Google) can ONLY claim invites addressed to
--    their own verified email.
-- 5. payments gets optional collected_by_name and collected_by_id for light audit.

-- ============================================================
-- 1. Create public.library_staff table
-- ============================================================
create table if not exists public.library_staff (
  id uuid primary key default gen_random_uuid(),
  library_id uuid not null references public.libraries (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  email text not null,
  name text not null,
  permissions jsonb not null default '{"admission": false, "fees": false, "attendance": false, "reports": false}'::jsonb,
  status text not null default 'invited' check (status in ('invited', 'active', 'disabled')),
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  accepted_at timestamptz
);

create unique index if not exists idx_library_staff_unique_email
  on public.library_staff (library_id, lower(email));

create index if not exists idx_library_staff_user_id
  on public.library_staff (user_id)
  where user_id is not null;

create index if not exists idx_library_staff_email_lower
  on public.library_staff (lower(email));

-- Normalize email lowercase and maintain updated_at
create or replace function public.trg_library_staff_before_write()
returns trigger
language plpgsql
as $$
begin
  new.email := lower(trim(new.email));
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists library_staff_before_write on public.library_staff;
create trigger library_staff_before_write
  before insert or update on public.library_staff
  for each row execute function public.trg_library_staff_before_write();

-- ============================================================
-- 2. Light payment audit columns
-- ============================================================
alter table public.payments
  add column if not exists collected_by_name text;

alter table public.payments
  add column if not exists collected_by_id uuid references auth.users (id) on delete set null;

-- ============================================================
-- 3. Permission helper functions (SECURITY DEFINER, stable)
-- ============================================================
create or replace function public.is_library_owner(p_library_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.libraries l
    where l.id = p_library_id
      and l.owner_id = auth.uid()
  );
$$;

create or replace function public.is_library_member(p_library_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.is_library_owner(p_library_id)
    or exists (
      select 1
      from public.library_staff s
      where s.library_id = p_library_id
        and s.user_id = auth.uid()
        and s.status = 'active'
    );
$$;

create or replace function public.has_library_permission(p_library_id uuid, p_perm text)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.is_library_owner(p_library_id)
    or exists (
      select 1
      from public.library_staff s
      where s.library_id = p_library_id
        and s.user_id = auth.uid()
        and s.status = 'active'
        and coalesce((s.permissions ->> p_perm)::boolean, false) = true
    );
$$;

-- Auto-link invited staff rows when a user logs in with the invited email
create or replace function public.claim_staff_invites()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
  v_uid uuid;
  v_count integer := 0;
begin
  v_uid := auth.uid();
  v_email := lower(trim(coalesce(auth.jwt() ->> 'email', '')));

  if v_uid is null or v_email = '' then
    return 0;
  end if;

  update public.library_staff
  set user_id = v_uid,
      status = 'active',
      accepted_at = coalesce(accepted_at, now())
  where lower(email) = v_email
    and status = 'invited'
    and (user_id is null or user_id = v_uid);

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

grant execute on function public.is_library_owner(uuid) to authenticated;
grant execute on function public.is_library_member(uuid) to authenticated;
grant execute on function public.has_library_permission(uuid, text) to authenticated;
grant execute on function public.claim_staff_invites() to authenticated;

-- ============================================================
-- 4. RLS for public.library_staff
-- ============================================================
alter table public.library_staff enable row level security;

-- Owner: full CRUD on their library's staff
drop policy if exists "library_staff_owner_all" on public.library_staff;
create policy "library_staff_owner_all" on public.library_staff
  for all
  using (public.is_library_owner(library_id))
  with check (public.is_library_owner(library_id));

-- Staff: can read ONLY their own membership row (to see permissions & status)
drop policy if exists "library_staff_self_select" on public.library_staff;
create policy "library_staff_self_select" on public.library_staff
  for select
  using (
    user_id = auth.uid()
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- ============================================================
-- 5. Update RLS on library tables (Owner full, Staff scoped)
-- ============================================================

-- libraries: active staff can SELECT; ONLY owner can INSERT/UPDATE/DELETE
drop policy if exists "libraries_owner_select" on public.libraries;
create policy "libraries_owner_select" on public.libraries
  for select using (owner_id = auth.uid() or public.is_library_member(id));

-- blocks: active staff can SELECT; ONLY owner can write
drop policy if exists "blocks_owner_select" on public.blocks;
create policy "blocks_owner_select" on public.blocks
  for select using (public.is_library_member(library_id));

-- shifts: active staff can SELECT; ONLY owner can write
drop policy if exists "shifts_owner_select" on public.shifts;
create policy "shifts_owner_select" on public.shifts
  for select using (public.is_library_member(library_id));

-- subscriptions: active staff can SELECT (read-only); NO client write policies
drop policy if exists "subscriptions_owner_select" on public.subscriptions;
create policy "subscriptions_owner_select" on public.subscriptions
  for select using (public.is_library_member(library_id));

-- students: active staff can SELECT; INSERT with admission;
-- UPDATE with admission OR fees (recording payments updates due_date/balance);
-- DELETE owner-only
drop policy if exists "students_owner_select" on public.students;
create policy "students_owner_select" on public.students
  for select using (public.is_library_member(library_id));

drop policy if exists "students_owner_insert" on public.students;
create policy "students_owner_insert" on public.students
  for insert with check (public.has_library_permission(library_id, 'admission'));

drop policy if exists "students_owner_update" on public.students;
create policy "students_owner_update" on public.students
  for update
  using (
    public.has_library_permission(library_id, 'admission')
    or public.has_library_permission(library_id, 'fees')
  )
  with check (
    public.has_library_permission(library_id, 'admission')
    or public.has_library_permission(library_id, 'fees')
  );

drop policy if exists "students_owner_delete" on public.students;
create policy "students_owner_delete" on public.students
  for delete using (public.is_library_owner(library_id));

-- payments: SELECT with fees OR reports; INSERT with fees; UPDATE/DELETE owner-only
drop policy if exists "payments_owner_select" on public.payments;
create policy "payments_owner_select" on public.payments
  for select using (
    public.has_library_permission(library_id, 'fees')
    or public.has_library_permission(library_id, 'reports')
  );

drop policy if exists "payments_owner_insert" on public.payments;
create policy "payments_owner_insert" on public.payments
  for insert with check (public.has_library_permission(library_id, 'fees'));

drop policy if exists "payments_owner_update" on public.payments;
create policy "payments_owner_update" on public.payments
  for update
  using (public.is_library_owner(library_id))
  with check (public.is_library_owner(library_id));

drop policy if exists "payments_owner_delete" on public.payments;
create policy "payments_owner_delete" on public.payments
  for delete using (public.is_library_owner(library_id));

-- payment_claims: SELECT & UPDATE with fees; INSERT/DELETE owner-only
drop policy if exists "payment_claims_owner_select" on public.payment_claims;
create policy "payment_claims_owner_select" on public.payment_claims
  for select using (public.has_library_permission(library_id, 'fees'));

drop policy if exists "payment_claims_owner_insert" on public.payment_claims;
create policy "payment_claims_owner_insert" on public.payment_claims
  for insert with check (public.is_library_owner(library_id));

drop policy if exists "payment_claims_owner_update" on public.payment_claims;
create policy "payment_claims_owner_update" on public.payment_claims
  for update
  using (public.has_library_permission(library_id, 'fees'))
  with check (public.has_library_permission(library_id, 'fees'));

drop policy if exists "payment_claims_owner_delete" on public.payment_claims;
create policy "payment_claims_owner_delete" on public.payment_claims
  for delete using (public.is_library_owner(library_id));

-- waiting_list: admission permission
drop policy if exists "waiting_list_owner_select" on public.waiting_list;
create policy "waiting_list_owner_select" on public.waiting_list
  for select using (public.has_library_permission(library_id, 'admission'));

drop policy if exists "waiting_list_owner_insert" on public.waiting_list;
create policy "waiting_list_owner_insert" on public.waiting_list
  for insert with check (public.has_library_permission(library_id, 'admission'));

drop policy if exists "waiting_list_owner_update" on public.waiting_list;
create policy "waiting_list_owner_update" on public.waiting_list
  for update
  using (public.has_library_permission(library_id, 'admission'))
  with check (public.has_library_permission(library_id, 'admission'));

drop policy if exists "waiting_list_owner_delete" on public.waiting_list;
create policy "waiting_list_owner_delete" on public.waiting_list
  for delete using (public.has_library_permission(library_id, 'admission'));

-- join_requests: SELECT & UPDATE with admission; DELETE owner-only (keep anon INSERT intact)
drop policy if exists "join_requests_owner_select" on public.join_requests;
create policy "join_requests_owner_select" on public.join_requests
  for select using (public.has_library_permission(library_id, 'admission'));

drop policy if exists "join_requests_owner_update" on public.join_requests;
create policy "join_requests_owner_update" on public.join_requests
  for update
  using (public.has_library_permission(library_id, 'admission'))
  with check (public.has_library_permission(library_id, 'admission'));

drop policy if exists "join_requests_owner_delete" on public.join_requests;
create policy "join_requests_owner_delete" on public.join_requests
  for delete using (public.is_library_owner(library_id));

-- attendance: SELECT/INSERT/UPDATE with attendance; DELETE owner-only
drop policy if exists "attendance_owner_select" on public.attendance;
create policy "attendance_owner_select" on public.attendance
  for select using (public.has_library_permission(library_id, 'attendance'));

drop policy if exists "attendance_owner_insert" on public.attendance;
create policy "attendance_owner_insert" on public.attendance
  for insert with check (public.has_library_permission(library_id, 'attendance'));

drop policy if exists "attendance_owner_update" on public.attendance;
create policy "attendance_owner_update" on public.attendance
  for update
  using (public.has_library_permission(library_id, 'attendance'))
  with check (public.has_library_permission(library_id, 'attendance'));

drop policy if exists "attendance_owner_delete" on public.attendance;
create policy "attendance_owner_delete" on public.attendance
  for delete using (public.is_library_owner(library_id));
