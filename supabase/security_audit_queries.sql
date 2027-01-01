-- Run in Supabase SQL Editor to verify the live project after applying
-- security_hardening.sql. This reports policy metadata only, not row values.
select n.nspname as schema_name,c.relname as table_name,c.relrowsecurity as rls_enabled,c.relforcerowsecurity as force_rls
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind in ('r','p') and c.relname in (
  'cases','case_notes','officer_profiles','payments','help_requests','appointments','job_applications','activity_logs',
  'notifications','about_content','desk_status','conference_room','gallery_photos','testimonials','public_videos',
  'chat_messages','broadcast_reads','announcements','media_posts','media_comments','officer_posts','officer_post_comments','officer_live_sessions'
) order by c.relname;

select schemaname,tablename,policyname,roles,cmd,qual,with_check
from pg_policies where schemaname in ('public','storage')
and (tablename in ('cases','case_notes','officer_profiles','payments','help_requests','appointments','job_applications',
  'activity_logs','notifications','about_content','desk_status','conference_room','gallery_photos','testimonials',
  'public_videos','chat_messages','broadcast_reads','announcements','media_posts','media_comments','officer_posts','officer_post_comments','officer_live_sessions')
  or (schemaname='storage' and tablename='objects'))
order by schemaname,tablename,policyname;

-- For these sensitive tables, anon must not have SELECT privilege. Cases still
-- permit INSERT; the tracking RPC returns limited case status fields separately.
select table_name,
       has_table_privilege('anon','public.'||table_name,'SELECT') as anon_can_select,
       has_table_privilege('anon','public.'||table_name,'INSERT') as anon_can_insert,
       has_table_privilege('authenticated','public.'||table_name,'SELECT') as authenticated_has_select_grant
from (values ('payments'),('payments_test_backup'),('job_applications'),('chat_messages'),('cases')) as sensitive(table_name)
order by table_name;

select id,name,public,file_size_limit,allowed_mime_types from storage.buckets order by id;
