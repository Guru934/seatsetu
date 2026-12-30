-- SeatSetu — Phase 5 Admin Dashboard & RLS Migration
-- NOTE: Do NOT apply automatically from agy; Muse applies this in Supabase.
--
-- Security model:
--   - public.admin_users stores emails allowed to access /admin.
--   - RLS is enabled on public.admin_users with NO client policies
--     (managed only via Supabase SQL Editor / service role).
--   - public.is_admin() checks auth.jwt()->>'email' against public.admin_users.
--   - Admin gets SELECT on libraries, blocks, shifts, students, payments,
--     waiting_list, subscriptions (OR'd with existing owner policies).
--   - Admin gets UPDATE ONLY on subscriptions so plans can be activated/extended
--     from /admin. Owners remain SELECT-only on subscriptions.

-- ============================================================
-- 1. admin_users table
-- ============================================================
create table if not exists public.admin_users (
  email text primary key,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

-- Seed Guru's admin email (idempotent)
insert into public.admin_users (email)
values ('gurugovind6516@gmail.com')
on conflict (email) do nothing;

-- ============================================================
-- 2. is_admin() helper function
-- ============================================================
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users au
    where lower(au.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- ============================================================
-- 3. Admin SELECT policies (OR'd with existing owner policies)
-- ============================================================
drop policy if exists "admin_select_libraries" on public.libraries;
create policy "admin_select_libraries" on public.libraries
  for select using (public.is_admin());

drop policy if exists "admin_select_blocks" on public.blocks;
create policy "admin_select_blocks" on public.blocks
  for select using (public.is_admin());

drop policy if exists "admin_select_shifts" on public.shifts;
create policy "admin_select_shifts" on public.shifts
  for select using (public.is_admin());

drop policy if exists "admin_select_students" on public.students;
create policy "admin_select_students" on public.students
  for select using (public.is_admin());

drop policy if exists "admin_select_payments" on public.payments;
create policy "admin_select_payments" on public.payments
  for select using (public.is_admin());

drop policy if exists "admin_select_waiting_list" on public.waiting_list;
create policy "admin_select_waiting_list" on public.waiting_list
  for select using (public.is_admin());

drop policy if exists "admin_select_subscriptions" on public.subscriptions;
create policy "admin_select_subscriptions" on public.subscriptions
  for select using (public.is_admin());

-- ============================================================
-- 4. Admin UPDATE policy on subscriptions ONLY
-- Owners remain SELECT-only on public.subscriptions.
-- ============================================================
drop policy if exists "admin_update_subscriptions" on public.subscriptions;
create policy "admin_update_subscriptions" on public.subscriptions
  for update
  using (public.is_admin())
  with check (public.is_admin());
