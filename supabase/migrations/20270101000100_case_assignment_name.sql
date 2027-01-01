-- Adds the explicit display-name field while keeping the existing assigned_name
-- column in sync for older app versions and existing integrations.
alter table public.cases
  add column if not exists assigned_to_name text;

update public.cases
set assigned_to_name = assigned_name
where assigned_to_name is null and assigned_name is not null;

create or replace function public.sync_case_assignment_name_columns()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    new.assigned_to_name := coalesce(new.assigned_to_name, new.assigned_name);
    new.assigned_name := coalesce(new.assigned_name, new.assigned_to_name);
  elsif new.assigned_to_name is distinct from old.assigned_to_name then
    new.assigned_name := new.assigned_to_name;
  elsif new.assigned_name is distinct from old.assigned_name then
    new.assigned_to_name := new.assigned_name;
  end if;
  return new;
end;
$$;

drop trigger if exists sync_case_assignment_name_columns on public.cases;
create trigger sync_case_assignment_name_columns
before insert or update of assigned_name, assigned_to_name on public.cases
for each row execute function public.sync_case_assignment_name_columns();
