# Officer Media setup

Run `supabase/migrations/20261230000100_create_officer_posts_media.sql` in Supabase Dashboard > SQL Editor. It creates:

- `public.officer_posts` for captions, image paths, video paths, and case references.
- `public.officer_post_comments` for officer comments.
- `public.officer_live_sessions` for LiveKit session state.
- The private `officer-media` bucket and storage policies.

RLS and Storage policies grant access to authenticated officers only. The database checks `app_metadata.role` when present; accounts without a role continue to use the existing officer-login convention. The app has no anonymous Media routes or public bucket URLs.

Use a Render **Web Service** from this repository. The included `render.yaml` sets its plan and commands. Configure these values in Render Web Service > Environment, and in local `.env` for development:

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=server-only-api-key
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-key
LIVEKIT_URL=wss://your-livekit-project.livekit.cloud
LIVEKIT_API_KEY=your-livekit-api-key
LIVEKIT_API_SECRET=your-livekit-api-secret
```

Set the Supabase server values in Render Web Service > Environment. `SUPABASE_SERVICE_ROLE_KEY` may contain a modern `sb_secret_` key or a legacy `service_role` JWT; the server passes it as the Supabase API key while the officer's access token remains the `Authorization` bearer, so the session query continues to use officer RLS. `SUPABASE_SECRET_KEY` is also accepted as an alternate variable name. These keys must stay server-side.

Get the LiveKit values from LiveKit Cloud > Project Settings > Keys. Keep `LIVEKIT_API_SECRET` server-side. Do not prefix it with `VITE_` or commit its value. The API validates the officer session and session row before issuing a short-lived room token.

For local development, start `pnpm run dev:api` in one terminal and `pnpm run dev` in another, then open the Vite URL. Vite proxies `/api` to the Node service. Deployed camera and microphone access requires HTTPS; browsers allow it on localhost.

To test, sign in with one officer account, open Media, create a caption/image/video post, and add a comment. Use a second officer account in another browser or private window to confirm the feed and comment visibility. Start a titled live session from the first account and join it from the second. End the live from the host account and confirm the feed marks it ended.
