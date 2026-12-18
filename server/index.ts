import compression from 'compression';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import multer from 'multer';
import QRCode from 'qrcode';
import { GameEngine, createInitialState } from './engine.js';
import { loadState, saveStateSoon, saveStateNow } from './storage.js';
import type { AdminCommand, LifelineId, Role, ShowState } from '../shared/types.js';
import { HOST_COMMANDS } from '../shared/types.js';
import { SHOW_SHEET_TABS, normText, parseCsv, parseShowTab, rowToQuestion, sheetCsvUrl } from '../shared/sheet.js';
import type { Question } from '../shared/types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
const MEDIA_DIR = path.join(DATA_DIR, 'media');
fs.mkdirSync(MEDIA_DIR, { recursive: true });

const initial =
  loadState(DATA_DIR) ??
  createInitialState({
    ...(process.env.ADMIN_PASSWORD ? { adminPassword: process.env.ADMIN_PASSWORD } : {}),
    ...(process.env.HOST_PIN ? { hostPin: process.env.HOST_PIN } : {}),
  });

const app = express();
app.use(compression());
const server = http.createServer(app);
// compress socket messages (state is JSON) so phones on mobile data use as little as possible
const io = new Server(server, { cors: { origin: '*' }, perMessageDeflate: { threshold: 512 } });

const engine: GameEngine = new GameEngine(initial, {
  onChange: () => {
    broadcast();
    saveStateSoon(DATA_DIR, () => engine.state);
  },
  onSfx: (cue) => io.emit('sfx', cue),
  onKick: (deviceId) => {
    for (const [, sock] of io.sockets.sockets) {
      if (sock.data.deviceId === deviceId) {
        sock.emit('play:kicked');
        sock.data.deviceId = undefined;
      }
    }
  },
});

function broadcast() {
  io.to('public').emit('state:public', engine.publicState());
  io.to('staff').emit('state:full', engine.state);
}

// ------------------------------------------------------------------ sockets

io.on('connection', (socket) => {
  socket.join('public');
  socket.emit('state:public', engine.publicState());

  socket.on('auth', (d: { role: Role; secret: string }, ack?: (r: { ok: boolean; error?: string }) => void) => {
    const s = engine.state.settings;
    const ok = (d?.role === 'admin' && d.secret === s.adminPassword) || (d?.role === 'host' && (d.secret === s.hostPin || d.secret === s.adminPassword));
    if (!ok) return ack?.({ ok: false, error: 'Wrong password' });
    socket.data.role = d.role;
    socket.join('staff');
    socket.emit('state:full', engine.state);
    ack?.({ ok: true });
  });

  socket.on('admin:cmd', (cmd: AdminCommand, ack?: (r: { ok: boolean; error?: string }) => void) => {
    const allowed = socket.data.role === 'admin' || (socket.data.role === 'host' && HOST_COMMANDS.includes(cmd?.type));
    if (!allowed) return ack?.({ ok: false, error: 'Not authorised' });
    // chat: the sender is whoever is logged in, never what the client claims
    if (cmd?.type === 'hostMessage') cmd = { ...cmd, from: socket.data.role === 'host' ? 'host' : 'admin' };
    try {
      const r = engine.command(cmd);
      ack?.(r);
    } catch (e) {
      console.error(e);
      ack?.({ ok: false, error: 'Server error' });
    }
  });

  socket.on('play:join', (d: { deviceId?: string; teamId: number; playerName: string; pin: string }, ack?: (r: object) => void) => {
    const deviceId = typeof d?.deviceId === 'string' && d.deviceId.length >= 8 ? d.deviceId : crypto.randomUUID();
    const r = engine.join(deviceId, Number(d?.teamId), String(d?.playerName ?? ''), String(d?.pin ?? ''));
    if (r.ok) socket.data.deviceId = deviceId;
    ack?.({ ...r, deviceId, teamId: Number(d?.teamId) });
  });

  // phone reconnecting after a drop: re-bind if the device is still registered
  socket.on('play:resume', (d: { deviceId: string }, ack?: (r: object) => void) => {
    const dev = engine.device(d?.deviceId);
    if (!dev) return ack?.({ ok: false });
    socket.data.deviceId = dev.deviceId;
    engine.setConnected(dev.deviceId, true);
    ack?.({ ok: true, teamId: dev.teamId, playerName: dev.playerName });
  });

  socket.on('play:buzz', (ack?: (r: object) => void) => {
    if (!socket.data.deviceId) return ack?.({ ok: false, error: 'Not joined' });
    // NB: compute first: `ack?.(fn())` would skip fn() entirely when the phone sends no ack
    const r = engine.buzz(socket.data.deviceId);
    ack?.(r);
  });

  socket.on('play:lifeline', (lifeline: LifelineId, ack?: (r: object) => void) => {
    if (!socket.data.deviceId) return ack?.({ ok: false, error: 'Not joined' });
    if (lifeline !== 'poll' && lifeline !== 'friend') return ack?.({ ok: false });
    const r = engine.requestLifeline(socket.data.deviceId, lifeline);
    ack?.(r);
  });

  // stage display tells us a clip finished so it can close itself
  socket.on('display:clipEnded', (nonce: number) => {
    if (engine.state.playingClip?.nonce === nonce) engine.command({ type: 'stopClip' });
  });

  socket.on('time:sync', (ack?: (t: number) => void) => ack?.(Date.now()));

  socket.on('disconnect', () => {
    if (socket.data.deviceId) engine.setConnected(socket.data.deviceId, false);
  });
});

