-- SeatSetu — Phase 7: Structured block seating layout & section labels
-- Backward compatible: existing blocks keep layout = NULL and render with the legacy flat grid.
-- RLS: existing owner isolation policies on public.blocks (from 0001_init.sql) and
-- admin SELECT policy (from 0004_admin.sql) apply automatically to these new columns.

alter table public.blocks
  add column if not exists layout jsonb default null,
  add column if not exists seat_sections jsonb not null default '{}'::jsonb;

comment on column public.blocks.layout is
  'Optional array of SeatRow objects: [{ id, name, layoutType: "double"|"single"|"cabin", seatsPerSide, seatStart, sectionLabel? }]';

comment on column public.blocks.seat_sections is
  'Optional map of seat number string to section label, e.g. {"14": "Girls", "15": "AC"}';
