-- Public homepage statistics return aggregate counts only; no case or officer
-- fields are exposed. Run this migration in Supabase before deployment.
create or replace function public.public_home_stats()
returns table (
  total_cases bigint,
  cases_resolved bigint,
  officers_on_duty bigint,
  cases_this_month bigint
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  with month_bounds as (
    select
      (date_trunc('month', timezone('Africa/Nairobi', now())) at time zone 'Africa/Nairobi') as month_start,
      ((date_trunc('month', timezone('Africa/Nairobi', now())) + interval '1 month') at time zone 'Africa/Nairobi') as month_end
  )
  select
    (select count(*) from public.cases),
    (select count(*) from public.cases where status = 'Resolved'),
    (select count(*) from public.officer_profiles where approved is true and is_on_duty is true),
    (select count(*) from public.cases c cross join month_bounds b where c.created_at >= b.month_start and c.created_at < b.month_end);
$$;

revoke all on function public.public_home_stats() from public;
grant execute on function public.public_home_stats() to anon, authenticated;
