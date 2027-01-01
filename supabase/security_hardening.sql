-- Afyalink security hardening for the exact live schema supplied by the owner.
-- Re-runnable: policies/triggers are dropped before recreation and functions use
-- CREATE OR REPLACE. Run as the Supabase SQL Editor project owner.

begin;

-- Role checks are centralized and run as the function owner so RLS policies can
-- safely inspect officer_profiles without opening that table to anonymous users.
create or replace function public.afyalink_is_approved_staff(target_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = pg_catalog, public
as $$ select exists (
  select 1 from public.officer_profiles p
  where (p.user_id = target_user or p.id = target_user) and p.approved is true
); $$;

create or replace function public.afyalink_is_admin(target_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = pg_catalog, public
as $$ select exists (
  select 1 from public.officer_profiles p
  where (p.user_id = target_user or p.id = target_user) and p.approved is true
    and p.role in ('admin','super_admin')
); $$;

create or replace function public.afyalink_is_super_admin(target_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = pg_catalog, public
as $$ select exists (
  select 1 from public.officer_profiles p
  where (p.user_id = target_user or p.id = target_user) and p.approved is true
    and p.role = 'super_admin'
); $$;

revoke all on function public.afyalink_is_approved_staff(uuid) from public, anon;
revoke all on function public.afyalink_is_admin(uuid) from public, anon;
revoke all on function public.afyalink_is_super_admin(uuid) from public, anon;
grant execute on function public.afyalink_is_approved_staff(uuid) to authenticated;
grant execute on function public.afyalink_is_admin(uuid) to authenticated;
grant execute on function public.afyalink_is_super_admin(uuid) to authenticated;

-- Remove prior policies on the known tables so a partial earlier run cannot
-- leave a permissive policy alongside this policy set.
do $$ declare t text; p record;
begin
  foreach t in array array[
    'about_content','activity_logs','announcements','appointments','broadcast_reads',
    'case_notes','cases','chat_messages','conference_room','desk_status','gallery_photos',
    'help_requests','job_applications','media_comments','media_posts','notifications',
    'officer_devices','officer_live_sessions','officer_post_comments','officer_posts',
    'officer_profiles','payments','payments_test_backup','public_videos','testimonials'
  ] loop
    for p in select policyname from pg_policies where schemaname='public' and tablename=t loop
      execute format('drop policy if exists %I on public.%I',p.policyname,t);
    end loop;
  end loop;
end $$;

alter table public.about_content enable row level security;
alter table public.activity_logs enable row level security;
alter table public.announcements enable row level security;
alter table public.appointments enable row level security;
alter table public.broadcast_reads enable row level security;
alter table public.case_notes enable row level security;
alter table public.cases enable row level security;
alter table public.chat_messages enable row level security;
alter table public.conference_room enable row level security;
alter table public.desk_status enable row level security;
alter table public.gallery_photos enable row level security;
alter table public.help_requests enable row level security;
alter table public.job_applications enable row level security;
alter table public.media_comments enable row level security;
alter table public.media_posts enable row level security;
alter table public.notifications enable row level security;
alter table public.officer_devices enable row level security;
alter table public.officer_live_sessions enable row level security;
alter table public.officer_post_comments enable row level security;
alter table public.officer_posts enable row level security;
alter table public.officer_profiles enable row level security;
alter table public.payments enable row level security;
alter table public.payments_test_backup enable row level security;
alter table public.public_videos enable row level security;
alter table public.testimonials enable row level security;

-- Remove broad table grants left by earlier setup, then grant only what the UI
-- needs. RLS policies below remain the row-level authority.
revoke all on public.about_content, public.activity_logs, public.announcements,
 public.appointments, public.broadcast_reads, public.case_notes, public.cases,
 public.chat_messages, public.conference_room, public.desk_status, public.gallery_photos,
 public.help_requests, public.job_applications, public.media_comments, public.media_posts,
 public.notifications, public.officer_devices, public.officer_live_sessions,
 public.officer_post_comments, public.officer_posts, public.officer_profiles,
 public.payments, public.payments_test_backup, public.public_videos, public.testimonials
 from public, anon, authenticated;

grant select on public.about_content, public.announcements, public.appointments,
 public.broadcast_reads, public.case_notes, public.cases, public.chat_messages,
 public.conference_room, public.desk_status, public.gallery_photos, public.help_requests,
 public.job_applications, public.media_comments, public.media_posts, public.notifications,
 public.officer_devices, public.officer_live_sessions, public.officer_post_comments,
 public.officer_posts, public.officer_profiles, public.payments, public.public_videos,
 public.testimonials to authenticated;
grant insert, update, delete on public.about_content, public.announcements,
 public.appointments, public.broadcast_reads, public.case_notes, public.cases,
 public.chat_messages, public.conference_room, public.desk_status, public.gallery_photos,
 public.help_requests, public.job_applications, public.media_comments, public.media_posts,
 public.notifications, public.officer_devices, public.officer_live_sessions,
 public.officer_post_comments, public.officer_posts, public.officer_profiles,
 public.public_videos, public.testimonials to authenticated;
grant select (id,ngo_name,tagline,who_we_are,mission,vision,what_we_do,services,impact_stats,phone,email,location,updated_at,phone2)
 on public.about_content to anon;
grant select (id,title,message,type,expires_at,active,created_at,updated_at)
 on public.announcements to anon;
grant select (id,title,message,category,is_pinned,author_name,created_at)
 on public.notifications to anon;
grant select (id,status,waiting_time,updated_at) on public.desk_status to anon;
grant select (id,photo_url,caption,created_at) on public.gallery_photos to anon;
grant select (id,title,caption,video_url,storage_path,created_at) on public.public_videos to anon;
grant select (id,citizen_name,service,story,photo_url,created_at) on public.testimonials to anon;
grant select (full_name,role_title,job_title,station,county,phone,whatsapp,avatar_url,photo_url,bio,skills,languages,shift,is_on_duty,approved,officer_code)
 on public.officer_profiles to anon;
grant insert (tracking_code,full_name,phone,county,category,description,status) on public.cases to anon;
grant insert (full_name,phone,service,message,status) on public.help_requests to anon;
grant insert (citizen_name,phone,service,preferred_date,preferred_time,status) on public.appointments to anon;
grant insert (reference_code,full_name,phone,email,county,sub_county,job_position,education_level,institution,experience_years,current_occupation,skills,languages,computer_skills,availability,can_work_shifts,cover_letter,referee_name,referee_phone,cv_url,certificate_url,status)
 on public.job_applications to anon;

-- Public information: only the requested read surfaces are anonymous.
create policy about_public_read on public.about_content for select to anon, authenticated using (true);
create policy announcements_public_active_read on public.announcements for select to anon
 using (active is true and (expires_at is null or expires_at >= (now() at time zone 'Africa/Nairobi')::date));
create policy announcements_staff_read on public.announcements for select to authenticated
 using (public.afyalink_is_admin() or (public.afyalink_is_approved_staff() and active is true
   and (expires_at is null or expires_at >= (now() at time zone 'Africa/Nairobi')::date)));
create policy notifications_public_read on public.notifications for select to anon, authenticated using (true);
create policy desk_status_public_read on public.desk_status for select to anon, authenticated using (true);
create policy gallery_public_read on public.gallery_photos for select to anon, authenticated using (true);
create policy public_videos_public_read on public.public_videos for select to anon, authenticated using (true);
create policy testimonials_public_read on public.testimonials for select to anon, authenticated using (true);
create policy profiles_public_approved_read on public.officer_profiles for select to anon using (approved is true);
create policy profiles_staff_read on public.officer_profiles for select to authenticated
 using (public.afyalink_is_approved_staff());

-- Profile self-service and protected approval/role fields.
create policy profiles_self_read on public.officer_profiles for select to authenticated
 using (user_id=auth.uid() or id=auth.uid());
create policy profiles_self_insert on public.officer_profiles for insert to authenticated
 with check ((user_id=auth.uid() or id=auth.uid()) and coalesce(role,'officer')='officer'
   and coalesce(approved,false)=false and coalesce(is_admin,false)=false);
create policy profiles_self_update on public.officer_profiles for update to authenticated
 using (user_id=auth.uid() or id=auth.uid()) with check (user_id=auth.uid() or id=auth.uid());
create policy profiles_admin_update on public.officer_profiles for update to authenticated
 using (public.afyalink_is_admin()) with check (public.afyalink_is_admin());
create policy profiles_admin_delete on public.officer_profiles for delete to authenticated using (public.afyalink_is_admin());

create or replace function public.afyalink_guard_profile_security_fields()
returns trigger language plpgsql security definer set search_path=pg_catalog,public
as $$ begin
  if (new.role is distinct from old.role or new.is_admin is distinct from old.is_admin)
     and not public.afyalink_is_super_admin() then
    raise exception 'Only a super admin can change staff roles';
  end if;
  if new.approved is distinct from old.approved and not public.afyalink_is_admin() then
    raise exception 'Only an admin can change officer approval';
  end if;
  if (old.user_id=auth.uid() or old.id=auth.uid()) and new.role is distinct from old.role then
    raise exception 'You cannot change your own role';
  end if;
  return new;
end $$;
drop trigger if exists afyalink_guard_profile_security_fields on public.officer_profiles;
create trigger afyalink_guard_profile_security_fields before update on public.officer_profiles
 for each row execute function public.afyalink_guard_profile_security_fields();

-- Cases: anonymous submit only; tracking is through a minimal RPC, never table SELECT.
create policy cases_public_insert on public.cases for insert to anon
 with check (nullif(btrim(full_name),'') is not null and nullif(btrim(category),'') is not null
   and status='Received');
create policy cases_staff_read on public.cases for select to authenticated using (public.afyalink_is_approved_staff());
create policy cases_staff_insert on public.cases for insert to authenticated
 with check (public.afyalink_is_approved_staff());
create policy cases_staff_update on public.cases for update to authenticated
 using (public.afyalink_is_approved_staff()) with check (public.afyalink_is_approved_staff());
create policy cases_admin_delete on public.cases for delete to authenticated using (public.afyalink_is_admin());

create or replace function public.afyalink_guard_case_assignment()
returns trigger language plpgsql security definer set search_path=pg_catalog,public
as $$ begin
  if (new.assigned_to is distinct from old.assigned_to or new.assigned_name is distinct from old.assigned_name
      or new.assigned_to_name is distinct from old.assigned_to_name or new.assigned_at is distinct from old.assigned_at)
     and not public.afyalink_is_admin() then
    raise exception 'Only an admin can change case assignment';
  end if;
  return new;
end $$;
drop trigger if exists afyalink_guard_case_assignment on public.cases;
create trigger afyalink_guard_case_assignment before update on public.cases
 for each row execute function public.afyalink_guard_case_assignment();

create or replace function public.afyalink_set_case_ready_at()
returns trigger language plpgsql set search_path=pg_catalog,public
as $$ begin
  if new.status='Ready for Collection' and old.status is distinct from new.status then new.ready_at=now(); end if;
  return new;
end $$;
drop trigger if exists afyalink_set_case_ready_at on public.cases;
create trigger afyalink_set_case_ready_at before update of status on public.cases
 for each row execute function public.afyalink_set_case_ready_at();

create or replace function public.afyalink_normalize_phone(value text)
returns text language sql immutable set search_path=pg_catalog
as $$ select case
  when regexp_replace(coalesce(value,''),'[^0-9]','','g') like '00254%' then substring(regexp_replace(value,'[^0-9]','','g') from 3)
  when regexp_replace(coalesce(value,''),'[^0-9]','','g') like '254%' then regexp_replace(value,'[^0-9]','','g')
  when regexp_replace(coalesce(value,''),'[^0-9]','','g') like '0%' then '254'||substring(regexp_replace(value,'[^0-9]','','g') from 2)
  else regexp_replace(coalesce(value,''),'[^0-9]','','g') end $$;

create or replace function public.track_public_case(p_lookup text)
returns table(reference_number text, category text, status text, date_submitted timestamptz, ready_at timestamptz)
language sql stable security definer set search_path=pg_catalog,public
as $$ select c.tracking_code,c.category,c.status,c.created_at,c.ready_at
  from public.cases c
  where (upper(btrim(coalesce(p_lookup,'')))=upper(c.tracking_code)
    or (public.afyalink_normalize_phone(p_lookup)<>'' and public.afyalink_normalize_phone(c.phone)=public.afyalink_normalize_phone(p_lookup)))
  order by c.created_at desc $$;
revoke all on function public.track_public_case(text) from public, authenticated;
grant execute on function public.track_public_case(text) to anon;
revoke all on function public.afyalink_normalize_phone(text) from public, anon, authenticated;

-- Append-only case notes, private to approved staff.
create policy case_notes_staff_read on public.case_notes for select to authenticated using (public.afyalink_is_approved_staff());
create policy case_notes_staff_insert on public.case_notes for insert to authenticated
 with check (public.afyalink_is_approved_staff() and officer_email=(auth.jwt()->>'email'));

-- Help and appointment intake: exact live column names; no anonymous reads.
create policy help_public_insert on public.help_requests for insert to anon
 with check (nullif(btrim(full_name),'') is not null and nullif(btrim(service),'') is not null and status='New');
create policy help_staff_read on public.help_requests for select to authenticated using (public.afyalink_is_approved_staff());
create policy help_staff_update on public.help_requests for update to authenticated
 using (public.afyalink_is_approved_staff()) with check (public.afyalink_is_approved_staff());
create policy help_admin_delete on public.help_requests for delete to authenticated using (public.afyalink_is_admin());
create policy appointments_public_insert on public.appointments for insert to anon
 with check (nullif(btrim(citizen_name),'') is not null and nullif(btrim(service),'') is not null and status='Pending');
create policy appointments_staff_read on public.appointments for select to authenticated using (public.afyalink_is_approved_staff());
create policy appointments_staff_update on public.appointments for update to authenticated
 using (public.afyalink_is_approved_staff()) with check (public.afyalink_is_approved_staff());
create policy appointments_admin_delete on public.appointments for delete to authenticated using (public.afyalink_is_admin());

-- Recruitment data is private. Anonymous users can submit, but cannot select or
-- read document URLs. The anonymous insert grant intentionally omits id_number
-- and id_copy_url because the frontend no longer collects either field.
create policy applications_public_insert on public.job_applications for insert to anon
 with check (nullif(btrim(full_name),'') is not null and nullif(btrim(phone),'') is not null
   and nullif(btrim(job_position),'') is not null and status='Applied');
create policy applications_admin_read on public.job_applications for select to authenticated using (public.afyalink_is_admin());
create policy applications_admin_update on public.job_applications for update to authenticated
 using (public.afyalink_is_admin()) with check (public.afyalink_is_admin());
create policy applications_admin_delete on public.job_applications for delete to authenticated using (public.afyalink_is_admin());
create or replace function public.application_already_exists(p_phone text,p_job_position text)
returns boolean language sql stable security definer set search_path=pg_catalog,public
as $$ select exists(select 1 from public.job_applications a
  where public.afyalink_normalize_phone(a.phone)=public.afyalink_normalize_phone(p_phone)
    and lower(a.job_position)=lower(p_job_position)) $$;
revoke all on function public.application_already_exists(text,text) from public,authenticated;
grant execute on function public.application_already_exists(text,text) to anon;

-- Operational logs are private; approved officers may append their own events.
create policy activity_staff_insert on public.activity_logs for insert to authenticated
 with check (public.afyalink_is_approved_staff() and user_id=auth.uid());
create policy activity_admin_read on public.activity_logs for select to authenticated using (public.afyalink_is_admin());

-- Notifications are public read-only; only admins manage them.
create policy notifications_staff_insert on public.notifications for insert to authenticated with check (public.afyalink_is_approved_staff());
create policy notifications_admin_update on public.notifications for update to authenticated
 using (public.afyalink_is_admin()) with check (public.afyalink_is_admin());
create policy notifications_admin_delete on public.notifications for delete to authenticated using (public.afyalink_is_admin());
create policy desk_status_staff_read on public.desk_status for select to authenticated using (public.afyalink_is_approved_staff());
create policy desk_status_admin_update on public.desk_status for update to authenticated
 using (public.afyalink_is_admin()) with check (public.afyalink_is_admin());
create policy about_admin_update on public.about_content for update to authenticated
 using (public.afyalink_is_admin()) with check (public.afyalink_is_admin());
create policy announcements_admin_insert on public.announcements for insert to authenticated with check (public.afyalink_is_admin());
create policy announcements_admin_update on public.announcements for update to authenticated
 using (public.afyalink_is_admin()) with check (public.afyalink_is_admin());
create policy announcements_admin_delete on public.announcements for delete to authenticated using (public.afyalink_is_admin());
create policy conference_staff_read on public.conference_room for select to authenticated using (public.afyalink_is_approved_staff());
create policy conference_admin_update on public.conference_room for update to authenticated
 using (public.afyalink_is_admin()) with check (public.afyalink_is_admin());

-- Admin-only guarded export RPCs. The UI's export buttons use these functions.
create or replace function public.admin_export_cases()
returns setof public.cases language plpgsql stable security definer set search_path=pg_catalog,public
as $$ begin
  if not public.afyalink_is_admin() then raise exception 'Admin access required'; end if;
  return query select c.* from public.cases c order by c.created_at desc;
end $$;
create or replace function public.admin_export_officer_profiles()
returns setof public.officer_profiles language plpgsql stable security definer set search_path=pg_catalog,public
as $$ begin
  if not public.afyalink_is_admin() then raise exception 'Admin access required'; end if;
  return query select p.* from public.officer_profiles p order by p.full_name;
end $$;
revoke all on function public.admin_export_cases() from public,anon;
revoke all on function public.admin_export_officer_profiles() from public,anon;
grant execute on function public.admin_export_cases() to authenticated;
grant execute on function public.admin_export_officer_profiles() to authenticated;

-- Payment records never have anonymous access. Backup table is fully locked to
-- app roles; live payment rows are visible read-only to approved staff.
create policy payments_staff_read on public.payments for select to authenticated using (public.afyalink_is_approved_staff());
create policy payments_admin_update on public.payments for update to authenticated
 using (public.afyalink_is_admin()) with check (public.afyalink_is_admin());
revoke all on public.payments_test_backup from public,anon,authenticated;

-- Device details (including ip_address) remain officer/admin only.
create policy device_self_read on public.officer_devices for select to authenticated
 using (public.afyalink_is_approved_staff() and user_id=auth.uid());
create policy device_self_insert on public.officer_devices for insert to authenticated
 with check (public.afyalink_is_approved_staff() and user_id=auth.uid());
create policy device_self_update on public.officer_devices for update to authenticated
 using (public.afyalink_is_approved_staff() and user_id=auth.uid())
 with check (public.afyalink_is_approved_staff() and user_id=auth.uid());
create policy device_admin_read on public.officer_devices for select to authenticated using (public.afyalink_is_admin());
create policy device_admin_delete on public.officer_devices for delete to authenticated using (public.afyalink_is_admin());

-- Team chat: no anonymous access. Group/broadcast access requires approved
-- staff; direct messages are limited to their two participants and super admins.
create policy chat_staff_read on public.chat_messages for select to authenticated using (
 public.afyalink_is_approved_staff() and (
   channel_type in ('group','broadcast') or sender_id=auth.uid() or recipient_id=auth.uid()
   or public.afyalink_is_super_admin()
 ));
create policy chat_staff_insert on public.chat_messages for insert to authenticated with check (
 public.afyalink_is_approved_staff() and sender_id=auth.uid() and (
   (channel_type in ('group','broadcast') and (channel_type<>'broadcast' or public.afyalink_is_admin()))
   or (channel_type='direct' and recipient_id is not null and public.afyalink_is_approved_staff(recipient_id))
 ));
create policy chat_admin_delete on public.chat_messages for delete to authenticated using (public.afyalink_is_admin());
create policy broadcast_reads_self_read on public.broadcast_reads for select to authenticated
 using (public.afyalink_is_approved_staff() and (officer_id=auth.uid() or public.afyalink_is_admin()));
create policy broadcast_reads_self_insert on public.broadcast_reads for insert to authenticated
 with check (public.afyalink_is_approved_staff() and officer_id=auth.uid());

-- Internal media records are officer-only. Owners may create/update their own;
-- destructive actions are admin-only. Public videos are a separate public table.
create policy media_posts_staff_read on public.media_posts for select to authenticated using (public.afyalink_is_approved_staff());
create policy media_posts_staff_insert on public.media_posts for insert to authenticated with check (public.afyalink_is_approved_staff() and created_by=auth.uid());
create policy media_posts_owner_update on public.media_posts for update to authenticated using (public.afyalink_is_approved_staff() and created_by=auth.uid()) with check (public.afyalink_is_approved_staff() and created_by=auth.uid());
create policy media_posts_admin_delete on public.media_posts for delete to authenticated using (public.afyalink_is_admin());
create policy media_comments_staff_read on public.media_comments for select to authenticated using (public.afyalink_is_approved_staff());
create policy media_comments_staff_insert on public.media_comments for insert to authenticated with check (public.afyalink_is_approved_staff() and author_id=auth.uid());
create policy media_comments_admin_delete on public.media_comments for delete to authenticated using (public.afyalink_is_admin());
create policy live_sessions_staff_read on public.officer_live_sessions for select to authenticated using (public.afyalink_is_approved_staff());
create policy live_sessions_host_insert on public.officer_live_sessions for insert to authenticated with check (public.afyalink_is_approved_staff() and host_id=auth.uid());
create policy live_sessions_host_update on public.officer_live_sessions for update to authenticated using (public.afyalink_is_approved_staff() and host_id=auth.uid()) with check (public.afyalink_is_approved_staff() and host_id=auth.uid());
create policy live_sessions_admin_delete on public.officer_live_sessions for delete to authenticated using (public.afyalink_is_admin());
create policy officer_posts_staff_read on public.officer_posts for select to authenticated using (public.afyalink_is_approved_staff());
create policy officer_posts_staff_insert on public.officer_posts for insert to authenticated with check (public.afyalink_is_approved_staff() and officer_id=auth.uid());
create policy officer_posts_owner_update on public.officer_posts for update to authenticated using (public.afyalink_is_approved_staff() and officer_id=auth.uid()) with check (public.afyalink_is_approved_staff() and officer_id=auth.uid());
create policy officer_posts_admin_delete on public.officer_posts for delete to authenticated using (public.afyalink_is_admin());
create policy officer_post_comments_staff_read on public.officer_post_comments for select to authenticated using (public.afyalink_is_approved_staff());
create policy officer_post_comments_staff_insert on public.officer_post_comments for insert to authenticated with check (public.afyalink_is_approved_staff() and officer_id=auth.uid());
create policy officer_post_comments_admin_delete on public.officer_post_comments for delete to authenticated using (public.afyalink_is_admin());

-- Public content is public-read and approved-staff managed; deletions are admin-only.
create policy gallery_staff_insert on public.gallery_photos for insert to authenticated with check (public.afyalink_is_approved_staff());
create policy gallery_admin_delete on public.gallery_photos for delete to authenticated using (public.afyalink_is_admin());
create policy testimonials_staff_insert on public.testimonials for insert to authenticated with check (public.afyalink_is_approved_staff());
create policy testimonials_admin_delete on public.testimonials for delete to authenticated using (public.afyalink_is_admin());
create policy public_videos_staff_insert on public.public_videos for insert to authenticated with check (public.afyalink_is_approved_staff());
create policy public_videos_admin_delete on public.public_videos for delete to authenticated using (public.afyalink_is_admin());

-- Storage: case evidence and application documents are private. Public buckets
-- are limited to awareness videos and officer/profile/gallery imagery.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('case-videos', 'case-videos', false, 104857600, array['video/mp4','video/quicktime','video/webm']),
 ('case-videos-private','case-videos-private',false,104857600,array['video/mp4','video/quicktime','video/webm']),
 ('application-docs','application-docs',false,5242880,array['application/pdf','image/jpeg','image/png','image/webp']),
 ('public-videos','public-videos',true,104857600,array['video/mp4','video/quicktime','video/webm']),
 ('officer-photos','officer-photos',true,10485760,array['image/jpeg','image/png','image/webp']),
 ('officer-avatars','officer-avatars',true,10485760,array['image/jpeg','image/png','image/webp']),
 ('officer-media','officer-media',false,104857600,array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime','video/webm'])
on conflict (id) do update set name=excluded.name,public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

do $$ declare p record;
begin
  for p in select policyname from pg_policies where schemaname='storage' and tablename='objects' loop
    execute format('drop policy if exists %I on storage.objects',p.policyname);
  end loop;
end $$;
alter table storage.objects enable row level security;
create policy public_awareness_video_read on storage.objects for select to anon,authenticated using (bucket_id='public-videos');
create policy public_awareness_video_insert on storage.objects for insert to authenticated with check (bucket_id='public-videos' and public.afyalink_is_approved_staff());
create policy public_awareness_video_delete on storage.objects for delete to authenticated using (bucket_id='public-videos' and public.afyalink_is_admin());
create policy officer_photos_read on storage.objects for select to anon,authenticated using (bucket_id in ('officer-photos','officer-avatars'));
create policy officer_photos_insert on storage.objects for insert to authenticated with check (bucket_id in ('officer-photos','officer-avatars') and public.afyalink_is_approved_staff());
create policy officer_photos_update on storage.objects for update to authenticated using (bucket_id in ('officer-photos','officer-avatars') and public.afyalink_is_approved_staff()) with check (bucket_id in ('officer-photos','officer-avatars') and public.afyalink_is_approved_staff());
create policy officer_photos_delete on storage.objects for delete to authenticated using (bucket_id in ('officer-photos','officer-avatars') and public.afyalink_is_admin());
create policy application_docs_anon_insert on storage.objects for insert to anon with check (bucket_id='application-docs');
create policy application_docs_admin_read on storage.objects for select to authenticated using (bucket_id='application-docs' and public.afyalink_is_admin());
create policy application_docs_admin_delete on storage.objects for delete to authenticated using (bucket_id='application-docs' and public.afyalink_is_admin());
create policy case_videos_staff_read on storage.objects for select to authenticated using (bucket_id in ('case-videos','case-videos-private') and public.afyalink_is_approved_staff());
create policy case_videos_anon_insert on storage.objects for insert to anon with check (bucket_id in ('case-videos','case-videos-private'));
create policy case_videos_staff_insert on storage.objects for insert to authenticated with check (bucket_id in ('case-videos','case-videos-private') and public.afyalink_is_approved_staff());
create policy case_videos_admin_delete on storage.objects for delete to authenticated using (bucket_id in ('case-videos','case-videos-private') and public.afyalink_is_admin());
create policy internal_media_staff_read on storage.objects for select to authenticated using (bucket_id='officer-media' and public.afyalink_is_approved_staff());
create policy internal_media_staff_insert on storage.objects for insert to authenticated with check (bucket_id='officer-media' and public.afyalink_is_approved_staff());
create policy internal_media_admin_delete on storage.objects for delete to authenticated using (bucket_id='officer-media' and public.afyalink_is_admin());

commit;
