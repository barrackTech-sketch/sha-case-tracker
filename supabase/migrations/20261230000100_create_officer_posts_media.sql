-- Officer-only media feed, comments, live sessions, and private storage.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'officer-media',
  'officer-media',
  false,
  209715200,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/quicktime', 'video/webm']::text[]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.officer_posts (
  id uuid primary key default gen_random_uuid(),
  officer_id uuid not null references auth.users(id) on delete cascade,
  officer_name text not null,
  officer_email text not null,
  caption text not null default '' check (char_length(caption) <= 5000),
  image_paths text[] not null default '{}',
  video_path text,
  post_type text not null default 'post' check (post_type in ('post', 'live')),
  case_tracking_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (post_type = 'live' or char_length(btrim(caption)) > 0 or cardinality(image_paths) > 0 or video_path is not null)
);

create index if not exists officer_posts_created_at_idx on public.officer_posts (created_at desc);

create table if not exists public.officer_post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.officer_posts(id) on delete cascade,
  officer_id uuid not null references auth.users(id) on delete cascade,
  officer_name text not null,
  officer_email text not null,
  comment_text text not null check (char_length(btrim(comment_text)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists officer_post_comments_post_created_idx on public.officer_post_comments (post_id, created_at asc);

create table if not exists public.officer_live_sessions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null unique references public.officer_posts(id) on delete cascade,
  room_name text not null unique,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  host_id uuid not null references auth.users(id) on delete cascade,
  host_name text not null,
  host_email text not null,
  status text not null default 'live' check (status in ('live', 'ended')),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create index if not exists officer_live_sessions_status_started_idx on public.officer_live_sessions (status, started_at desc);

create or replace function public.is_sha_media_officer()
returns boolean
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select auth.uid() is not null
     and coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'officer') in ('officer', 'admin');
$$;
revoke all on function public.is_sha_media_officer() from public, anon;
grant execute on function public.is_sha_media_officer() to authenticated;

create or replace function public.set_officer_media_actor()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  claims jsonb := auth.jwt();
  resolved_email text := coalesce(nullif(claims ->> 'email', ''), 'unknown');
  resolved_name text;
begin
  if not public.is_sha_media_officer() then raise exception 'Authenticated SHA officer required'; end if;
  resolved_name := coalesce(nullif(claims -> 'user_metadata' ->> 'full_name', ''), nullif(claims -> 'user_metadata' ->> 'name', ''), resolved_email);
  if tg_table_name = 'officer_posts' then
    new.officer_id := auth.uid();
    new.officer_name := resolved_name;
    new.officer_email := resolved_email;
    new.created_at := now();
    new.updated_at := now();
  elsif tg_table_name = 'officer_post_comments' then
    new.officer_id := auth.uid();
    new.officer_name := resolved_name;
    new.officer_email := resolved_email;
    new.created_at := now();
  elsif tg_table_name = 'officer_live_sessions' then
    new.host_id := auth.uid();
    new.host_name := resolved_name;
    new.host_email := resolved_email;
    new.started_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists officer_posts_set_actor on public.officer_posts;
create trigger officer_posts_set_actor before insert on public.officer_posts
  for each row execute function public.set_officer_media_actor();

drop trigger if exists officer_post_comments_set_actor on public.officer_post_comments;
create trigger officer_post_comments_set_actor before insert on public.officer_post_comments
  for each row execute function public.set_officer_media_actor();

drop trigger if exists officer_live_sessions_set_actor on public.officer_live_sessions;
create trigger officer_live_sessions_set_actor before insert on public.officer_live_sessions
  for each row execute function public.set_officer_media_actor();

alter table public.officer_posts enable row level security;
alter table public.officer_post_comments enable row level security;
alter table public.officer_live_sessions enable row level security;

revoke all on public.officer_posts from anon, public;
revoke all on public.officer_post_comments from anon, public;
revoke all on public.officer_live_sessions from anon, public;
grant select, insert, delete on public.officer_posts to authenticated;
grant select, insert, delete on public.officer_post_comments to authenticated;
grant select, insert, update on public.officer_live_sessions to authenticated;

drop policy if exists officer_posts_officer_select on public.officer_posts;
create policy officer_posts_officer_select on public.officer_posts
  for select to authenticated using (public.is_sha_media_officer());
drop policy if exists officer_posts_officer_insert on public.officer_posts;
create policy officer_posts_officer_insert on public.officer_posts
  for insert to authenticated with check (public.is_sha_media_officer() and officer_id = auth.uid());
drop policy if exists officer_posts_owner_delete on public.officer_posts;
create policy officer_posts_owner_delete on public.officer_posts
  for delete to authenticated using (public.is_sha_media_officer() and officer_id = auth.uid());

drop policy if exists officer_post_comments_officer_select on public.officer_post_comments;
create policy officer_post_comments_officer_select on public.officer_post_comments
  for select to authenticated using (public.is_sha_media_officer());
drop policy if exists officer_post_comments_officer_insert on public.officer_post_comments;
create policy officer_post_comments_officer_insert on public.officer_post_comments
  for insert to authenticated with check (public.is_sha_media_officer() and officer_id = auth.uid());
drop policy if exists officer_post_comments_owner_delete on public.officer_post_comments;
create policy officer_post_comments_owner_delete on public.officer_post_comments
  for delete to authenticated using (public.is_sha_media_officer() and officer_id = auth.uid());

drop policy if exists officer_live_sessions_officer_select on public.officer_live_sessions;
create policy officer_live_sessions_officer_select on public.officer_live_sessions
  for select to authenticated using (public.is_sha_media_officer());
drop policy if exists officer_live_sessions_host_insert on public.officer_live_sessions;
create policy officer_live_sessions_host_insert on public.officer_live_sessions
  for insert to authenticated with check (public.is_sha_media_officer() and host_id = auth.uid());
drop policy if exists officer_live_sessions_host_update on public.officer_live_sessions;
create policy officer_live_sessions_host_update on public.officer_live_sessions
  for update to authenticated using (public.is_sha_media_officer() and host_id = auth.uid())
  with check (public.is_sha_media_officer() and host_id = auth.uid());

drop policy if exists officer_media_officer_select on storage.objects;
drop policy if exists officer_media_authenticated_select on storage.objects;
create policy officer_media_officer_select on storage.objects
  for select to authenticated using (bucket_id = 'officer-media' and public.is_sha_media_officer());
drop policy if exists officer_media_officer_insert on storage.objects;
drop policy if exists officer_media_owner_insert on storage.objects;
create policy officer_media_officer_insert on storage.objects
  for insert to authenticated with check (
    bucket_id = 'officer-media' and public.is_sha_media_officer()
    and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists officer_media_owner_delete on storage.objects;
drop policy if exists officer_media_owner_or_admin_delete on storage.objects;
create policy officer_media_owner_delete on storage.objects
  for delete to authenticated using (
    bucket_id = 'officer-media' and public.is_sha_media_officer()
    and (storage.foldername(name))[1] = auth.uid()::text
  );
