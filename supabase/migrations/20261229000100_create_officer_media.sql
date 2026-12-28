-- Private officer media posts and comments, with a private object bucket.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'officer-media',
  'officer-media',
  false,
  209715200,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'video/mp4', 'video/quicktime', 'video/webm'
  ]::text[]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.media_posts (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete cascade,
  officer_name text not null,
  officer_email text not null,
  post_type text not null check (post_type in ('image', 'video', 'live')),
  title text not null check (char_length(btrim(title)) between 1 and 180),
  caption text not null default '' check (char_length(caption) <= 5000),
  case_tracking_code text,
  media_path text,
  livekit_room_name text unique,
  status text not null default 'published'
    check (status in ('published', 'live', 'recorded', 'recording_failed', 'ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists media_posts_created_at_idx on public.media_posts (created_at desc);
create index if not exists media_posts_status_created_at_idx on public.media_posts (status, created_at desc);

create table if not exists public.media_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.media_posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  officer_name text not null,
  officer_email text not null,
  comment_text text not null check (char_length(btrim(comment_text)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists media_comments_post_created_idx on public.media_comments (post_id, created_at asc);

create or replace function public.prepare_media_post_actor()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  claims jsonb := auth.jwt();
begin
  if auth.uid() is null then raise exception 'Authenticated officer required'; end if;
  new.created_by := auth.uid();
  new.officer_email := coalesce(nullif(claims ->> 'email', ''), 'unknown');
  new.officer_name := coalesce(
    nullif(claims -> 'user_metadata' ->> 'full_name', ''),
    nullif(claims -> 'user_metadata' ->> 'name', ''),
    new.officer_email
  );
  new.created_at := now();
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.prepare_media_comment_actor()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  claims jsonb := auth.jwt();
begin
  if auth.uid() is null then raise exception 'Authenticated officer required'; end if;
  new.author_id := auth.uid();
  new.officer_email := coalesce(nullif(claims ->> 'email', ''), 'unknown');
  new.officer_name := coalesce(
    nullif(claims -> 'user_metadata' ->> 'full_name', ''),
    nullif(claims -> 'user_metadata' ->> 'name', ''),
    new.officer_email
  );
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists media_posts_prepare_actor on public.media_posts;
create trigger media_posts_prepare_actor before insert on public.media_posts
  for each row execute function public.prepare_media_post_actor();

drop trigger if exists media_comments_prepare_actor on public.media_comments;
create trigger media_comments_prepare_actor before insert on public.media_comments
  for each row execute function public.prepare_media_comment_actor();

alter table public.media_posts enable row level security;
alter table public.media_comments enable row level security;
grant select, insert, update, delete on public.media_posts to authenticated;
grant select, insert, delete on public.media_comments to authenticated;

drop policy if exists media_posts_officer_select on public.media_posts;
create policy media_posts_officer_select on public.media_posts
  for select to authenticated using (auth.uid() is not null);

drop policy if exists media_posts_officer_insert on public.media_posts;
create policy media_posts_officer_insert on public.media_posts
  for insert to authenticated with check (created_by = auth.uid());

drop policy if exists media_posts_owner_or_admin_update on public.media_posts;
create policy media_posts_owner_or_admin_update on public.media_posts
  for update to authenticated
  using (created_by = auth.uid() or coalesce(auth.jwt() -> 'app_metadata' ->> 'role' = 'admin', false))
  with check (created_by = auth.uid() or coalesce(auth.jwt() -> 'app_metadata' ->> 'role' = 'admin', false));

drop policy if exists media_posts_owner_or_admin_delete on public.media_posts;
create policy media_posts_owner_or_admin_delete on public.media_posts
  for delete to authenticated
  using (created_by = auth.uid() or coalesce(auth.jwt() -> 'app_metadata' ->> 'role' = 'admin', false));

drop policy if exists media_comments_officer_select on public.media_comments;
create policy media_comments_officer_select on public.media_comments
  for select to authenticated using (auth.uid() is not null);

drop policy if exists media_comments_officer_insert on public.media_comments;
create policy media_comments_officer_insert on public.media_comments
  for insert to authenticated with check (author_id = auth.uid());

drop policy if exists media_comments_owner_or_admin_delete on public.media_comments;
create policy media_comments_owner_or_admin_delete on public.media_comments
  for delete to authenticated
  using (author_id = auth.uid() or coalesce(auth.jwt() -> 'app_metadata' ->> 'role' = 'admin', false));

drop policy if exists officer_media_authenticated_select on storage.objects;
create policy officer_media_authenticated_select on storage.objects
  for select to authenticated using (bucket_id = 'officer-media');

drop policy if exists officer_media_owner_insert on storage.objects;
create policy officer_media_owner_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'officer-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists officer_media_owner_or_admin_delete on storage.objects;
create policy officer_media_owner_or_admin_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'officer-media'
    and (
      owner_id = auth.uid()::text
      or coalesce(auth.jwt() -> 'app_metadata' ->> 'role' = 'admin', false)
    )
  );
