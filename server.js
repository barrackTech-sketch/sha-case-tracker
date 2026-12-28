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

const vercelOrigin = 'https://sha-case-tracker.vercel.app';
function tokenCors(req, res, next) {
  const origin = req.get('origin');
  if (origin === vercelOrigin) {
    res.set('Access-Control-Allow-Origin', vercelOrigin);
    res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.vary('Origin');
  }
  next();
}

app.options('/api/livekit/token', tokenCors, (_req, res) => res.sendStatus(204));

function tokenError(res, status, reason, message) {
  console.error('[livekit.token] ' + reason);
  return res.status(status).json({ error: message });
}

app.post('/api/livekit/token', tokenCors, async (req, res) => {
  const authorization = req.get('authorization') || '';
  const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  const { sessionId, mode } = req.body || {};
  if (!accessToken) return tokenError(res, 401, 'auth user missing: no officer access token was sent.', 'Sign in again to use Media.');
  if (!/^[0-9a-f-]{36}$/i.test(String(sessionId || '')) || !['host', 'viewer'].includes(mode)) {
    return tokenError(res, 400, 'invalid live session request: missing or malformed sessionId/mode.', 'The live session request is invalid.');
  }
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  const missingSupabase = [!supabaseUrl && 'SUPABASE_URL', !supabaseKey && 'SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY / VITE_SUPABASE_ANON_KEY)'].filter(Boolean);
  if (missingSupabase.length) {
    return tokenError(res, 503, 'Supabase server environment is missing: ' + missingSupabase.join(', ') + '.', 'Supabase server configuration is missing.');
  }
  const missingLiveKit = ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET'].filter(name => !process.env[name]);
  if (missingLiveKit.length) {
    return tokenError(res, 503, 'LiveKit environment is missing: ' + missingLiveKit.join(', ') + '.', 'LiveKit is not configured. Check the Render Web Service environment.');
  }
  try {
    const authClient = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: 'Bearer ' + accessToken } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await authClient.auth.getUser(accessToken);
    if (error || !data?.user) {
      return tokenError(res, 401, 'auth user missing or token rejected' + (error?.message ? ': ' + error.message : '.'), 'Your officer session has expired. Sign in again.');
    }
    const user = data.user;
    const role = user.app_metadata?.role || user.user_metadata?.role;
    if (role && !['officer', 'admin'].includes(role)) {
      return tokenError(res, 403, 'not officer: authenticated user role is not officer/admin.', 'Only SHA officers can join Media rooms.');
    }
    const { data: session, error: sessionError } = await authClient
      .from('officer_live_sessions')
      .select('id,room_name,host_id,status')
      .eq('id', sessionId)
      .maybeSingle();
    if (sessionError) {
      return tokenError(res, 403, 'session lookup failed for officer ' + user.id + ': ' + sessionError.message, 'Live session is unavailable to this officer.');
    }
    if (!session) return tokenError(res, 404, 'live session not found: ' + sessionId + '.', 'Live session was not found.');
    if (mode === 'host' && session.host_id !== user.id) {
      return tokenError(res, 403, 'not session host: officer ' + user.id + ' does not own session ' + sessionId + '.', 'Only the officer who started this live session can publish to it.');
    }
    if (mode === 'viewer' && session.status !== 'live') {
      return tokenError(res, 410, 'live session is already ended: ' + sessionId + '.', 'This live session has ended.');
    }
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
    console.error('[livekit.token] token creation failed: ' + (error?.message || String(error)));
    return res.status(500).json({ error: 'A LiveKit access token could not be created.' });
  }
});

app.use(express.static(path.join(here, 'dist'), { maxAge: '1h', etag: true }));
app.get(/.*/, (_req, res) => res.sendFile(path.join(here, 'dist', 'index.html')));
app.listen(port, () => console.log('SHA Citizen Support System listening on port ' + port));
