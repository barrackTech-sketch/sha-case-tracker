create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  type text not null default 'General' check (type in ('General','Urgent','Meeting','System')),
  expires_at date,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists announcements_active_created_idx
  on public.announcements (active, created_at desc);

create or replace function public.is_afyalink_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.officer_profiles p
    where (p.user_id = auth.uid() or p.id = auth.uid())
      and p.role in ('admin','super_admin')
  );
$$;

revoke all on function public.is_afyalink_admin() from public;
grant execute on function public.is_afyalink_admin() to authenticated;

alter table public.announcements enable row level security;
grant select, insert, update on public.announcements to authenticated;

drop policy if exists announcements_read_active_or_admin on public.announcements;
create policy announcements_read_active_or_admin
on public.announcements for select to authenticated
using (
  public.is_afyalink_admin()
  or (active is true and (expires_at is null or expires_at >= (now() at time zone 'Africa/Nairobi')::date))
);

drop policy if exists announcements_admin_insert on public.announcements;
create policy announcements_admin_insert
on public.announcements for insert to authenticated
with check (public.is_afyalink_admin());

drop policy if exists announcements_admin_update on public.announcements;
create policy announcements_admin_update
on public.announcements for update to authenticated
using (public.is_afyalink_admin())
with check (public.is_afyalink_admin());
