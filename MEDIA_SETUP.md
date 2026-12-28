# Officer Media setup

Apply `supabase/migrations/20261229000100_create_officer_media.sql` once in Supabase Dashboard > SQL Editor. It creates `public.media_posts`, `public.media_comments`, and the private `officer-media` bucket with authenticated officer policies. Admin delete access uses the trusted Supabase JWT `app_metadata.role = 'admin'` claim.

Create or use a Render **Web Service** from this repository. The static site alone cannot mint safe LiveKit participant tokens. The included `render.yaml` has the build and start commands.

Set these variables in Render Web Service > Environment. Add them to local `.env` when running locally:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-key
LIVEKIT_URL=wss://your-livekit-project.livekit.cloud
LIVEKIT_API_KEY=your-livekit-api-key
LIVEKIT_API_SECRET=your-livekit-api-secret
```

Get the LiveKit values from LiveKit Cloud > Project Settings > Keys. `LIVEKIT_API_SECRET` is server-only. Do not put it in a variable starting with `VITE_`, and do not commit the real value. The browser receives a short-lived token from the authenticated Node API.

For local development, run `pnpm run dev:api` in one terminal and `pnpm run dev` in another, then open the Vite URL. The Vite proxy forwards `/api` requests to the local API. Camera and microphone access require HTTPS when deployed; localhost is allowed by browsers.

Live recordings are captured from the host's local camera and microphone tracks while the LiveKit room is active. When the host ends the stream, the recording uploads to private Supabase Storage and the live post becomes a video post. If recording/upload fails, the live post remains in the feed, the UI shows an error, and the recording can be retried while it remains in the host's page session.
