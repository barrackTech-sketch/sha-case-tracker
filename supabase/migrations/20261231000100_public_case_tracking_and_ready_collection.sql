-- Public case references reuse the existing cases.tracking_code column.
-- Run this migration in the Supabase SQL Editor before deploying the matching UI.

alter table public.cases
  add column if not exists ready_at timestamptz;

alter table public.cases
  drop constraint if exists cases_status_check;

alter table public.cases
  add constraint cases_status_check
  check (status in ('Received', 'In Progress', 'Ready for Collection', 'Resolved'));

create sequence if not exists public.case_reference_seq start with 1000;

select setval(
  'public.case_reference_seq',
  greatest(
    coalesce((
      select max(substring(tracking_code from '^CASE-[0-9]{4}-([0-9]+)$')::bigint)
      from public.cases
      where tracking_code ~ '^CASE-[0-9]{4}-[0-9]+$'
    ), 999),
    999
  ),
  true
);

create or replace function public.next_case_reference()
returns text
language sql
volatile
security definer
set search_path = public, pg_temp
as $$
  select 'CASE-' || to_char(current_date, 'YYYY') || '-' || lpad(nextval('public.case_reference_seq')::text, 4, '0');
$$;

revoke all on function public.next_case_reference() from public;
grant execute on function public.next_case_reference() to anon, authenticated;

-- Existing rows that have no tracking code receive a reference once.
do $$
declare
  case_row record;
begin
  for case_row in
    select id from public.cases
    where tracking_code is null or btrim(tracking_code) = ''
    order by created_at nulls first, id
  loop
    update public.cases
      set tracking_code = public.next_case_reference()
      where id = case_row.id;
  end loop;
end;
$$;

create or replace function public.normalize_case_phone(p_phone text)
returns text
language plpgsql
immutable
security definer
set search_path = public, pg_temp
as $$
declare
  digits text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
begin
  if left(digits, 2) = '00' then
    digits := substring(digits from 3);
  end if;
  if length(digits) = 12 and left(digits, 3) = '254' and substring(digits from 4 for 1) in ('1', '7') then
    return digits;
  elsif length(digits) = 10 and left(digits, 1) = '0' and substring(digits from 2 for 1) in ('1', '7') then
    return '254' || substring(digits from 2);
  elsif length(digits) = 9 and left(digits, 1) in ('1', '7') then
    return '254' || digits;
  end if;
  return null;
end;
$$;

revoke all on function public.normalize_case_phone(text) from public;

create or replace function public.track_public_case(p_lookup text)
returns table (
  reference_number text,
  category text,
  status text,
  date_submitted timestamptz,
  ready_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  normalized_phone text := public.normalize_case_phone(p_lookup);
begin
  if normalized_phone is not null then
    return query
      select c.tracking_code, c.category, c.status, c.created_at, c.ready_at
      from public.cases c
      where public.normalize_case_phone(c.phone) = normalized_phone
      order by c.created_at desc nulls last;
  else
    return query
      select c.tracking_code, c.category, c.status, c.created_at, c.ready_at
      from public.cases c
      where upper(btrim(c.tracking_code)) = upper(btrim(coalesce(p_lookup, '')))
      limit 1;
  end if;
end;
$$;

revoke all on function public.track_public_case(text) from public;
grant execute on function public.track_public_case(text) to anon, authenticated;

create or replace function public.set_case_ready_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'Ready for Collection' then
      new.ready_at := now();
    end if;
  elsif new.status = 'Ready for Collection' and old.status is distinct from new.status then
    new.ready_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists cases_set_ready_at on public.cases;
create trigger cases_set_ready_at
before insert or update of status on public.cases
for each row execute function public.set_case_ready_at();

