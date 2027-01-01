import 'dotenv/config';
import express from 'express';
import { createClient } from '@supabase/supabase-js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const here = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 3000);
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => res.json({ ok: true }));

async function readAllRows(client, table, optional = false) {
  const rows = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client.from(table).select('*').range(offset, offset + 999);
    if (error) {
      if (optional && (error.code === 'PGRST205' || error.code === '42P01')) return [];
      throw new Error(table + ': ' + error.message);
    }
    const page = data || []; rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

app.post('/api/admin/backup', async (req, res) => {
  const token = String(req.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return res.status(401).json({ error: 'Officer session is required.' });
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error('Backup endpoint unavailable: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing.');
    return res.status(503).json({ error: 'Secure backup service is not configured on the server.' });
  }
  try {
    const adminClient = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: auth, error: authError } = await adminClient.auth.getUser(token);
    if (authError || !auth?.user?.id) return res.status(401).json({ error: 'Officer session is invalid or expired.' });
    let profileResult = await adminClient.from('officer_profiles').select('role,approved').eq('user_id', auth.user.id).maybeSingle();
    if (profileResult.error) throw new Error('officer_profiles: ' + profileResult.error.message);
    if (!profileResult.data) profileResult = await adminClient.from('officer_profiles').select('role,approved').eq('id', auth.user.id).maybeSingle();
    if (profileResult.error) throw new Error('officer_profiles: ' + profileResult.error.message);
    if (profileResult.data?.role !== 'super_admin' || profileResult.data?.approved !== true) return res.status(403).json({ error: 'Backup exports are restricted to approved Super Admins.' });
    const [cases, officers, leads, notifications] = await Promise.all([
      readAllRows(adminClient, 'cases'), readAllRows(adminClient, 'officer_profiles'),
      readAllRows(adminClient, 'whatsapp_leads', true), readAllRows(adminClient, 'notifications')
    ]);
    const backup = { product: 'Afyalink', generated_at: new Date().toISOString(), timezone: 'Africa/Nairobi',
      tables: { cases, officer_profiles: officers, whatsapp_leads: leads, notifications },
      counts: { cases: cases.length, officer_profiles: officers.length, whatsapp_leads: leads.length, notifications: notifications.length },
      optional_table_note: leads.length ? null : 'whatsapp_leads is absent or empty; confirm its status in Supabase.' };
    const stamp = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    res.set('Content-Type', 'application/json; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="afyalink-backup-' + stamp + '.json"');
    res.set('Cache-Control', 'no-store, private');
    return res.status(200).send(JSON.stringify(backup, null, 2));
  } catch (error) {
    console.error('Secure backup failed:', error.message || 'unknown failure');
    return res.status(500).json({ error: 'Backup could not be prepared. Check server logs.' });
  }
});

app.use(express.static(path.join(here, 'dist'), { maxAge: '1h', etag: true }));
app.get(/.*/, (_req, res) => res.sendFile(path.join(here, 'dist', 'index.html')));
app.listen(port, () => console.log('SHA Citizen Support System listening on port ' + port));
