-- Phase 15: Student goal tracker (exam name, exam date, daily study goal)
-- NOTE: Do NOT apply automatically from agent; Muse applies this migration.
-- Security: NO anon RLS policy on public.students. Students may only update
-- exam_name, exam_date, and daily_goal_minutes via the server-side route
-- PATCH /api/portal/[token]/goal which strictly validates portal_token and
-- allowlists only these 3 fields.

alter table public.students
  add column if not exists exam_name text,
  add column if not exists exam_date date,
  add column if not exists daily_goal_minutes integer;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'students_daily_goal_minutes_check'
  ) then
    alter table public.students
      add constraint students_daily_goal_minutes_check
      check (
        daily_goal_minutes is null
        or (daily_goal_minutes >= 30 and daily_goal_minutes <= 960)
      );
  end if;
end $$;
