-- Private video storage for citizen and officer case videos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'case-videos',
  'case-videos',
  false,
  104857600,
  array['video/mp4', 'video/quicktime', 'video/webm']::text[]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists case_videos_public_upload on storage.objects;
create policy case_videos_public_upload
  on storage.objects for insert to anon
  with check (
    bucket_id = 'case-videos'
    and name ~ '^SHA-2026-[A-Z0-9]{6}/[A-Za-z0-9_-]+[.](mp4|mov|webm)$'
  );

drop policy if exists case_videos_officer_select on storage.objects;
create policy case_videos_officer_select
  on storage.objects for select to authenticated
  using (bucket_id = 'case-videos');

drop policy if exists case_videos_officer_insert on storage.objects;
create policy case_videos_officer_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'case-videos'
    and name ~ '^SHA-2026-[A-Z0-9]{6}/[A-Za-z0-9_-]+[.](mp4|mov|webm)$'
  );

drop policy if exists case_videos_officer_delete on storage.objects;
create policy case_videos_officer_delete
  on storage.objects for delete to authenticated
  using (bucket_id = 'case-videos');
