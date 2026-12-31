-- Phase 32: Allow custom shifts per library (e.g., Afternoon, Night)
-- Replaces hardcoded ('morning', 'evening', 'full_day') check constraints
-- with safe slug validation, and validates join_requests against the library's
-- actual configured rows in public.shifts.

-- 1. Relax public.shifts(id) check constraint
do $$
declare
  c_name text;
begin
  select conname into c_name
  from pg_constraint
  where conrelid = 'public.shifts'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) like '%morning%evening%full_day%';
  if c_name is not null then
    execute format('alter table public.shifts drop constraint %I', c_name);
  end if;
end $$;

alter table public.shifts
  drop constraint if exists shifts_id_format_check;

alter table public.shifts
  add constraint shifts_id_format_check
  check (id ~ '^[a-z0-9_]{2,40}$');

-- 2. Relax public.join_requests(preferred_shift_id) check constraint
do $$
declare
  c_name text;
begin
  select conname into c_name
  from pg_constraint
  where conrelid = 'public.join_requests'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) like '%morning%evening%full_day%';
  if c_name is not null then
    execute format('alter table public.join_requests drop constraint %I', c_name);
  end if;
end $$;

alter table public.join_requests
  drop constraint if exists join_requests_preferred_shift_id_format_check;

alter table public.join_requests
  add constraint join_requests_preferred_shift_id_format_check
  check (preferred_shift_id ~ '^[a-z0-9_]{2,40}$');

-- 3. Update submit_join_request RPC to accept any shift configured for that library
create or replace function public.submit_join_request(
  p_code text,
  p_name text,
  p_phone text,
  p_shift text,
  p_exam text default 'Other',
  p_gender text default null,
  p_join_date date default current_date,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lib_id uuid;
  v_clean_phone text;
  v_clean_name text;
  v_clean_gender text;
  v_clean_shift text;
begin
  v_clean_name := trim(coalesce(p_name, ''));
  v_clean_phone := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10);
  v_clean_shift := lower(trim(coalesce(p_shift, '')));

  if length(v_clean_name) < 2 or length(v_clean_name) > 120 then
    return jsonb_build_object('ok', false, 'error', 'invalid_name');
  end if;

  if v_clean_phone !~ '^[0-9]{10}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_phone');
  end if;

  if v_clean_shift !~ '^[a-z0-9_]{2,40}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_shift');
  end if;

  v_clean_gender := case
    when p_gender in ('male', 'female', 'other') then p_gender
    else null
  end;

  select id into v_lib_id
  from public.libraries
  where lower(join_code) = lower(trim(coalesce(p_code, '')))
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'library_not_found');
  end if;

  if not exists (
    select 1 from public.shifts
    where library_id = v_lib_id and id = v_clean_shift
  ) then
    return jsonb_build_object('ok', false, 'error', 'invalid_shift');
  end if;

  if exists (
    select 1 from public.join_requests
    where library_id = v_lib_id and phone = v_clean_phone and status = 'blocked'
  ) then
    return jsonb_build_object('ok', false, 'error', 'blocked');
  end if;

  if exists (
    select 1 from public.join_requests
    where library_id = v_lib_id and phone = v_clean_phone and status = 'pending'
  ) then
    return jsonb_build_object('ok', false, 'error', 'duplicate_pending');
  end if;

  insert into public.join_requests (
    library_id,
    name,
    phone,
    preferred_shift_id,
    exam_target,
    gender,
    preferred_join_date,
    notes,
    status
  ) values (
    v_lib_id,
    v_clean_name,
    v_clean_phone,
    v_clean_shift,
    left(coalesce(nullif(trim(p_exam), ''), 'Other'), 40),
    v_clean_gender,
    coalesce(p_join_date, current_date),
    nullif(left(trim(coalesce(p_notes, '')), 300), ''),
    'pending'
  );

  return jsonb_build_object('ok', true);
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'duplicate_pending');
end;
$$;

grant execute on function public.submit_join_request(text, text, text, text, text, text, date, text) to anon, authenticated;
