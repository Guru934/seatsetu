-- SeatSetu — Phase 14: Library Expenses & Profit Tracking
-- NOT applied automatically — apply in Supabase SQL Editor or via CLI.
--
-- Security design:
-- 1. expenses stores per-library operating expenses by category.
-- 2. SELECT: owner + active staff with `reports` permission.
-- 3. INSERT / UPDATE / DELETE: STRICTLY owner-only.

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  library_id uuid not null references public.libraries (id) on delete cascade,
  category text not null check (
    category in ('rent', 'electricity', 'staff_salary', 'internet', 'other')
  ),
  amount integer not null check (amount > 0),
  expense_date date not null default current_date,
  note text,
  created_by_id uuid references auth.users (id) on delete set null,
  created_by_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_expenses_library_date
  on public.expenses (library_id, expense_date desc);

create or replace function public.trg_expenses_before_write()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists expenses_before_write on public.expenses;
create trigger expenses_before_write
  before update on public.expenses
  for each row execute function public.trg_expenses_before_write();

alter table public.expenses enable row level security;

-- Owner + staff with `reports` permission can view expenses
drop policy if exists "expenses_reports_select" on public.expenses;
create policy "expenses_reports_select" on public.expenses
  for select
  using (public.has_library_permission(library_id, 'reports'));

-- Owner-only write policies
drop policy if exists "expenses_owner_insert" on public.expenses;
create policy "expenses_owner_insert" on public.expenses
  for insert
  with check (public.is_library_owner(library_id));

drop policy if exists "expenses_owner_update" on public.expenses;
create policy "expenses_owner_update" on public.expenses
  for update
  using (public.is_library_owner(library_id))
  with check (public.is_library_owner(library_id));

drop policy if exists "expenses_owner_delete" on public.expenses;
create policy "expenses_owner_delete" on public.expenses
  for delete
  using (public.is_library_owner(library_id));
