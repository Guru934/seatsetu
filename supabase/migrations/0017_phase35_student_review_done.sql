-- Phase 35: Track when a student clicks or confirms the Google review prompt
-- NOTE: Do NOT apply automatically from agent; supervisor applies this migration.
-- Security: NO anon RLS policy on public.students. Students may only set
-- review_done_at on their own active row via the server-side route
-- POST /api/portal/[token]/review which strictly validates portal_token,
-- applies rate limiting, accepts no arbitrary body fields, and only sets
-- review_done_at once (when currently null).

alter table public.students
  add column if not exists review_done_at timestamptz;
