-- Per-case officer checklist. The existing cases RLS policies remain in effect.
alter table public.cases
  add column if not exists document_checklist jsonb not null default '{}'::jsonb;
