-- SeatSetu — Phase 30: Security Hardening (function grants & search_path)
-- NOT applied automatically — Muse applies this in Supabase SQL Editor / CLI.
--
-- Changes:
-- 1. claim_staff_invites(): revoke EXECUTE from public & anon; allow ONLY authenticated.
-- 2. handle_new_library_subscription(): revoke EXECUTE from public, anon & authenticated
--    (trigger executes automatically as function owner/definer).
-- 3. Set explicit `search_path = public` on all public schema functions that lacked it.

-- ============================================================
-- 1. Restrict SECURITY DEFINER function execution grants
-- ============================================================
revoke execute on function public.claim_staff_invites() from public, anon;
grant execute on function public.claim_staff_invites() to authenticated;

revoke execute on function public.handle_new_library_subscription() from public, anon, authenticated;

-- ============================================================
-- 2. Pin search_path = public on functions missing explicit search_path
-- ============================================================
alter function public.set_subscriptions_updated_at() set search_path = public;
alter function public.generate_join_code(text) set search_path = public;
alter function public.trg_set_library_join_code() set search_path = public;
alter function public.touch_push_sub_updated_at() set search_path = public;
alter function public.trg_set_library_attendance_secret() set search_path = public;
alter function public.trg_set_student_portal_token() set search_path = public;
alter function public.trg_assign_payment_receipt_no() set search_path = public;
alter function public.trg_library_staff_before_write() set search_path = public;
alter function public.trg_expenses_before_write() set search_path = public;
