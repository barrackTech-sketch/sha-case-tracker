-- Run in Supabase SQL Editor to verify the live project after applying
-- security_hardening.sql. This reports policy metadata only, not row values.
select n.nspname as schema_name,c.relname as table_name,c.relrowsecurity as rls_enabled,c.relforcerowsecurity as force_rls
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind in ('r','p') and c.relname in (
  'cases','case_notes','officer_profiles','payments','help_requests','appointments','job_applications','activity_logs',
  'notifications','about_content','desk_status','conference_room','gallery_photos','testimonials','public_videos',
  'chat_messages','broadcast_reads','announcements','media_posts','media_comments','officer_posts','officer_post_comments','officer_live_sessions','whatsapp_leads'
) order by c.relname;

select schemaname,tablename,policyname,roles,cmd,qual,with_check
from pg_policies where schemaname in ('public','storage')
and (tablename in ('cases','case_notes','officer_profiles','payments','help_requests','appointments','job_applications',
  'activity_logs','notifications','about_content','desk_status','conference_room','gallery_photos','testimonials',
  'public_videos','chat_messages','broadcast_reads','announcements','media_posts','media_comments','officer_posts','officer_post_comments','officer_live_sessions','whatsapp_leads')
  or (schemaname='storage' and tablename='objects'))
order by schemaname,tablename,policyname;

select id,name,public,file_size_limit,allowed_mime_types from storage.buckets order by id;
