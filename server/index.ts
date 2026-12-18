import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { Server as SocketIOServer, Socket } from 'socket.io';
import {
  ClientToServerEvents,
  QuestionMedia,
  ServerToClientEvents,
} from '../shared/types';
import { GameEngine } from './gameEngine';
import { getNetworkInfo } from './network';
import { ShowStorage } from './storage';

const PORT = Number(process.env.PORT || 3000);
const CLIENT_DIST_DIR = path.resolve(process.cwd(), 'client', 'dist');

interface SocketData {
  isAdmin?: boolean;
  role?: 'display' | 'play' | 'admin';
  deviceId?: string;
  teamId?: number;
}

type TypedSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;

const storage = new ShowStorage();
const initialState = storage.load();
const adminTokens = new Set<string>();

const app = express();
app.set('trust proxy', true);
app.use(cors());
app.use(express.json({ limit: '15mb' }));

// Serve uploaded media files
app.use('/media', express.static(storage.getMediaDir()));

const httpServer = http.createServer(app);
const io = new SocketIOServer<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  pingInterval: 10000,
  pingTimeout: 20000,
});

const engine = new GameEngine({
  initialState,
  callbacks: {
    onStateChange: () => {
      io.to('public').emit('state:public', engine.getPublicState());
      io.to('admin').emit('state:admin', engine.getAdminState());
    },
    onPersist: (persisted) => {
      storage.scheduleSave(persisted, 250);
    },
    onSfx: (cue) => {
      const payload = { cue, timestamp: Date.now() };
      io.to('public').emit('sfx:play', payload);
      io.to('admin').emit('sfx:play', payload);
    },
    onFalseStart: (socketId, payload, alert) => {
      if (socketId) {
        io.to(socketId).emit('play:false_start', payload);
      }
      io.to('admin').emit('admin:false_start_alert', alert);
    },
    onLifelineRequest: (request) => {
      io.to('admin').emit('admin:lifeline_request', request);
    },
    onDeviceKicked: (socketId, reason) => {
      io.to(socketId).emit('play:kicked', { reason });
    },
  },
});

// =============================================================================
// Auth Helpers & Multer Config
// =============================================================================

function extractAdminToken(req: Request): string {
  const headerToken = req.header('x-admin-token');
  if (headerToken) return headerToken.trim();
  const auth = req.header('authorization');
  if (auth && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

function isValidAdminToken(token: string | undefined): boolean {
  return Boolean(token && adminTokens.has(token));
}

function requireAdminHttp(req: Request, res: Response, next: NextFunction): void {
  const token = extractAdminToken(req);
  if (!isValidAdminToken(token)) {
    res.status(401).json({ ok: false, error: 'Unauthorized: valid admin token required' });
    return;
  }
  next();
}

const mediaStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, storage.getMediaDir());
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '';
    const safeBase = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 48);
    const unique = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    cb(null, `${safeBase || 'media'}-${unique}${ext}`);
  },
});

const upload = multer({
  storage: mediaStorage,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB
  },
  fileFilter: (_req, file, cb) => {
    if (
      file.mimetype.startsWith('image/') ||
      file.mimetype.startsWith('audio/') ||
      file.mimetype.startsWith('video/')
    ) {
      cb(null, true);
    } else {
      cb(new Error('Only image, audio, and video files are supported'));
    }
  },
});

function detectMediaType(mimetype: string): QuestionMedia['type'] {
  if (mimetype.startsWith('video/')) return 'video';
  if (mimetype.startsWith('audio/')) return 'audio';
  return 'image';
}

// =============================================================================
// REST API Routes
// =============================================================================

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, serverTimeMs: Date.now() });
});

app.get('/api/network-info', async (req, res) => {
  try {
    const forwardedProto = req
      .header('x-forwarded-proto')
      ?.split(',')[0]
      ?.trim();
    const forwardedHost = req
      .header('x-forwarded-host')
      ?.split(',')[0]
      ?.trim();
    const proto = forwardedProto || req.protocol || 'http';
    const host = forwardedHost || req.get('host');
    const requestOrigin = host ? `${proto}://${host}` : undefined;

    const info = await getNetworkInfo(PORT, requestOrigin);
    res.json(info);
  } catch (err) {
    console.error('[api] network-info error:', err);
    res.status(500).json({ ok: false, error: 'Failed to resolve network info' });
  }
});

