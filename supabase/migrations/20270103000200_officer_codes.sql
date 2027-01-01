-- Stable public officer IDs. Existing approved officers are numbered in
-- available approval/update chronology; new IDs are issued on approval.
alter table public.officer_profiles
  add column if not exists officer_code text,
  add column if not exists approved_at timestamptz;

with numbered as (
  select id, row_number() over (order by coalesce(updated_at, created_at, now()), id) as sequence_number
  from public.officer_profiles
  where approved is true and officer_code is null
)
update public.officer_profiles p
set officer_code = 'AFY-' || case when numbered.sequence_number < 1000
      then lpad(numbered.sequence_number::text, 3, '0') else numbered.sequence_number::text end,
    approved_at = coalesce(p.approved_at, p.updated_at, p.created_at, now())
from numbered
where p.id = numbered.id;

create sequence if not exists public.officer_code_seq start with 1;
select setval(
  'public.officer_code_seq',
  coalesce(max(substring(officer_code from '^AFY-([0-9]+)$')::bigint), 1),
  max(substring(officer_code from '^AFY-([0-9]+)$')::bigint) is not null
)
from public.officer_profiles;

create unique index if not exists officer_profiles_officer_code_unique
  on public.officer_profiles (officer_code)
  where officer_code is not null;

create or replace function public.assign_officer_code_on_approval()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  next_code bigint;
begin
  if new.approved is true then
    if new.officer_code is null then
      next_code := nextval('public.officer_code_seq');
      new.officer_code := 'AFY-' || case when next_code < 1000
        then lpad(next_code::text, 3, '0') else next_code::text end;
    end if;
    if tg_op = 'INSERT' then
      new.approved_at := coalesce(new.approved_at, now());
    elsif old.approved is distinct from true then
      new.approved_at := coalesce(new.approved_at, now());
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists officer_profiles_assign_code_on_approval on public.officer_profiles;
create trigger officer_profiles_assign_code_on_approval
before insert or update of approved, officer_code, approved_at on public.officer_profiles
for each row execute function public.assign_officer_code_on_approval();
