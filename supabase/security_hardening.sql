-- Security hardening for the current Afyalink app.
-- Review first and run in Supabase SQL Editor. This does not remove data.

create or replace function public.afyalink_is_approved_staff(target_user uuid default auth.uid())
returns boolean language sql stable security definer
set search_path = pg_catalog, public
as $$ select exists(select 1 from public.officer_profiles p where (p.user_id=target_user or p.id=target_user) and p.approved is true); $$;
create or replace function public.afyalink_is_admin(target_user uuid default auth.uid())
returns boolean language sql stable security definer
set search_path = pg_catalog, public
as $$ select exists(select 1 from public.officer_profiles p where (p.user_id=target_user or p.id=target_user) and p.approved is true and p.role in ('admin','super_admin')); $$;
create or replace function public.afyalink_is_super_admin(target_user uuid default auth.uid())
returns boolean language sql stable security definer
set search_path = pg_catalog, public
as $$ select exists(select 1 from public.officer_profiles p where (p.user_id=target_user or p.id=target_user) and p.approved is true and p.role='super_admin'); $$;
revoke all on function public.afyalink_is_approved_staff(uuid) from public;
revoke all on function public.afyalink_is_admin(uuid) from public;
revoke all on function public.afyalink_is_super_admin(uuid) from public;
grant execute on function public.afyalink_is_approved_staff(uuid) to authenticated;
grant execute on function public.afyalink_is_admin(uuid) to authenticated;
grant execute on function public.afyalink_is_super_admin(uuid) to authenticated;

-- Remove permissive legacy policies on the sensitive tables being reset below.
do $$ declare p record; begin
  for p in select schemaname,tablename,policyname from pg_policies where schemaname='public' and tablename in ('cases','case_notes','officer_profiles','payments','help_requests','appointments','job_applications','activity_logs','notifications','about_content','desk_status','conference_room','gallery_photos','testimonials','public_videos','announcements','chat_messages','broadcast_reads') loop
    execute format('drop policy if exists %I on %I.%I',p.policyname,p.schemaname,p.tablename);
  end loop;
end $$;

-- Profiles: anon sees approved public-facing columns only. Staff identity and device columns stay private.
alter table public.officer_profiles enable row level security;
revoke all on public.officer_profiles from public, anon;
grant select (full_name,job_title,station,county,phone,whatsapp,photo_url,bio,languages,is_on_duty,approved,officer_code)
  on public.officer_profiles to anon;
grant select,insert,update,delete on public.officer_profiles to authenticated;
create policy officer_profiles_public_approved on public.officer_profiles for select to anon using (approved is true);
create policy officer_profiles_self_read on public.officer_profiles for select to authenticated using (user_id=auth.uid() or id=auth.uid());
create policy officer_profiles_staff_read on public.officer_profiles for select to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy officer_profiles_self_insert on public.officer_profiles for insert to authenticated with check (
  (user_id=auth.uid() or id=auth.uid()) and approved is false and role='officer' and coalesce(is_admin,false)=false
);
create policy officer_profiles_self_update on public.officer_profiles for update to authenticated
  using (user_id=auth.uid() or id=auth.uid()) with check (user_id=auth.uid() or id=auth.uid());
create policy officer_profiles_admin_update on public.officer_profiles for update to authenticated
  using (public.afyalink_is_admin()) with check (public.afyalink_is_admin());
create policy officer_profiles_admin_delete on public.officer_profiles for delete to authenticated using (public.afyalink_is_admin());

create or replace function public.afyalink_guard_profile_security_fields()
returns trigger language plpgsql security definer set search_path=pg_catalog,public
as $$ begin
  if new.role is distinct from old.role and not public.afyalink_is_super_admin() then raise exception 'Only a Super Admin can change staff roles'; end if;
  if new.role is distinct from old.role and (old.user_id=auth.uid() or old.id=auth.uid()) then raise exception 'A Super Admin cannot change their own role'; end if;
  if new.approved is distinct from old.approved and not public.afyalink_is_admin() then raise exception 'Only an Admin can change officer approval'; end if;
  if new.is_admin is distinct from old.is_admin and not public.afyalink_is_super_admin() then raise exception 'Only a Super Admin can change admin flags'; end if;
  return new;
end $$;
drop trigger if exists afyalink_guard_profile_security_fields on public.officer_profiles;
create trigger afyalink_guard_profile_security_fields before update on public.officer_profiles
for each row execute function public.afyalink_guard_profile_security_fields();

