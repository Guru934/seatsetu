-- Phase 34: Google Review Link & Owner Notice Board
-- Adds optional google_review_url, notice_text, and notice_updated_at columns to public.libraries.
-- Note: Do not execute automatically; supervisor applies in Supabase.

alter table public.libraries
  add column if not exists google_review_url text,
  add column if not exists notice_text text,
  add column if not exists notice_updated_at timestamptz;