app.post('/api/admin/auth', (req, res) => {
  const password = String(req.body?.password ?? '');
  if (!engine.verifyAdminPassword(password)) {
    res.status(401).json({ ok: false, error: 'Invalid admin password' });
    return;
  }
  const token = crypto.randomBytes(24).toString('hex');
  adminTokens.add(token);
  res.json({ ok: true, token });
});

app.get('/api/admin/verify', requireAdminHttp, (_req, res) => {
  res.json({ ok: true });
});

app.post(
  '/api/media/upload',
  requireAdminHttp,
  (req, res) => {
    upload.single('file')(req, res, (err: unknown) => {
      if (err) {
        const message = err instanceof Error ? err.message : 'Upload failed';
        res.status(400).json({ ok: false, error: message });
        return;
      }
      if (!req.file) {
        res.status(400).json({ ok: false, error: 'No media file uploaded' });
        return;
      }

      const media: QuestionMedia = {
        type: detectMediaType(req.file.mimetype),
        url: `/media/${req.file.filename}`,
        filename: req.file.originalname,
      };
      res.json({ ok: true, media });
    });
  }
);

app.get('/api/state/export', requireAdminHttp, (_req, res) => {
  const exported = engine.exportState();
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="one-show-state-${Date.now()}.json"`
  );
  res.json(exported);
});

app.post('/api/state/import', requireAdminHttp, (req, res) => {
  const result = engine.importState(req.body);
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  storage.flush();
  res.json({ ok: true });
});

// =============================================================================
// Socket.IO Event Wiring
// =============================================================================

function requireAdminSocket(
  socket: TypedSocket,
  ack?: (res: { ok: boolean; error?: string }) => void
): boolean {
  if (!socket.data.isAdmin) {
    ack?.({ ok: false, error: 'Unauthorized: admin session required' });
    return false;
  }
  return true;
}

io.on('connection', (socket) => {
  // Support optional admin token passed directly in handshake auth
  const handshakeToken =
    typeof socket.handshake.auth?.adminToken === 'string'
      ? socket.handshake.auth.adminToken
      : undefined;
  if (isValidAdminToken(handshakeToken)) {
    socket.data.isAdmin = true;
    socket.data.role = 'admin';
    socket.join('admin');
  }

  // --- Display / Public ---
  socket.on('display:join', (ack) => {
    socket.data.role = 'display';
    socket.join('public');
    const state = engine.getPublicState();
    socket.emit('state:public', state);
    ack?.({ ok: true, state });
  });

  // --- Player ---
  socket.on('play:join', (payload, ack) => {
    const result = engine.joinTeam({
      ...payload,
      socketId: socket.id,
    });
    if (result.ok) {
      socket.data.role = 'play';
      socket.data.deviceId = result.deviceId;
      socket.data.teamId = result.teamId;
      socket.join('public');
    }
    ack?.(result);
  });

  socket.on('play:leave', (ack) => {
    const result = engine.leaveTeam(socket.id);
    socket.data.teamId = undefined;
    ack?.(result);
  });

  socket.on('play:buzz', (payload, ack) => {
    const result = engine.buzz({
      socketId: socket.id,
      deviceId: payload?.deviceId ?? socket.data.deviceId,
    });
    ack?.(result);
  });

  socket.on('play:lifeline_request', (payload, ack) => {
    const result = engine.requestLifeline({
      socketId: socket.id,
      deviceId: payload?.deviceId ?? socket.data.deviceId,
      lifelineId: payload.lifelineId,
    });
    ack?.(result);
  });

  // --- Admin Auth ---
  socket.on('admin:join', (payload, ack) => {
    if (!isValidAdminToken(payload?.token)) {
      ack?.({ ok: false, error: 'Invalid or expired admin token' });
      return;
    }
    socket.data.isAdmin = true;
    socket.data.role = 'admin';
    socket.join('admin');
    const state = engine.getAdminState();
    socket.emit('state:admin', state);
    ack?.({ ok: true, state });
  });

  // --- Admin Show & Round Controls ---
  socket.on('admin:set_round_mode', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.setRoundMode(payload.mode));
  });

  socket.on('admin:set_hot_seat', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.setHotSeatTeam(payload.teamId));
  });

  socket.on('admin:set_overlay', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.setOverlay(payload));
  });

  // --- Admin Buzzer Controls ---
  socket.on('admin:arm_buzzer', (ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.armBuzzer());
  });

  socket.on('admin:lock_buzzer', (ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.lockBuzzer());
  });

  socket.on('admin:reset_buzzer', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.resetBuzzer(payload));
  });

  socket.on('admin:pass_to_next_buzzer', (ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.passToNextBuzzer());
  });

  socket.on('admin:toggle_team_lockout', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.toggleTeamLockout(payload.teamId, payload.lockedOut));
  });

  socket.on('admin:dismiss_false_starts', (ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.dismissFalseStarts());
  });

  // --- Admin Scoring & Teams ---
  socket.on('admin:adjust_score', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.adjustScore(payload.teamId, payload.delta));
  });

  socket.on('admin:mark_correct', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.markCorrect(payload.teamId, payload.points));
  });

  socket.on('admin:mark_wrong', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.markWrong(payload.teamId, payload.points, payload.lockOutTeam));
  });

  socket.on('admin:update_team', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.updateTeam(payload));
  });

  socket.on('admin:kick_device', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.kickDevice(payload.teamId, payload.deviceId));
  });

  socket.on('admin:undo', (ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.undoLastAction());
  });

  // --- Admin Lifelines ---
  socket.on('admin:approve_lifeline_request', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.approveLifelineRequest(payload.requestId));
  });

  socket.on('admin:deny_lifeline_request', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.denyLifelineRequest(payload.requestId));
  });

  socket.on('admin:set_lifeline_status', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(
      engine.setLifelineStatus(
        payload.teamId,
        payload.lifelineId,
        payload.status
      )
    );
  });

  socket.on('admin:activate_lifeline', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.activateLifeline(payload.teamId, payload.lifelineId));
  });

  socket.on('admin:dismiss_lifeline', (ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.dismissLifeline());
  });

  socket.on('admin:update_audience_poll', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.updateAudiencePoll(payload));
  });

  // --- Admin Timer Controls ---
  socket.on('admin:timer_set', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.setTimer(payload));
  });

  socket.on('admin:timer_start', (ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.startTimer());
  });

  socket.on('admin:timer_pause', (ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.pauseTimer());
  });

  socket.on('admin:timer_reset', (ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.resetTimer());
  });

  socket.on('admin:timer_add', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.addTimerSeconds(payload.deltaSec));
  });

  // --- Admin Questions & Media ---
  socket.on('admin:push_question', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.pushQuestion(payload.questionId, payload.armBuzzer));
  });

  socket.on('admin:reveal_answer', (ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.revealAnswer());
  });

  socket.on('admin:clear_question', (ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.clearQuestion());
  });

  socket.on('admin:question_add', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.addQuestion(payload));
  });

  socket.on('admin:question_update', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.updateQuestion(payload));
  });

  socket.on('admin:question_delete', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.deleteQuestion(payload.questionId));
  });

  socket.on('admin:question_reorder', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.reorderQuestions(payload.bank, payload.orderedIds));
  });

  socket.on('admin:media_control', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.controlMedia(payload));
  });

  // --- Admin SFX, Settings & Show Management ---
  socket.on('admin:sfx_trigger', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.triggerSfx(payload.cue));
  });

  socket.on('admin:update_settings', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.updateSettings(payload));
  });

  socket.on('admin:load_sample_data', (ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.loadSampleData());
  });

  socket.on('admin:reset_show', (payload, ack) => {
    if (!requireAdminSocket(socket, ack)) return;
    ack?.(engine.resetShow(payload));
  });

  // --- Disconnect ---
  socket.on('disconnect', () => {
    engine.handleDisconnect(socket.id);
  });
});

// =============================================================================
// Static Client SPA (Production Build)
// =============================================================================

if (fs.existsSync(CLIENT_DIST_DIR)) {
  app.use(express.static(CLIENT_DIST_DIR));
  app.get('*', (req, res, next) => {
    if (
      req.path.startsWith('/api') ||
      req.path.startsWith('/media') ||
      req.path.startsWith('/socket.io')
    ) {
      next();
      return;
    }
    res.sendFile(path.join(CLIENT_DIST_DIR, 'index.html'));
  });
}

// =============================================================================
// Boot & Graceful Shutdown
// =============================================================================

httpServer.listen(PORT, '0.0.0.0', async () => {
  const info = await getNetworkInfo(PORT);
  console.log('');
  console.log('===========================================================');
  console.log('  ONE | Aayirathil Oruvan — Live Quiz Engine Running');
  console.log('===========================================================');
  console.log(`  Local:   http://localhost:${PORT}`);
  console.log(`  LAN:     ${info.primaryUrl}`);
  console.log(`  Play:    ${info.playUrl}`);
  console.log(`  Display: ${info.displayUrl}`);
  console.log(`  Admin:   ${info.adminUrl}`);
  console.log('===========================================================');
  console.log('');
});

function shutdown() {
  storage.flush();
  engine.destroy();
  httpServer.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
