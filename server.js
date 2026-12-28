import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { AccessToken } from 'livekit-server-sdk';

const app = express();
const here = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 3000);
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => res.json({ ok: true }));

app.post('/api/livekit/token', async (req, res) => {
  const authorization = req.get('authorization') || '';
  const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  const { sessionId, mode } = req.body || {};
  if (!accessToken) return res.status(401).json({ error: 'Sign in again to use Media.' });
  if (!/^[0-9a-f-]{36}$/i.test(String(sessionId || '')) || !['host', 'viewer'].includes(mode)) {
    return res.status(400).json({ error: 'The live session request is invalid.' });
  }
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return res.status(503).json({ error: 'Supabase server configuration is missing.' });
  if (!process.env.LIVEKIT_URL || !process.env.LIVEKIT_API_KEY || !process.env.LIVEKIT_API_SECRET) {
    return res.status(503).json({ error: 'LiveKit is not configured. Add LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET to the web service environment.' });
  }
  try {
    const authClient = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: 'Bearer ' + accessToken } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await authClient.auth.getUser(accessToken);
    if (error || !data?.user) return res.status(401).json({ error: 'Your officer session has expired. Sign in again.' });
    const user = data.user;
    const role = user.app_metadata?.role || user.user_metadata?.role;
    if (role && !['officer', 'admin'].includes(role)) return res.status(403).json({ error: 'Only SHA officers can join Media rooms.' });
    const { data: session, error: sessionError } = await authClient
      .from('officer_live_sessions')
      .select('id,room_name,host_id,status')
      .eq('id', sessionId)
      .maybeSingle();
    if (sessionError) return res.status(403).json({ error: 'Live session is unavailable to this officer.' });
    if (!session) return res.status(404).json({ error: 'Live session was not found.' });
    if (mode === 'host' && session.host_id !== user.id) return res.status(403).json({ error: 'Only the officer who started this live session can publish to it.' });
    if (mode === 'viewer' && session.status !== 'live') return res.status(410).json({ error: 'This live session has ended.' });
    const identity = user.id + '-' + randomUUID().slice(0, 8);
    const displayName = user.user_metadata?.full_name || user.user_metadata?.name || user.email || 'SHA Officer';
    const token = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET, {
      identity,
      name: displayName,
      ttl: '2h',
    });
    token.addGrant({
      roomJoin: true,
      room: session.room_name,
      canPublish: mode === 'host',
      canSubscribe: true,
      canPublishData: false,
    });
    return res.json({ token: await token.toJwt(), url: process.env.LIVEKIT_URL, identity, name: displayName });
  } catch (error) {
    console.error('LiveKit token creation failed:', error?.message || error);
    return res.status(500).json({ error: 'A LiveKit access token could not be created.' });
  }
});

app.use(express.static(path.join(here, 'dist'), { maxAge: '1h', etag: true }));
app.get(/.*/, (_req, res) => res.sendFile(path.join(here, 'dist', 'index.html')));
app.listen(port, () => console.log('SHA Citizen Support System listening on port ' + port));
