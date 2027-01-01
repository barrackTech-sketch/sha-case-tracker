-- Storage policy SQL only. This file does not alter storage.buckets or
-- storage.objects ownership/RLS settings. Run after security_hardening.sql.
-- If SQL Editor reports "must be owner of table objects", use the Dashboard
-- steps below; Supabase-managed storage tables may reject direct policy DDL.
-- Keep application-docs, case-videos, case-videos-private and officer-media
-- non-public. public-videos, officer-photos and officer-avatars are public-read.

-- Public awareness videos: public read; approved staff upload; admins delete.
drop policy if exists public_awareness_video_read on storage.objects;
drop policy if exists public_awareness_video_insert on storage.objects;
drop policy if exists public_awareness_video_delete on storage.objects;
create policy public_awareness_video_read on storage.objects for select to anon, authenticated
  using (bucket_id='public-videos');
create policy public_awareness_video_insert on storage.objects for insert to authenticated
  with check (bucket_id='public-videos' and public.afyalink_is_approved_staff());
create policy public_awareness_video_delete on storage.objects for delete to authenticated
  using (bucket_id='public-videos' and public.afyalink_is_admin());

-- Officer/profile/gallery images: public read; approved staff upload/replace;
-- admin-only delete.
drop policy if exists officer_photos_read on storage.objects;
drop policy if exists officer_photos_insert on storage.objects;
drop policy if exists officer_photos_update on storage.objects;
drop policy if exists officer_photos_delete on storage.objects;
create policy officer_photos_read on storage.objects for select to anon, authenticated
  using (bucket_id in ('officer-photos','officer-avatars'));
create policy officer_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('officer-photos','officer-avatars') and public.afyalink_is_approved_staff());
create policy officer_photos_update on storage.objects for update to authenticated
  using (bucket_id in ('officer-photos','officer-avatars') and public.afyalink_is_approved_staff())
  with check (bucket_id in ('officer-photos','officer-avatars') and public.afyalink_is_approved_staff());
create policy officer_photos_delete on storage.objects for delete to authenticated
  using (bucket_id in ('officer-photos','officer-avatars') and public.afyalink_is_admin());

-- Application documents: anonymous upload is needed by the public application
-- form, but files are not public-readable. Only admins can read/delete them.
drop policy if exists application_docs_anon_insert on storage.objects;
drop policy if exists application_docs_admin_read on storage.objects;
drop policy if exists application_docs_admin_delete on storage.objects;
create policy application_docs_anon_insert on storage.objects for insert to anon
  with check (bucket_id='application-docs');
create policy application_docs_admin_read on storage.objects for select to authenticated
  using (bucket_id='application-docs' and public.afyalink_is_admin());
create policy application_docs_admin_delete on storage.objects for delete to authenticated
  using (bucket_id='application-docs' and public.afyalink_is_admin());

-- Case videos: public submitters may upload evidence but cannot read it back;
-- approved officers can view/upload/remove evidence for case handling.
drop policy if exists case_videos_staff_read on storage.objects;
drop policy if exists case_videos_anon_insert on storage.objects;
drop policy if exists case_videos_staff_insert on storage.objects;
drop policy if exists case_videos_staff_delete on storage.objects;
create policy case_videos_staff_read on storage.objects for select to authenticated
  using (bucket_id in ('case-videos','case-videos-private') and public.afyalink_is_approved_staff());
create policy case_videos_anon_insert on storage.objects for insert to anon
  with check (bucket_id in ('case-videos','case-videos-private'));
create policy case_videos_staff_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('case-videos','case-videos-private') and public.afyalink_is_approved_staff());
create policy case_videos_staff_delete on storage.objects for delete to authenticated
  using (bucket_id in ('case-videos','case-videos-private') and public.afyalink_is_approved_staff());

-- Internal officer media remains private to approved staff.
drop policy if exists internal_media_staff_read on storage.objects;
drop policy if exists internal_media_staff_insert on storage.objects;
drop policy if exists internal_media_admin_delete on storage.objects;
create policy internal_media_staff_read on storage.objects for select to authenticated
  using (bucket_id='officer-media' and public.afyalink_is_approved_staff());
create policy internal_media_staff_insert on storage.objects for insert to authenticated
  with check (bucket_id='officer-media' and public.afyalink_is_approved_staff());
create policy internal_media_admin_delete on storage.objects for delete to authenticated
  using (bucket_id='officer-media' and public.afyalink_is_admin());

-- Dashboard fallback if policy SQL cannot run:
-- 1. Open Supabase Dashboard > Storage > Policies.
-- 2. Select the bucket, choose New policy, and use the policy name/operation above.
-- 3. Set the role to anon or authenticated exactly as shown.
-- 4. For SELECT/DELETE, enter the matching USING expression above.
-- 5. For INSERT, enter the matching WITH CHECK expression above.
-- 6. For UPDATE, enter both the USING and WITH CHECK expressions above.
-- 7. Create each policy separately. Do not enable public access on application-docs,
--    case-videos, case-videos-private, or officer-media.
-- 8. Keep public-videos, officer-photos, and officer-avatars public-read only.
