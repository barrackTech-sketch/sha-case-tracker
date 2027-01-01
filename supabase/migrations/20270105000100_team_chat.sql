create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  channel_type text not null check (channel_type in ('group','direct','broadcast')),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  broadcast_title text,
  broadcast_type text check (broadcast_type is null or broadcast_type in ('General','Urgent','Meeting','System')),
  is_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  constraint chat_message_channel_shape check (
    (channel_type = 'group' and recipient_id is null and broadcast_title is null and broadcast_type is null and is_pinned = false)
    or (channel_type = 'direct' and recipient_id is not null and recipient_id <> sender_id and broadcast_title is null and broadcast_type is null and is_pinned = false)
    or (channel_type = 'broadcast' and recipient_id is null and nullif(btrim(broadcast_title),'') is not null and broadcast_type is not null)
  )
);

create index if not exists chat_messages_channel_created_idx on public.chat_messages(channel_type, created_at desc);
create index if not exists chat_messages_direct_pair_idx on public.chat_messages(sender_id, recipient_id, created_at desc) where channel_type = 'direct';
create index if not exists chat_messages_recipient_pair_idx on public.chat_messages(recipient_id, sender_id, created_at desc) where channel_type = 'direct';
create index if not exists chat_messages_broadcast_idx on public.chat_messages(created_at desc) where channel_type = 'broadcast';

create table if not exists public.broadcast_reads (
  broadcast_id uuid not null references public.chat_messages(id) on delete cascade,
  officer_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (broadcast_id, officer_id)
);
create index if not exists broadcast_reads_officer_idx on public.broadcast_reads(officer_id, read_at desc);

create or replace function public.chat_is_approved_officer(target_user uuid default auth.uid())
returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.officer_profiles p
    where (p.user_id = target_user or p.id = target_user)
      and p.approved is true
  );
$$;

create or replace function public.chat_is_admin(target_user uuid default auth.uid())
returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.officer_profiles p
    where (p.user_id = target_user or p.id = target_user)
      and p.role in ('admin','super_admin')
  );
$$;

create or replace function public.chat_is_super_admin(target_user uuid default auth.uid())
returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.officer_profiles p
    where (p.user_id = target_user or p.id = target_user)
      and p.role = 'super_admin'
  );
$$;

revoke all on function public.chat_is_approved_officer(uuid) from public;
revoke all on function public.chat_is_admin(uuid) from public;
revoke all on function public.chat_is_super_admin(uuid) from public;
grant execute on function public.chat_is_approved_officer(uuid) to authenticated;
grant execute on function public.chat_is_admin(uuid) to authenticated;
grant execute on function public.chat_is_super_admin(uuid) to authenticated;

alter table public.chat_messages enable row level security;
alter table public.broadcast_reads enable row level security;
revoke all on public.chat_messages from anon, public;
revoke all on public.broadcast_reads from anon, public;
grant select, insert, delete on public.chat_messages to authenticated;
grant select, insert on public.broadcast_reads to authenticated;

drop policy if exists chat_messages_read_members on public.chat_messages;
create policy chat_messages_read_members on public.chat_messages
for select to authenticated
using (
  (channel_type in ('group','broadcast') and (public.chat_is_approved_officer(auth.uid()) or public.chat_is_admin(auth.uid())))
  or (channel_type = 'direct' and (sender_id = auth.uid() or recipient_id = auth.uid() or public.chat_is_super_admin(auth.uid())))
);

drop policy if exists chat_messages_insert_members on public.chat_messages;
create policy chat_messages_insert_members on public.chat_messages
for insert to authenticated
with check (
  sender_id = auth.uid()
  and created_at <= now()
  and (
    (channel_type = 'group' and recipient_id is null and (public.chat_is_approved_officer(auth.uid()) or public.chat_is_admin(auth.uid())))
    or (channel_type = 'direct' and recipient_id is not null and recipient_id <> auth.uid()
        and (public.chat_is_approved_officer(auth.uid()) or public.chat_is_super_admin(auth.uid())) and public.chat_is_approved_officer(recipient_id))
    or (channel_type = 'broadcast' and recipient_id is null and public.chat_is_admin(auth.uid()))
  )
);

drop policy if exists chat_messages_delete_own_or_admin on public.chat_messages;
create policy chat_messages_delete_own_or_admin on public.chat_messages
for delete to authenticated
using (
  public.chat_is_admin(auth.uid())
  or (sender_id = auth.uid() and created_at >= now() - interval '10 minutes')
);

drop policy if exists broadcast_reads_select_own_or_admin on public.broadcast_reads;
create policy broadcast_reads_select_own_or_admin on public.broadcast_reads
for select to authenticated
using (officer_id = auth.uid() or public.chat_is_admin(auth.uid()));

drop policy if exists broadcast_reads_insert_self on public.broadcast_reads;
create policy broadcast_reads_insert_self on public.broadcast_reads
for insert to authenticated
with check (
  officer_id = auth.uid()
  and public.chat_is_approved_officer(auth.uid())
  and exists (select 1 from public.chat_messages m where m.id = broadcast_id and m.channel_type = 'broadcast')
);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages') then
      execute 'alter publication supabase_realtime add table public.chat_messages';
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'broadcast_reads') then
      execute 'alter publication supabase_realtime add table public.broadcast_reads';
    end if;
  end if;
end $$;