-- Cases: public submission is insert-only; tracking remains through track_public_case RPC.
alter table public.cases enable row level security;
revoke all on public.cases from public,anon;
grant insert (tracking_code,full_name,phone,county,category,description,status) on public.cases to anon;
grant select,insert,update,delete on public.cases to authenticated;
create policy cases_public_submit on public.cases for insert to anon with check (
  status='Received' and nullif(btrim(full_name),'') is not null and nullif(btrim(category),'') is not null and nullif(btrim(tracking_code),'') is not null
);
create policy cases_staff_read on public.cases for select to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy cases_staff_insert on public.cases for insert to authenticated with check (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy cases_staff_update on public.cases for update to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin()) with check (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy cases_admin_delete on public.cases for delete to authenticated using (public.afyalink_is_admin());

-- Case notes are officer-only and append-only.
alter table public.case_notes enable row level security;
revoke all on public.case_notes from public,anon;
grant select,insert on public.case_notes to authenticated;
create policy case_notes_staff_read on public.case_notes for select to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy case_notes_staff_insert on public.case_notes for insert to authenticated with check (public.afyalink_is_approved_staff() or public.afyalink_is_admin());

-- Payment rows include phone, payment identifiers and callback payload; never grant anon access.
alter table public.payments enable row level security;
revoke all on public.payments from public,anon;
grant select on public.payments to authenticated;
create policy payments_staff_read on public.payments for select to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin());

