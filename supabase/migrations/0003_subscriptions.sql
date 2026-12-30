-- SeatSetu — Phase 4.5 Subscriptions & 14-day Free Trial Migration
-- NOTE: Do NOT apply automatically from agy; Muse applies this in Supabase.
--
-- Security model:
--   - RLS is enabled on public.subscriptions.
--   - Library owners can ONLY SELECT their own subscription row.
--   - NO INSERT / UPDATE / DELETE policies are granted to authenticated/anon
--     users, so owners can NEVER extend or modify their own plan.
--   - New libraries automatically receive a 14-day trial via a SECURITY DEFINER trigger.
--   - Manual activation/extension is done by Gps Labs admin via Supabase SQL Editor
--     (see docs/ADMIN.md).

create table if not exists public.subscriptions (
  library_id uuid primary key references public.libraries (id) on delete cascade,
  plan text not null default 'trial' check (plan in ('trial', 'basic', 'pro')),
  trial_ends_at timestamptz not null,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Keep updated_at fresh on updates
create or replace function public.set_subscriptions_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_subscriptions_updated_at on public.subscriptions;
create trigger trg_subscriptions_updated_at
  before update on public.subscriptions
  for each row
  execute function public.set_subscriptions_updated_at();

-- Automatically create a 14-day trial row whenever a new library is created.
-- SECURITY DEFINER so it bypasses RLS (since owners cannot INSERT into subscriptions).
create or replace function public.handle_new_library_subscription()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.subscriptions (library_id, plan, trial_ends_at, current_period_end)
  values (new.id, 'trial', now() + interval '14 days', null)
  on conflict (library_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_libraries_create_trial on public.libraries;
create trigger trg_libraries_create_trial
  after insert on public.libraries
  for each row
  execute function public.handle_new_library_subscription();

-- Backfill existing libraries with a fresh 14-day trial
insert into public.subscriptions (library_id, plan, trial_ends_at, current_period_end)
select l.id, 'trial', now() + interval '14 days', null
from public.libraries l
where not exists (
  select 1 from public.subscriptions s where s.library_id = l.id
)
on conflict (library_id) do nothing;

-- ============================================================
-- Row-Level Security (RLS)
-- READ-ONLY for library owners. No INSERT/UPDATE/DELETE policies!
-- ============================================================
alter table public.subscriptions enable row level security;

drop policy if exists "subscriptions_owner_select" on public.subscriptions;
create policy "subscriptions_owner_select" on public.subscriptions
  for select using (exists (
    select 1 from public.libraries l
    where l.id = library_id and l.owner_id = auth.uid()
  ));

-- Explicit safety: ensure no client-facing write policies exist
drop policy if exists "subscriptions_owner_insert" on public.subscriptions;
drop policy if exists "subscriptions_owner_update" on public.subscriptions;
drop policy if exists "subscriptions_owner_delete" on public.subscriptions;