// ------------------------------------------------------------------ http

app.use(express.json({ limit: '20mb' }));

function isAdmin(req: express.Request) {
  return req.header('x-admin-password') === engine.state.settings.adminPassword;
}

app.get('/api/health', (_req, res) => res.json({ ok: true }));

function lanAddress(): string | null {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) return a.address;
  }
  return null;
}

app.get('/api/join-info', async (req, res) => {
  let base = process.env.PUBLIC_URL?.replace(/\/$/, '');
  if (!base) {
    const fwdHost = req.header('x-forwarded-host');
    const proto = req.header('x-forwarded-proto') || req.protocol;
    const host = fwdHost || req.header('host') || '';
    const isLocal = /^(localhost|127\.|\[::1\])/.test(host);
    const lan = lanAddress();
    base = isLocal && lan ? `http://${lan}:${PORT}` : `${proto}://${host}`;
  }
  const url = `${base}/play`;
  res.json({ url, qr: await QRCode.toDataURL(url, { margin: 1, width: 480 }) });
});

app.get('/api/state/export', (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'unauthorised' });
  res.setHeader('Content-Disposition', `attachment; filename="show-backup-${Date.now()}.json"`);
  res.json(engine.state);
});

app.post('/api/state/import', (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'unauthorised' });
  const body = req.body as ShowState;
  if (!body || !Array.isArray(body.questions) || !Array.isArray(body.teams) || !body.settings) {
    return res.status(400).json({ error: 'Not a show backup file' });
  }
  engine.state = { ...createInitialState(), ...body, devices: engine.state.devices };
  saveStateNow(DATA_DIR, engine.state);
  broadcast();
  res.json({ ok: true });
});

/**
 * Sync from the organisers' own show sheet (tabs Round 1, Tiebraker1/2, Round 2, Buzzer, Questions).
 * Banks found in the sheet are replaced; answers, media and notes already in the app are kept
 * for any question whose text matches, because the sheet itself does not mark answers.
 */
app.post('/api/sheet-sync-show', async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'unauthorised' });
  const url = String((req.body as { url?: string })?.url ?? '');
  if (!sheetCsvUrl(url, 'x')) return res.status(400).json({ error: 'That is not a Google Sheets link' });
  const found: Question[] = [];
  const report: Record<string, number> = {};
  const failed: string[] = [];
  try {
    for (const { tab, bank, openEnded } of SHOW_SHEET_TABS) {
      const r = await fetch(sheetCsvUrl(url, tab)!);
      const text = await r.text();
      if (!r.ok || text.trimStart().startsWith('<')) {
        failed.push(tab);
        continue;
      }
      const qs = parseShowTab(text, bank, openEnded);
      report[tab] = qs.length;
      // continue numbering when two tabs feed the same bank (Tiebraker1 + Tiebraker2)
      const offset = found.filter((q) => q.bank === bank).length;
      qs.forEach((q, i) => found.push({ ...(q as Question), id: `sheet-${bank}-${offset + i + 1}`, order: offset + i + 1, label: bank === 'tiebreak' ? `TB${offset + i + 1}` : q.label! }));
    }
  } catch (e) {
    return res.status(502).json({ error: 'No internet connection to Google from the server: ' + (e as Error).message });
  }
  if (!found.length) return res.status(400).json({ error: 'No questions found. Is the sheet shared as "Anyone with the link can view"?' });

  const old = new Map(engine.state.questions.map((q) => [normText(q.text), q]));
  let noAnswer = 0;
  for (const q of found) {
    const prev = old.get(normText(q.text));
    if (prev) {
      if (!q.answer && prev.answer && prev.options && q.options && normText(prev.options[prev.answer]) === normText(q.options[prev.answer])) q.answer = prev.answer;
      if (!q.answerText && prev.answerText) q.answerText = prev.answerText;
      q.media ??= prev.media;
      q.hostNotes ??= prev.hostNotes;
      q.cueNotes ??= prev.cueNotes;
      q.afterClip ??= prev.afterClip;
      q.textMl ??= prev.textMl;
      q.optionsMl ??= prev.optionsMl;
      if (!q.timerSec) q.timerSec = prev.timerSec;
    }
    if (q.options ? !q.answer : !q.answerText) noAnswer++;
  }
  const syncedBanks = new Set(found.map((q) => q.bank));
  const kept = engine.state.questions.filter((q) => !syncedBanks.has(q.bank));
  const result = engine.command({ type: 'replaceQuestions', questions: [...kept, ...found], mode: 'replace' });
  if (!result.ok) return res.status(400).json({ error: result.error });
  engine.command({ type: 'updateSettings', settings: { sheetUrl: url } });
  res.json({ ok: true, count: found.length, tabs: report, failed, noAnswer });
});