-- Public request forms can create rows; only approved staff can read/update them; admin can delete.
alter table public.help_requests enable row level security;
revoke all on public.help_requests from public,anon;
grant insert (full_name,phone,service,message,status) on public.help_requests to anon;
grant select,insert,update,delete on public.help_requests to authenticated;
create policy help_requests_public_submit on public.help_requests for insert to anon with check (status='New');
create policy help_requests_staff_read on public.help_requests for select to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy help_requests_staff_update on public.help_requests for update to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin()) with check (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy help_requests_admin_delete on public.help_requests for delete to authenticated using (public.afyalink_is_admin());

alter table public.appointments enable row level security;
revoke all on public.appointments from public,anon;
grant insert (full_name,phone,service,preferred_date,preferred_time,status) on public.appointments to anon;
grant select,insert,update,delete on public.appointments to authenticated;
create policy appointments_public_submit on public.appointments for insert to anon with check (status='Pending');
create policy appointments_staff_read on public.appointments for select to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy appointments_staff_update on public.appointments for update to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin()) with check (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy appointments_admin_delete on public.appointments for delete to authenticated using (public.afyalink_is_admin());

-- Recruitment records stay private. The duplicate check is a boolean-only RPC below.
alter table public.job_applications enable row level security;
revoke all on public.job_applications from public,anon;
grant insert (reference_code,full_name,phone,email,county,sub_county,job_position,education_level,institution,experience_years,current_occupation,skills,languages,computer_skills,availability,can_work_shifts,cover_letter,referee_name,referee_phone,cv_url,certificate_url,status) on public.job_applications to anon;
grant select,insert,update,delete on public.job_applications to authenticated;
create policy job_applications_public_submit on public.job_applications for insert to anon with check (status='Applied');
create policy job_applications_admin_read on public.job_applications for select to authenticated using (public.afyalink_is_admin());
create policy job_applications_admin_update on public.job_applications for update to authenticated using (public.afyalink_is_admin()) with check (public.afyalink_is_admin());
create policy job_applications_admin_delete on public.job_applications for delete to authenticated using (public.afyalink_is_admin());
create or replace function public.application_already_exists(p_phone text,p_job_position text)
returns boolean language sql stable security definer set search_path=pg_catalog,public
as $$ select exists(select 1 from public.job_applications j where j.job_position=p_job_position and public.normalize_case_phone(j.phone)=public.normalize_case_phone(p_phone)); $$;
revoke all on function public.application_already_exists(text,text) from public;
grant execute on function public.application_already_exists(text,text) to anon,authenticated;

-- Admin-managed content and activity records.
alter table public.activity_logs enable row level security;
revoke all on public.activity_logs from public,anon;
grant select,insert on public.activity_logs to authenticated;
create policy activity_logs_admin_read on public.activity_logs for select to authenticated using (public.afyalink_is_admin());
create policy activity_logs_staff_insert on public.activity_logs for insert to authenticated with check (user_id=auth.uid() and public.afyalink_is_approved_staff());

alter table public.notifications enable row level security;
revoke all on public.notifications from public,anon;
grant select (id,title,message,category,is_pinned,author_name,created_at) on public.notifications to anon;
grant select on public.notifications to authenticated;
grant insert,update,delete on public.notifications to authenticated;
create policy notifications_public_read on public.notifications for select to anon using (true);
create policy notifications_staff_read on public.notifications for select to authenticated using (true);
create policy notifications_admin_insert on public.notifications for insert to authenticated with check (public.afyalink_is_admin() and created_by=auth.uid());
create policy notifications_owner_or_admin_update on public.notifications for update to authenticated using (created_by=auth.uid() or public.afyalink_is_admin()) with check (created_by=auth.uid() or public.afyalink_is_admin());
create policy notifications_owner_or_admin_delete on public.notifications for delete to authenticated using (created_by=auth.uid() or public.afyalink_is_admin());

alter table public.about_content enable row level security;
revoke all on public.about_content from public,anon;
grant select on public.about_content to anon,authenticated;
grant update on public.about_content to authenticated;
create policy about_content_public_read on public.about_content for select to anon using (true);
create policy about_content_staff_read on public.about_content for select to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy about_content_admin_update on public.about_content for update to authenticated using (public.afyalink_is_admin()) with check (public.afyalink_is_admin());

alter table public.desk_status enable row level security;
revoke all on public.desk_status from public,anon;
grant select on public.desk_status to anon,authenticated;
grant update on public.desk_status to authenticated;
create policy desk_status_public_read on public.desk_status for select to anon using (true);
create policy desk_status_staff_read on public.desk_status for select to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy desk_status_admin_update on public.desk_status for update to authenticated using (public.afyalink_is_admin()) with check (public.afyalink_is_admin());

alter table public.conference_room enable row level security;
revoke all on public.conference_room from public,anon;
grant select,update on public.conference_room to authenticated;
create policy conference_room_staff_read on public.conference_room for select to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy conference_room_admin_update on public.conference_room for update to authenticated using (public.afyalink_is_admin()) with check (public.afyalink_is_admin());

alter table public.gallery_photos enable row level security;
revoke all on public.gallery_photos from public,anon;
grant select on public.gallery_photos to anon,authenticated;
grant insert,update,delete on public.gallery_photos to authenticated;
create policy gallery_photos_public_read on public.gallery_photos for select to anon using (true);
create policy gallery_photos_staff_read on public.gallery_photos for select to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy gallery_photos_admin_insert on public.gallery_photos for insert to authenticated with check (public.afyalink_is_admin());
create policy gallery_photos_admin_update on public.gallery_photos for update to authenticated using (public.afyalink_is_admin()) with check (public.afyalink_is_admin());
create policy gallery_photos_admin_delete on public.gallery_photos for delete to authenticated using (public.afyalink_is_admin());

alter table public.testimonials enable row level security;
revoke all on public.testimonials from public,anon;
grant select on public.testimonials to anon,authenticated;
grant insert,update,delete on public.testimonials to authenticated;
create policy testimonials_public_read on public.testimonials for select to anon using (true);
create policy testimonials_staff_read on public.testimonials for select to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy testimonials_admin_insert on public.testimonials for insert to authenticated with check (public.afyalink_is_admin());
create policy testimonials_admin_update on public.testimonials for update to authenticated using (public.afyalink_is_admin()) with check (public.afyalink_is_admin());
create policy testimonials_admin_delete on public.testimonials for delete to authenticated using (public.afyalink_is_admin());

alter table public.public_videos enable row level security;
revoke all on public.public_videos from public,anon;
grant select on public.public_videos to anon,authenticated;
grant insert,update,delete on public.public_videos to authenticated;
create policy public_videos_public_read on public.public_videos for select to anon using (true);
create policy public_videos_staff_read on public.public_videos for select to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy public_videos_admin_insert on public.public_videos for insert to authenticated with check (public.afyalink_is_admin());
create policy public_videos_admin_update on public.public_videos for update to authenticated using (public.afyalink_is_admin()) with check (public.afyalink_is_admin());
create policy public_videos_admin_delete on public.public_videos for delete to authenticated using (public.afyalink_is_admin());

-- Announcements and chat: all officer access requires approval; admin actions are RLS-gated.
alter table public.announcements enable row level security;
revoke all on public.announcements from public,anon;
grant select,insert,update,delete on public.announcements to authenticated;
create policy announcements_staff_read on public.announcements for select to authenticated using (
  public.afyalink_is_admin()
  OR (
    public.afyalink_is_approved_staff()
    AND active IS TRUE
    AND (
      expires_at IS NULL
      OR expires_at >= (now() at time zone 'Africa/Nairobi')::date
    )
  )
);
create policy announcements_admin_insert on public.announcements for insert to authenticated with check (public.afyalink_is_admin() and created_by=auth.uid());
create policy announcements_admin_update on public.announcements for update to authenticated using (public.afyalink_is_admin()) with check (public.afyalink_is_admin());
create policy announcements_admin_delete on public.announcements for delete to authenticated using (public.afyalink_is_admin());

alter table public.chat_messages enable row level security;
alter table public.broadcast_reads enable row level security;
revoke all on public.chat_messages,public.broadcast_reads from public,anon;
grant select,insert,delete on public.chat_messages to authenticated;
grant select,insert on public.broadcast_reads to authenticated;
create policy chat_messages_read_members on public.chat_messages for select to authenticated using (
  (channel_type in ('group','broadcast') and public.afyalink_is_approved_staff())
  or (channel_type='direct' and (public.afyalink_is_super_admin() or ((sender_id=auth.uid() or recipient_id=auth.uid()) and public.afyalink_is_approved_staff())))
);
create policy chat_messages_insert_members on public.chat_messages for insert to authenticated with check (
  sender_id=auth.uid() and public.afyalink_is_approved_staff() and created_at<=now() and (
    (channel_type='group' and recipient_id is null)
    or (channel_type='direct' and recipient_id is not null and recipient_id<>auth.uid() and public.afyalink_is_approved_staff(recipient_id))
    or (channel_type='broadcast' and public.afyalink_is_admin() and recipient_id is null)
  )
);
create policy chat_messages_delete_own_or_admin on public.chat_messages for delete to authenticated using (
  public.afyalink_is_admin() or (sender_id=auth.uid() and created_at>=now()-interval '10 minutes' and public.afyalink_is_approved_staff())
);
create policy broadcast_reads_select_own_or_admin on public.broadcast_reads for select to authenticated using (
  (officer_id=auth.uid() and public.afyalink_is_approved_staff()) or public.afyalink_is_admin()
);
create policy broadcast_reads_insert_self on public.broadcast_reads for insert to authenticated with check (
  officer_id=auth.uid() and public.afyalink_is_approved_staff() and exists(select 1 from public.chat_messages m where m.id=broadcast_id and m.channel_type='broadcast')
);

-- Retired officer media tables remain in the database; keep their rows officers-only.
do $$ declare p record; begin
  for p in select schemaname,tablename,policyname from pg_policies where schemaname='public' and tablename in ('media_posts','media_comments','officer_posts','officer_post_comments','officer_live_sessions') loop
    execute format('drop policy if exists %I on %I.%I',p.policyname,p.schemaname,p.tablename);
  end loop;
end $$;
alter table public.media_posts enable row level security;
alter table public.media_comments enable row level security;
alter table public.officer_posts enable row level security;
alter table public.officer_post_comments enable row level security;
alter table public.officer_live_sessions enable row level security;
revoke all on public.media_posts,public.media_comments,public.officer_posts,public.officer_post_comments,public.officer_live_sessions from public,anon;
grant select,insert,update,delete on public.media_posts,public.media_comments,public.officer_posts,public.officer_post_comments,public.officer_live_sessions to authenticated;
create policy media_posts_staff_read on public.media_posts for select to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy media_posts_staff_insert on public.media_posts for insert to authenticated with check ((public.afyalink_is_approved_staff() or public.afyalink_is_admin()) and created_by=auth.uid());
create policy media_posts_owner_or_admin_update on public.media_posts for update to authenticated using (created_by=auth.uid() or public.afyalink_is_admin()) with check (created_by=auth.uid() or public.afyalink_is_admin());
create policy media_posts_owner_or_admin_delete on public.media_posts for delete to authenticated using (created_by=auth.uid() or public.afyalink_is_admin());
create policy media_comments_staff_read on public.media_comments for select to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy media_comments_staff_insert on public.media_comments for insert to authenticated with check ((public.afyalink_is_approved_staff() or public.afyalink_is_admin()) and author_id=auth.uid());
create policy media_comments_owner_or_admin_delete on public.media_comments for delete to authenticated using (author_id=auth.uid() or public.afyalink_is_admin());
create policy officer_posts_staff_read on public.officer_posts for select to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy officer_posts_staff_insert on public.officer_posts for insert to authenticated with check ((public.afyalink_is_approved_staff() or public.afyalink_is_admin()) and officer_id=auth.uid());
create policy officer_posts_owner_or_admin_delete on public.officer_posts for delete to authenticated using (officer_id=auth.uid() or public.afyalink_is_admin());
create policy officer_comments_staff_read on public.officer_post_comments for select to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy officer_comments_staff_insert on public.officer_post_comments for insert to authenticated with check ((public.afyalink_is_approved_staff() or public.afyalink_is_admin()) and officer_id=auth.uid());
create policy officer_comments_owner_or_admin_delete on public.officer_post_comments for delete to authenticated using (officer_id=auth.uid() or public.afyalink_is_admin());
create policy officer_live_staff_read on public.officer_live_sessions for select to authenticated using (public.afyalink_is_approved_staff() or public.afyalink_is_admin());
create policy officer_live_host_insert on public.officer_live_sessions for insert to authenticated with check ((public.afyalink_is_approved_staff() or public.afyalink_is_admin()) and host_id=auth.uid());
create policy officer_live_host_update on public.officer_live_sessions for update to authenticated using (host_id=auth.uid() or public.afyalink_is_admin()) with check (host_id=auth.uid() or public.afyalink_is_admin());

-- Case evidence stays private. Citizens may upload only to a case-reference folder; approved staff can view/manage it.
update storage.buckets set public=false where id='case-videos';
do $$ declare p record; begin
  for p in select policyname from pg_policies where schemaname='storage' and tablename='objects'
    and (coalesce(qual,'') like '%case-videos%' or coalesce(with_check,'') like '%case-videos%')
  loop execute format('drop policy if exists %I on storage.objects',p.policyname); end loop;
end $$;
create policy case_videos_citizen_upload on storage.objects for insert to anon with check (
  bucket_id='case-videos' and name ~ '^CASE-[0-9]{4}-[0-9]+/[A-Za-z0-9_-]+[.](mp4|mov|webm)$'
);
create policy case_videos_staff_read on storage.objects for select to authenticated using (bucket_id='case-videos' and (public.afyalink_is_approved_staff() or public.afyalink_is_admin()));
create policy case_videos_staff_upload on storage.objects for insert to authenticated with check (bucket_id='case-videos' and (public.afyalink_is_approved_staff() or public.afyalink_is_admin()));
create policy case_videos_staff_delete on storage.objects for delete to authenticated using (bucket_id='case-videos' and (public.afyalink_is_approved_staff() or public.afyalink_is_admin()));

-- Applicant documents contain personal information: private bucket, public upload only, staff-only signed reads.
update storage.buckets set public=false,file_size_limit=5242880,allowed_mime_types=array['application/pdf','image/jpeg','image/png','image/webp']::text[] where id='application-docs';
do $$ declare p record; begin
  for p in select policyname from pg_policies where schemaname='storage' and tablename='objects'
    and (coalesce(qual,'') like '%application-docs%' or coalesce(with_check,'') like '%application-docs%')
  loop execute format('drop policy if exists %I on storage.objects',p.policyname); end loop;
end $$;
create policy application_docs_citizen_upload on storage.objects for insert to anon with check (
  bucket_id='application-docs' and name ~ '^[0-9a-fA-F-]{36}/[A-Za-z0-9._-]+$'
);
create policy application_docs_staff_read on storage.objects for select to authenticated using (bucket_id='application-docs' and public.afyalink_is_admin());

-- Public awareness videos and approved officer portraits are the only public buckets.
update storage.buckets set public=false where id='officer-media';
update storage.buckets set public=true where id in ('public-videos','officer-photos');
do $$ declare p record; begin
  for p in select policyname from pg_policies where schemaname='storage' and tablename='objects'
    and (coalesce(qual,'') like '%public-videos%' or coalesce(with_check,'') like '%public-videos%'
      or coalesce(qual,'') like '%officer-photos%' or coalesce(with_check,'') like '%officer-photos%'
      or coalesce(qual,'') like '%officer-media%' or coalesce(with_check,'') like '%officer-media%')
  loop execute format('drop policy if exists %I on storage.objects',p.policyname); end loop;
end $$;
create policy public_videos_metadata_read on storage.objects for select to anon,authenticated using (bucket_id='public-videos');
create policy public_videos_admin_upload on storage.objects for insert to authenticated with check (bucket_id='public-videos' and public.afyalink_is_admin());
create policy public_videos_admin_delete on storage.objects for delete to authenticated using (bucket_id='public-videos' and public.afyalink_is_admin());
create policy officer_photos_metadata_read on storage.objects for select to anon,authenticated using (bucket_id='officer-photos');
create policy officer_photos_self_upload on storage.objects for insert to authenticated with check (bucket_id='officer-photos' and (storage.foldername(name))[1]=auth.uid()::text);
create policy officer_photos_self_update on storage.objects for update to authenticated using (bucket_id='officer-photos' and (storage.foldername(name))[1]=auth.uid()::text) with check (bucket_id='officer-photos' and (storage.foldername(name))[1]=auth.uid()::text);
create policy officer_photos_admin_delete on storage.objects for delete to authenticated using (bucket_id='officer-photos' and public.afyalink_is_admin());

-- Report current RLS state/policies after this script is run using security_audit_queries.sql.
