-- Phase 36: Allow Web Push subscriptions linked to student portal records
-- so library owners can send short notice board notifications to opted-in students.
-- Safe & additive: existing owner push subscriptions keep owner_id NOT NULL.

alter table public.push_subscriptions
  alter column owner_id drop not null;

alter table public.push_subscriptions
  add column if not exists student_id uuid references public.students(id) on delete cascade;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'push_subscriptions_subject_check'
  ) then
    alter table public.push_subscriptions
      add constraint push_subscriptions_subject_check
      check (owner_id is not null or student_id is not null);
  end if;
end
$$;

create index if not exists idx_push_subscriptions_student_id
  on public.push_subscriptions(student_id)
  where student_id is not null;

create index if not exists idx_push_subscriptions_library_student
  on public.push_subscriptions(library_id, student_id)
  where student_id is not null;