app.post('/api/sheet-sync', async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'unauthorised' });
  const { url, tab, mode } = req.body as { url: string; tab: string; mode?: 'replace' | 'append' };
  const csvUrl = sheetCsvUrl(String(url ?? ''), String(tab || 'App'));
  if (!csvUrl) return res.status(400).json({ error: 'That is not a Google Sheets link' });
  try {
    const r = await fetch(csvUrl);
    const text = await r.text();
    if (!r.ok || text.trimStart().startsWith('<')) {
      return res.status(400).json({ error: 'Could not read the sheet. Set sharing to "Anyone with the link can view" and check the tab name.' });
    }
    const qs = parseCsv(text).map(rowToQuestion).filter((q) => q !== null);
    if (!qs.length) return res.status(400).json({ error: `No questions found in tab "${tab}". Row 1 must have the column names (bank, question, A, B, C, D, answer, …).` });
    const result = engine.command({ type: 'replaceQuestions', questions: qs as never, mode: mode === 'append' ? 'append' : 'replace' });
    if (!result.ok) return res.status(400).json({ error: result.error });
    engine.command({ type: 'updateSettings', settings: { sheetUrl: url, sheetTab: tab } });
    const counts: Record<string, number> = {};
    qs.forEach((q) => (counts[q!.bank!] = (counts[q!.bank!] ?? 0) + 1));
    res.json({ ok: true, count: qs.length, counts });
  } catch (e) {
    res.status(502).json({ error: 'No internet connection to Google from the server: ' + (e as Error).message });
  }
});

const upload = multer({
  storage: multer.diskStorage({
    destination: MEDIA_DIR,
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/[^\w.-]+/g, '_')}`),
  }),
  limits: { fileSize: 1024 * 1024 * 1024 },
});

app.post('/api/media', (req, res, next) => (isAdmin(req) ? next() : res.status(401).json({ error: 'unauthorised' })), upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no file' });
  // browsers (esp. on Windows) often send mp3/mp4/mov as application/octet-stream, so trust the extension too
  const mime = req.file.mimetype;
  const ext = path.extname(req.file.originalname).toLowerCase();
  const byExt: Record<string, 'image' | 'audio' | 'video'> = {
    '.png': 'image', '.jpg': 'image', '.jpeg': 'image', '.gif': 'image', '.webp': 'image', '.svg': 'image',
    '.mp3': 'audio', '.wav': 'audio', '.m4a': 'audio', '.aac': 'audio', '.ogg': 'audio', '.oga': 'audio', '.flac': 'audio',
    '.mp4': 'video', '.m4v': 'video', '.mov': 'video', '.webm': 'video', '.mkv': 'video', '.avi': 'video',
  };
  const type = mime.startsWith('image/') ? 'image' : mime.startsWith('audio/') ? 'audio' : mime.startsWith('video/') ? 'video' : (byExt[ext] ?? null);
  if (!type) {
    fs.rmSync(req.file.path, { force: true });
    return res.status(400).json({ error: `Unsupported file type (${ext || mime}). Use an image, mp3/wav/m4a audio or mp4/webm/mov video.` });
  }
  res.json({ url: `/media/${req.file.filename}`, type });
});

app.use('/media', express.static(MEDIA_DIR, { maxAge: '7d' }));

const DIST = path.join(ROOT, 'client', 'dist');
if (fs.existsSync(DIST)) {
  // hashed build files never change: phones cache them for a year and reload nothing on refresh
  app.use('/assets', express.static(path.join(DIST, 'assets'), { immutable: true, maxAge: '365d' }));
  app.use(express.static(DIST, { maxAge: '1d', setHeaders: (res, f) => f.endsWith('.html') && res.setHeader('Cache-Control', 'no-cache') }));
  app.get('*', (_req, res) => res.setHeader('Cache-Control', 'no-cache').sendFile(path.join(DIST, 'index.html')));
}

server.listen(PORT, () => {
  const lan = lanAddress();
  console.log(`\n  ONE | Aayirathil Oruvan running`);
  console.log(`  Local:   http://localhost:${PORT}`);
  if (lan) console.log(`  Network: http://${lan}:${PORT}`);
  console.log(`  Data:    ${DATA_DIR}\n`);
});

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, () => {
    saveStateNow(DATA_DIR, engine.state);
    process.exit(0);
  });
}
