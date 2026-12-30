-- SeatSetu — Phase 12: Numbered Receipts, Part Payments & Payment Claim Verify
-- NOT applied automatically — apply in Supabase SQL Editor or via CLI.
--
-- Security design:
-- 1. payments gets sequential library-wise receipt_no (e.g. SS-2026-001),
--    note, due_date_snapshot, discount_amount, is_partial, utr_ref.
--    An atomic counter trigger + advisory lock guarantees collision-free
--    sequential numbers per library per year. Existing rows are backfilled.
-- 2. students gets paid_towards_due, discount_amount, discount_reason to track
--    partial payments and owner waivers cleanly per billing cycle.
-- 3. payment_claims table stores student-submitted "I have paid" claims.
--    RLS is owner-only (NO anon policies). Students can only submit/view their
--    own claims via server API routes validated by their unique portal_token.
--    A partial unique index prevents duplicate pending claims per student.

-- ============================================================
-- 1. Extend public.payments for receipts & part payments
-- ============================================================
alter table public.payments
  add column if not exists receipt_no text;

alter table public.payments
  add column if not exists note text;

alter table public.payments
  add column if not exists due_date_snapshot date;

alter table public.payments
  add column if not exists discount_amount integer not null default 0;

alter table public.payments
  add column if not exists is_partial boolean not null default false;

alter table public.payments
  add column if not exists utr_ref text;

-- Backfill receipt_no for existing payments (library-wise, year-wise sequential)
with numbered as (
  select
    id,
    'SS-' || to_char(coalesce(paid_on, created_at::date), 'YYYY') || '-' ||
      lpad(
        row_number() over (
          partition by library_id, extract(year from coalesce(paid_on, created_at::date))::int
          order by created_at asc, id asc
        )::text,
        3,
        '0'
      ) as generated_no
  from public.payments
  where receipt_no is null or trim(receipt_no) = ''
)
update public.payments p
set receipt_no = n.generated_no
from numbered n
where p.id = n.id;

create unique index if not exists idx_payments_library_receipt_no
  on public.payments (library_id, receipt_no)
  where receipt_no is not null;

-- Trigger to auto-assign sequential receipt_no on insert when omitted
create or replace function public.trg_assign_payment_receipt_no()
returns trigger
language plpgsql
as $$
declare
  v_year int;
  v_prefix text;
  v_next_seq int;
begin
  if new.receipt_no is null or trim(new.receipt_no) = '' then
    v_year := extract(year from coalesce(new.paid_on, current_date))::int;
    v_prefix := 'SS-' || v_year::text || '-';

    -- Serialize numbering per library + year to prevent race conditions
    perform pg_advisory_xact_lock(hashtext(new.library_id::text || ':' || v_year::text));

    select coalesce(
      max(
        case
          when receipt_no like v_prefix || '%'
            and substring(receipt_no from length(v_prefix) + 1) ~ '^[0-9]+$'
          then substring(receipt_no from length(v_prefix) + 1)::int
          else 0
        end
      ),
      0
    ) + 1
    into v_next_seq
    from public.payments
    where library_id = new.library_id
      and receipt_no like v_prefix || '%';

    new.receipt_no := v_prefix || lpad(v_next_seq::text, 3, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists assign_payment_receipt_no on public.payments;
create trigger assign_payment_receipt_no
  before insert on public.payments
  for each row execute function public.trg_assign_payment_receipt_no();

-- ============================================================
-- 2. Extend public.students for part payments & discounts
-- ============================================================
alter table public.students
  add column if not exists paid_towards_due integer not null default 0
  check (paid_towards_due >= 0);

alter table public.students
  add column if not exists discount_amount integer not null default 0
  check (discount_amount >= 0);

alter table public.students
  add column if not exists discount_reason text;

-- ============================================================
-- 3. Create public.payment_claims table
-- ============================================================
create table if not exists public.payment_claims (
  id uuid primary key default gen_random_uuid(),
  library_id uuid not null references public.libraries (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  amount integer not null check (amount > 0),
  utr_ref text,
  note text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text,
  payment_id uuid references public.payments (id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create index if not exists idx_payment_claims_library_status
  on public.payment_claims (library_id, status, created_at desc);

create index if not exists idx_payment_claims_student
  on public.payment_claims (student_id, created_at desc);

-- Enforce max 1 pending claim per student at the database level
create unique index if not exists idx_payment_claims_one_pending
  on public.payment_claims (library_id, student_id)
  where status = 'pending';

-- ============================================================
-- 4. Row-Level Security (RLS) for payment_claims
-- ============================================================
alter table public.payment_claims enable row level security;

drop policy if exists "payment_claims_owner_select" on public.payment_claims;
create policy "payment_claims_owner_select" on public.payment_claims
  for select using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "payment_claims_owner_insert" on public.payment_claims;
create policy "payment_claims_owner_insert" on public.payment_claims
  for insert with check (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "payment_claims_owner_update" on public.payment_claims;
create policy "payment_claims_owner_update" on public.payment_claims
  for update using (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  )) with check (exists (
    select 1 from public.libraries l where l.id = library_id and l.owner_id = auth.uid()
  ));

drop policy if exists "payment_claims_owner_delete" on public.payment_claims;
create policy "payment_claims_owner_delete" on public.payment_claims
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
    execute 'drop policy if exists "payment_claims_admin_select" on public.payment_claims';
    execute 'create policy "payment_claims_admin_select" on public.payment_claims for select using (public.is_admin())';
  end if;
end $$;

-- Intentionally NO anon policies on public.payment_claims or public.payments.
-- Students submit and view claims strictly via /api/portal/[token] routes.
