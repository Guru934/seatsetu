# Phase 2 Notes — Supabase Backend + Owner Auth

**Date:** 2026-12-30  
**Status:** Complete — build passes with NO env vars set (`npx tsc --noEmit && npm run build`)

## Summary
SeatSetu now supports dual modes:
1. **Demo Mode (default, no env vars):** `/demo` continues to run identically on `localStorage`.
2. **Supabase Mode (`NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` set):** `/login` handles email/password Sign In & Sign Up, and `/app` runs the same `DemoApp` wired to Postgres with full owner-scoped RLS. If a logged-in owner has no library yet, `OnboardingWizard` creates the library, first block, and default shifts before entering the app.

## Deliverables
- `.env.local.example` — env var template (`.env*.local` is already gitignored).
- `supabase/migrations/0001_init.sql` — runnable in one paste:
  - Tables: `libraries`, `blocks`, `shifts`, `students`, `payments`, `waiting_list`.
  - Indexes on `owner_id`, `library_id`, `block_id`, `student_id`.
  - Partial unique index `idx_students_no_double_booking` on `(library_id, block_id, seat_number, shift_id) where status = 'active'`. (`full_day` overlap remains enforced in `src/lib/seat-utils.ts`.)
  - RLS enabled on every table with owner-only `select`/`insert`/`update`/`delete` policies via `libraries.owner_id = auth.uid()`.
- `supabase/README.md` — Hinglish step-by-step setup guide for Guru with `service_role` warning.
- `src/lib/supabase.ts` — `isSupabaseConfigured()` & singleton `getSupabaseClient()` (`null` in demo mode).
- `src/lib/db.ts` — `loadLibraryState`, `createLibraryFromOnboarding`, `saveSettings`, `upsertStudent`, `deleteStudent`, `recordPayment`, `addWaitingEntry`, `removeWaitingEntry`. Automatically normalizes client-side block/student/payment/waiting IDs to UUIDs.
- `src/components/auth/LoginView.tsx` + `src/app/login/page.tsx` — email/password Sign In & Sign Up UI.
- `src/components/app/OnboardingWizard.tsx` — setup wizard for new owners.
- `src/components/app/AppShell.tsx` + `src/app/app/page.tsx` — auth guard + onboarding gate + Supabase-wired `DemoApp`.
- `src/components/demo/DemoApp.tsx` — added optional `mode="supabase"`, `userEmail`, `onLogout`, and `supabaseHandlers` props without changing demo behavior.
- `src/components/Icons.tsx` — added `IconLogOut`.

## Dependency Added
- `@supabase/supabase-js` (no `@supabase/ssr` needed).

## Next Steps for Guru
1. Create a free Supabase project named **`seatsetu`** (separate from TableLeaf).
2. Run `supabase/migrations/0001_init.sql` in Supabase SQL Editor.
3. Copy `.env.local.example` → `.env.local` and paste Project URL + `anon` public key (never `service_role`).
4. Restart `npm run dev` and test `/login` → onboarding → `/app`.
