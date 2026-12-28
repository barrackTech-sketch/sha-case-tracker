# SHA Citizen Support System

A Vite-powered, mobile-friendly SHA citizen support demo. The public interface lets citizens submit cases and look them up by tracking code. It uses Supabase for case storage; no localStorage or mock cases are used.

## Citizen submission

Choose **Submit a case**, complete the form, and submit. The app generates a reference such as `SHA-2026-ABC123`, inserts the case into `public.cases` with status `Received`, and displays the reference after Supabase confirms the insert. Citizen login is not required.

## Citizen tracking

Choose **Track a case** and enter the tracking code. The app queries `public.cases` by `tracking_code` and displays the status, category, county, and `created_at`. Citizen login is not required.

## Officer login

The officer workspace uses Supabase Auth. Officers can sign in, view/search/filter cases, and update status. No officer password is embedded in the site.

## Supabase configuration

The app uses `@supabase/supabase-js` and Vite environment variables. Copy `.env.example` to `.env` for local development and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. `.env` is ignored by Git. The browser bundle contains the public publishable key, so never put a `service_role` or other secret key there.

The `public.cases` table needs `tracking_code`, `full_name`, `phone`, `county`, `category`, `description`, and `status`; tracking also reads `created_at`. Configure RLS so anonymous users can insert and perform the tracking lookup you intend, and so only authenticated officers can list and update cases. The database status constraint must allow `Received` for citizen submissions.

## Local development

Install dependencies, then run:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. To create a production build:

```sh
npm run build
```

The static output is written to `dist/`.

## Render deployment

The app now needs a Node **Web Service** so `/api/livekit/token` can mint short-lived LiveKit room tokens without exposing the LiveKit secret in the browser. Use the included `render.yaml` blueprint, or configure `pnpm install --frozen-lockfile && pnpm run build` as the build command and `pnpm start` as the start command. Set the environment variables listed in the Media section below. Keep the LiveKit secret server-side; do not name it with a `VITE_` prefix.

## Demo notice

Demo system - official approval is done by authorized SHA/government officers. This app does not connect to official government systems.



## Case notes and status history

Apply supabase/migrations/20261227000100_create_case_notes.sql to the Supabase project (for example, in the SQL Editor) before using officer notes. It creates the append-only public.case_notes table linked to public.cases.id, enables authenticated read/insert access, and records status changes with a database trigger. No update or delete policy is provided.

Apply supabase/migrations/20261228000100_create_case_videos_bucket.sql in the Supabase SQL Editor to enable case videos. It creates the private case-videos Storage bucket with a 100 MB limit for MP4, MOV, and WebM. Anonymous users can upload only; authenticated officers can read, add, replace, and remove case videos. Videos are not shown on public tracking pages.

For the officer Media page, run `supabase/migrations/20261230000100_create_officer_posts_media.sql`. It creates `officer_posts`, `officer_post_comments`, `officer_live_sessions`, and the private `officer-media` bucket. See [MEDIA_SETUP.md](MEDIA_SETUP.md) for LiveKit environment variables and a two-officer test flow.

The app uses the exact bucket ID `case-videos`. Run the migration above once in Supabase Dashboard → SQL Editor; it creates the bucket and required Storage policies, so no separate bucket creation is needed. If creating the bucket manually instead, set its ID to `case-videos`, visibility to Private, maximum file size to 100 MB, and allowed MIME types to `video/mp4`, `video/quicktime`, and `video/webm`; still run the migration's policy statements so citizen uploads and officer operations work.
