-- SeatSetu — Phase 3 Migration
-- Adds customizable WhatsApp reminder template on libraries
-- and left_date on students for monthly report tracking (chhode hue students).
-- NOTE: Do NOT apply automatically from agy; Muse applies this in Supabase.

alter table public.libraries
  add column if not exists whatsapp_template text;

alter table public.students
  add column if not exists left_date date;
