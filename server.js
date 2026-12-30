import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const here = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 3000);
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => res.json({ ok: true }));

app.use(express.static(path.join(here, 'dist'), { maxAge: '1h', etag: true }));
app.get(/.*/, (_req, res) => res.sendFile(path.join(here, 'dist', 'index.html')));
app.listen(port, () => console.log('SHA Citizen Support System listening on port ' + port));
