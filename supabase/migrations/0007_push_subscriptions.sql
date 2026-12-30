-- Phase 10: Web Push subscriptions + trial reminder dedupe timestamps

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  library_id uuid not null references public.libraries(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_library_id
  on public.push_subscriptions(library_id);

create index if not exists idx_push_subscriptions_owner_id
  on public.push_subscriptions(owner_id);

alter table public.push_subscriptions enable row level security;

-- Owner-only RLS policies
drop policy if exists "push_sub_owner_select" on public.push_subscriptions;
create policy "push_sub_owner_select"
  on public.push_subscriptions for select
  using (owner_id = auth.uid());

drop policy if exists "push_sub_owner_insert" on public.push_subscriptions;
create policy "push_sub_owner_insert"
  on public.push_subscriptions for insert
  with check (
    owner_id = auth.uid()
    and exists (
      select 1 from public.libraries l
      where l.id = library_id and l.owner_id = auth.uid()
    )
  );

drop policy if exists "push_sub_owner_update" on public.push_subscriptions;
create policy "push_sub_owner_update"
  on public.push_subscriptions for update
  using (owner_id = auth.uid())
  with check (
    owner_id = auth.uid()
    and exists (
      select 1 from public.libraries l
      where l.id = library_id and l.owner_id = auth.uid()
    )
  );

drop policy if exists "push_sub_owner_delete" on public.push_subscriptions;
create policy "push_sub_owner_delete"
  on public.push_subscriptions for delete
  using (owner_id = auth.uid());

-- Track updated_at automatically
create or replace function public.touch_push_sub_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_push_sub_updated_at on public.push_subscriptions;
create trigger trg_push_sub_updated_at
  before update on public.push_subscriptions
  for each row execute function public.touch_push_sub_updated_at();

-- Dedupe flags for daily cron trial-ending reminders (3 days & 1 day left)
alter table public.subscriptions
  add column if not exists trial_reminder_3d_sent_at timestamptz,
  add column if not exists trial_reminder_1d_sent_at timestamptz;
