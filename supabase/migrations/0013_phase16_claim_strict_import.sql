-- SeatSetu — Phase 16: Strict Payment Claims + Bulk Import Support
-- NOT applied automatically — apply in Supabase SQL Editor or via CLI.
--
-- Changes:
-- 1. students.claims_disabled boolean (owner can disable/re-enable "I have paid" claims per student)
-- 2. payment_claims status check widened to include 'expired'
-- 3. payment_claims.expires_at timestamptz (defaults to 7 days after submission)
-- 4. Duplicate UTR protection: unique partial index on normalized (library_id, upper(trim(utr_ref)))
--    for active/approved claims so the same UTR cannot be claimed twice.

-- ============================================================
-- 1. Owner toggle to disable/re-enable payment claims per student
-- ============================================================
alter table public.students
  add column if not exists claims_disabled boolean not null default false;

-- ============================================================
-- 2. Widen payment_claims status constraint to include 'expired'
-- ============================================================
alter table public.payment_claims
  drop constraint if exists payment_claims_status_check;

alter table public.payment_claims
  add constraint payment_claims_status_check
  check (status in ('pending', 'approved', 'rejected', 'expired'));

-- ============================================================
-- 3. 7-day expiry timestamp on payment_claims
-- ============================================================
alter table public.payment_claims
  add column if not exists expires_at timestamptz not null default (now() + interval '7 days');

-- Backfill expires_at for existing rows
update public.payment_claims
set expires_at = created_at + interval '7 days'
where expires_at is null;

-- ============================================================
-- 4. Duplicate UTR check (blocks reusing same UTR in pending/approved claims)
-- ============================================================
create unique index if not exists idx_payment_claims_unique_utr
  on public.payment_claims (library_id, upper(trim(utr_ref)))
  where utr_ref is not null
    and trim(utr_ref) <> ''
    and status in ('pending', 'approved');

-- Note: No new anon RLS policies added.
-- Students submit/view claims strictly through /api/portal/[token] routes.
