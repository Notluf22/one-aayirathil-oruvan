import crypto from 'crypto';
import {
  ActionResult,
  AdminGameState,
  AudiencePollState,
  BuzzEntry,
  BuzzerStatus,
  BuzzResult,
  ConnectedDevice,
  FALSE_START_COOLDOWN_MS,
  FalseStartAlert,
  JoinTeamPayload,
  JoinTeamResult,
  LIFELINE_DURATIONS_SEC,
  LIFELINE_LABELS,
  LifelineId,
  LifelineRequest,
  LifelineStatus,
  MAX_DEVICES_PER_TEAM,
  MAX_UNDO_STACK,
  MediaPlaybackState,
  MeetFriendState,
  OverlayState,
  PersistedShowState,
  PublicGameState,
  PublicQuestion,
  Question,
  QuestionBank,
  RoundMode,
  SfxCue,
  ShowSettings,
  Team,
  TimerMode,
  TimerState,
} from '../shared/types';
import {
  createDefaultSettings,
  createDefaultTeams,
  createSampleQuestions,
} from '../shared/sampleData';

export interface GameEngineCallbacks {
  onStateChange?: (reason?: string) => void;
  onPersist?: (state: PersistedShowState) => void;
  onSfx?: (cue: SfxCue) => void;
  onFalseStart?: (
    socketId: string,
    payload: { cooldownUntil: number; durationMs: number; message: string },
    alert: FalseStartAlert
  ) => void;
  onLifelineRequest?: (request: LifelineRequest) => void;
  onDeviceKicked?: (socketId: string, reason: string) => void;
}

export interface GameEngineOptions {
  initialState?: PersistedShowState | null;
  callbacks?: GameEngineCallbacks;
  nowProvider?: () => number;
  hrtimeProvider?: () => bigint;
  enableTimerInterval?: boolean;
}

interface TeamUndoSnapshot {
  teams: Array<{
    id: number;
    score: number;
    lockedOut: boolean;
    lifelines: {
      audience_poll: LifelineStatus;
      meet_a_friend: LifelineStatus;
    };
  }>;
}

const STATE_VERSION = 1;

export class GameEngine {
  private roundMode: RoundMode = 'standby';
  private buzzerStatus: BuzzerStatus = 'locked';
  private hotSeatTeamId: number | null = 1;
  private teams: Team[] = createDefaultTeams();
  private questions: Question[] = createSampleQuestions();
  private activeQuestionId: string | null = null;
  private answerRevealed = false;
  private buzzQueue: BuzzEntry[] = [];
  private firstBuzzHrTime: bigint | null = null;
  private timer: TimerState = {
    label: 'Question Timer',
    durationSec: 45,
    remainingMs: 45000,
    running: false,
    mode: 'question',
  };
  private audiencePoll: AudiencePollState = {
    active: false,
    teamId: null,
    percentages: { A: 0, B: 0, C: 0, D: 0 },
    showChartOnDisplay: false,
  };
  private meetFriend: MeetFriendState = {
    active: false,
    teamId: null,
  };
  private mediaPlayback: MediaPlaybackState = {
    visible: false,
    playing: false,
    muted: false,
    restartToken: 0,
  };
  private overlay: OverlayState = { type: 'none' };
  private falseStartAlerts: FalseStartAlert[] = [];
  private lifelineRequests: LifelineRequest[] = [];
  private settings: ShowSettings = createDefaultSettings();
  private lastUpdated: number;

  private undoStack: TeamUndoSnapshot[] = [];
  private callbacks: GameEngineCallbacks;
  private now: () => number;
  private hrtime: () => bigint;
  private timerInterval: NodeJS.Timeout | null = null;
  private lastTickAt: number;
  private lastTickBroadcastAt = 0;
  private lastTickSecondEmitted: number | null = null;

  constructor(options: GameEngineOptions = {}) {
    this.callbacks = options.callbacks ?? {};
    this.now = options.nowProvider ?? (() => Date.now());
    this.hrtime = options.hrtimeProvider ?? (() => process.hrtime.bigint());
    this.lastUpdated = this.now();
    this.lastTickAt = this.now();

    if (options.initialState) {
      this.hydrateFromPersisted(options.initialState, false);
    } else {
      const envPassword = process.env.ADMIN_PASSWORD?.trim();
      if (envPassword) {
        this.settings.adminPassword = envPassword;
      }
      const envPin = process.env.ROOM_PIN?.trim();
      if (envPin && /^\d{4}$/.test(envPin)) {
        this.settings.roomPin = envPin;
      }
    }

    if (options.enableTimerInterval !== false) {
      this.startTimerLoop();
    }
  }

  public setCallbacks(callbacks: GameEngineCallbacks): void {
    this.callbacks = callbacks;
  }

  public destroy(): void {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  // ===========================================================================
  // State Projection & Persistence
  // ===========================================================================

  private getActiveQuestionInternal(): Question | null {
    if (!this.activeQuestionId) return null;
    return this.questions.find((q) => q.id === this.activeQuestionId) ?? null;
  }

  private sanitizeQuestionForPublic(q: Question | null): PublicQuestion | null {
    if (!q) return null;
    const pub: PublicQuestion = {
      id: q.id,
      bank: q.bank,
      order: q.order,
      category: q.category,
      teamLabel: q.teamLabel,
      questionText: q.questionText,
      questionMalayalam: q.questionMalayalam,
      options: { ...q.options },
      optionsMalayalam: q.optionsMalayalam
        ? { ...q.optionsMalayalam }
        : undefined,
      media: q.media ? { ...q.media } : undefined,
      pointsCorrect: q.pointsCorrect,
      pointsWrong: q.pointsWrong,
      defaultTimerSeconds: q.defaultTimerSeconds,
    };
    if (this.answerRevealed) {
      pub.correctAnswer = q.correctAnswer;
      if (q.answerText !== undefined) {
        pub.answerText = q.answerText;
      }
    }
    return pub;
  }

  private getActiveBuzzTeamId(): number | null {
    const active = this.buzzQueue.find((b) => !b.passed);
    return active ? active.teamId : null;
  }

  private getPendingLifelineRequestPublic(): PublicGameState['pendingLifelineRequest'] {
    const pending = [...this.lifelineRequests]
      .reverse()
      .find((r) => r.status === 'pending');
    if (!pending) return null;
    return {
      id: pending.id,
      teamId: pending.teamId,
      lifelineId: pending.lifelineId,
    };
  }

  public getPublicState(): PublicGameState {
    const activeQ = this.getActiveQuestionInternal();
    return {
      roundMode: this.roundMode,
      buzzerStatus: this.buzzerStatus,
      hotSeatTeamId: this.hotSeatTeamId,
      teams: this.teams.map((t) => ({
        ...t,
        lifelines: { ...t.lifelines },
        connectedDevices: t.connectedDevices.map((d) => ({ ...d })),
      })),
      activeQuestion: this.sanitizeQuestionForPublic(activeQ),
      answerRevealed: this.answerRevealed,
      buzzQueue: this.buzzQueue.map((b) => ({ ...b })),
      activeBuzzTeamId: this.getActiveBuzzTeamId(),
      timer: { ...this.timer },
      audiencePoll: {
        ...this.audiencePoll,
        percentages: { ...this.audiencePoll.percentages },
      },
      meetFriend: { ...this.meetFriend },
      mediaPlayback: { ...this.mediaPlayback },
      overlay: { ...this.overlay },
      showTitle: this.settings.showTitle,
      showQuestionOnPlay: this.settings.showQuestionOnPlay,
      pendingLifelineRequest: this.getPendingLifelineRequestPublic(),
      serverTimeMs: this.now(),
      lastUpdated: this.lastUpdated,
    };
  }

  public getAdminState(): AdminGameState {
    const pub = this.getPublicState();
    const activeQ = this.getActiveQuestionInternal();
    return {
      ...pub,
      activeQuestionFull: activeQ
        ? {
            ...activeQ,
            options: { ...activeQ.options },
            optionsMalayalam: activeQ.optionsMalayalam
              ? { ...activeQ.optionsMalayalam }
              : undefined,
            media: activeQ.media ? { ...activeQ.media } : undefined,
          }
        : null,
      questions: this.questions.map((q) => ({
        ...q,
        options: { ...q.options },
        optionsMalayalam: q.optionsMalayalam
          ? { ...q.optionsMalayalam }
          : undefined,
        media: q.media ? { ...q.media } : undefined,
      })),
      undoCount: this.undoStack.length,
      falseStartAlerts: this.falseStartAlerts.map((a) => ({ ...a })),
      lifelineRequests: this.lifelineRequests.map((r) => ({ ...r })),
      settings: { ...this.settings },
    };
  }

  public exportState(): PersistedShowState {
    return {
      version: STATE_VERSION,
      roundMode: this.roundMode,
      buzzerStatus: this.buzzerStatus,
      hotSeatTeamId: this.hotSeatTeamId,
      teams: this.teams.map((t) => ({
        ...t,
        lifelines: { ...t.lifelines },
        connectedDevices: t.connectedDevices.map((d) => ({ ...d })),
      })),
      questions: this.questions.map((q) => ({
        ...q,
        options: { ...q.options },
        optionsMalayalam: q.optionsMalayalam
          ? { ...q.optionsMalayalam }
          : undefined,
        media: q.media ? { ...q.media } : undefined,
      })),
      activeQuestionId: this.activeQuestionId,
      answerRevealed: this.answerRevealed,
      buzzQueue: this.buzzQueue.map((b) => ({ ...b })),
      timer: { ...this.timer },
      audiencePoll: {
        ...this.audiencePoll,
        percentages: { ...this.audiencePoll.percentages },
      },
      meetFriend: { ...this.meetFriend },
      mediaPlayback: { ...this.mediaPlayback },
      overlay: { ...this.overlay },
      falseStartAlerts: this.falseStartAlerts.map((a) => ({ ...a })),
      lifelineRequests: this.lifelineRequests.map((r) => ({ ...r })),
      settings: { ...this.settings },
      lastUpdated: this.lastUpdated,
    };
  }

  public importState(raw: unknown): ActionResult {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, error: 'Invalid state payload' };
    }
    const data = raw as Partial<PersistedShowState>;
    if (!Array.isArray(data.teams) || data.teams.length === 0) {
      return { ok: false, error: 'State must contain a non-empty teams array' };
    }
    if (!Array.isArray(data.questions)) {
      return { ok: false, error: 'State must contain a questions array' };
    }

    this.hydrateFromPersisted(data as PersistedShowState, true);
    this.emitChange('import_state', true);
    return { ok: true };
  }

  private hydrateFromPersisted(
    data: PersistedShowState,
    preserveLiveDevices: boolean
  ): void {
    const existingDevicesByTeam = new Map<number, ConnectedDevice[]>();
    if (preserveLiveDevices) {
      for (const team of this.teams) {
        existingDevicesByTeam.set(
          team.id,
          team.connectedDevices.filter((d) => d.connected)
        );
      }
    }

    const defaults = createDefaultSettings();
    this.settings = {
      ...defaults,
      ...(data.settings ?? {}),
    };

    this.roundMode = data.roundMode ?? 'standby';
    this.buzzerStatus = data.buzzerStatus ?? 'locked';
    this.hotSeatTeamId =
      data.hotSeatTeamId !== undefined ? data.hotSeatTeamId : 1;

    this.teams = (data.teams ?? createDefaultTeams()).map((t) => {
      const preserved = preserveLiveDevices
        ? existingDevicesByTeam.get(t.id) ?? []
        : [];
      const persistedDevices = Array.isArray(t.connectedDevices)
        ? t.connectedDevices.map((d) => ({
            ...d,
            connected: false,
            socketId: '',
          }))
        : [];

      const mergedDevices: ConnectedDevice[] = [...preserved];
      for (const pd of persistedDevices) {
        if (!mergedDevices.some((m) => m.deviceId === pd.deviceId)) {
          mergedDevices.push(pd);
        }
      }

      return {
        id: Number(t.id),
        name: String(t.name ?? `Team ${t.id}`),
        zone: String(t.zone ?? ''),
        color: String(t.color ?? '#3B82F6'),
        score: Number(t.score ?? 0),
        lockedOut: Boolean(t.lockedOut),
        lifelines: {
          audience_poll: t.lifelines?.audience_poll ?? 'available',
          meet_a_friend: t.lifelines?.meet_a_friend ?? 'available',
        },
        connectedDevices: mergedDevices.slice(0, MAX_DEVICES_PER_TEAM),
      };
    });

    this.questions = Array.isArray(data.questions)
      ? data.questions.map((q, idx) => ({
          ...q,
          id: String(q.id || `q-${idx + 1}`),
          bank: q.bank ?? 'lifeline',
          order: Number(q.order ?? idx + 1),
          category: String(q.category ?? 'General'),
          teamLabel: q.teamLabel ? String(q.teamLabel) : undefined,
          questionText: String(q.questionText ?? ''),
          questionMalayalam: q.questionMalayalam
            ? String(q.questionMalayalam)
            : undefined,
          options: {
            A: String(q.options?.A ?? ''),
            B: String(q.options?.B ?? ''),
            C: String(q.options?.C ?? ''),
            D: String(q.options?.D ?? ''),
          },
          optionsMalayalam: q.optionsMalayalam
            ? {
                A: String(q.optionsMalayalam.A ?? ''),
                B: String(q.optionsMalayalam.B ?? ''),
                C: String(q.optionsMalayalam.C ?? ''),
                D: String(q.optionsMalayalam.D ?? ''),
              }
            : undefined,
          correctAnswer: q.correctAnswer ?? 'A',
          answerText: q.answerText ? String(q.answerText) : undefined,
          cueNotes: String(q.cueNotes ?? ''),
          hostNotes: String(q.hostNotes ?? ''),
          pointsCorrect: Number(
            q.pointsCorrect ?? this.settings.defaultPointsCorrect
          ),
          pointsWrong: Number(
            q.pointsWrong ?? this.settings.defaultPointsWrong
          ),
          defaultTimerSeconds: Number(q.defaultTimerSeconds ?? 30),
        }))
      : createSampleQuestions();

    this.activeQuestionId = data.activeQuestionId ?? null;
    this.answerRevealed = Boolean(data.answerRevealed);
    this.buzzQueue = Array.isArray(data.buzzQueue)
      ? data.buzzQueue.map((b) => ({ ...b }))
      : [];
    this.firstBuzzHrTime = null;

    this.timer = data.timer
      ? { ...data.timer, running: false }
      : {
          label: 'Question Timer',
          durationSec: 45,
          remainingMs: 45000,
          running: false,
          mode: 'question',
        };

    this.audiencePoll = data.audiencePoll
      ? {
          ...data.audiencePoll,
          percentages: {
            A: Number(data.audiencePoll.percentages?.A ?? 0),
            B: Number(data.audiencePoll.percentages?.B ?? 0),
            C: Number(data.audiencePoll.percentages?.C ?? 0),
            D: Number(data.audiencePoll.percentages?.D ?? 0),
          },
        }
      : {
          active: false,
          teamId: null,
          percentages: { A: 0, B: 0, C: 0, D: 0 },
          showChartOnDisplay: false,
        };

    this.meetFriend = data.meetFriend
      ? { ...data.meetFriend }
      : { active: false, teamId: null };

    this.mediaPlayback = data.mediaPlayback
      ? { ...data.mediaPlayback, playing: false }
      : { visible: false, playing: false, muted: false, restartToken: 0 };

    this.overlay = data.overlay ? { ...data.overlay } : { type: 'none' };
    this.falseStartAlerts = Array.isArray(data.falseStartAlerts)
      ? data.falseStartAlerts.slice(-20)
      : [];
    this.lifelineRequests = Array.isArray(data.lifelineRequests)
      ? data.lifelineRequests.slice(-30)
      : [];
    this.undoStack = [];
    this.lastUpdated = this.now();
  }

  private emitChange(reason: string, persist = true): void {
    this.lastUpdated = this.now();
    this.callbacks.onStateChange?.(reason);
    if (persist) {
      this.callbacks.onPersist?.(this.exportState());
    }
  }

  private emitSfx(cue: SfxCue): void {
    this.callbacks.onSfx?.(cue);
  }

  // ===========================================================================
  // Undo Stack
  // ===========================================================================

  private pushUndoSnapshot(): void {
    const snapshot: TeamUndoSnapshot = {
      teams: this.teams.map((t) => ({
        id: t.id,
        score: t.score,
        lockedOut: t.lockedOut,
        lifelines: { ...t.lifelines },
      })),
    };
    this.undoStack.push(snapshot);
    if (this.undoStack.length > MAX_UNDO_STACK) {
      this.undoStack.shift();
    }
  }

  public undoLastAction(): ActionResult {
    const snapshot = this.undoStack.pop();
    if (!snapshot) {
      return { ok: false, error: 'Nothing to undo' };
    }

    for (const saved of snapshot.teams) {
      const team = this.teams.find((t) => t.id === saved.id);
      if (team) {
        team.score = saved.score;
        team.lockedOut = saved.lockedOut;
        team.lifelines = { ...saved.lifelines };
      }
    }

    this.emitChange('undo', true);
    return { ok: true };
  }

  // ===========================================================================
  // Player Devices & Team Membership (Max 2 Devices / Team)
  // ===========================================================================

  public joinTeam(
    payload: JoinTeamPayload & { socketId: string }
  ): JoinTeamResult {
    const pin = String(payload.roomPin ?? '').trim();
    if (pin !== this.settings.roomPin) {
      return { ok: false, error: 'Invalid Room PIN' };
    }

    const playerName = String(payload.playerName ?? '').trim().slice(0, 32);
    if (!playerName) {
      return { ok: false, error: 'Player name is required' };
    }

    const deviceId = String(payload.deviceId ?? '').trim();
    if (!deviceId) {
      return { ok: false, error: 'Device ID is required' };
    }

    const team = this.teams.find((t) => t.id === Number(payload.teamId));
    if (!team) {
      return { ok: false, error: 'Selected team not found' };
    }

    const now = this.now();

    // Remove this device or socket from any OTHER team first
    for (const other of this.teams) {
      if (other.id !== team.id) {
        other.connectedDevices = other.connectedDevices.filter(
          (d) => d.deviceId !== deviceId && d.socketId !== payload.socketId
        );
      }
    }

    // Check if this deviceId already exists on this team (seamless reconnect)
    const existing = team.connectedDevices.find(
      (d) => d.deviceId === deviceId
    );
    if (existing) {
      const otherConnectedCount = team.connectedDevices.filter(
        (d) => d.deviceId !== deviceId && d.connected
      ).length;

      if (otherConnectedCount >= MAX_DEVICES_PER_TEAM) {
        return {
          ok: false,
          error: `Team "${team.name}" already has ${MAX_DEVICES_PER_TEAM} connected devices`,
        };
      }

      existing.socketId = payload.socketId;
      existing.playerName = playerName;
      existing.connected = true;
      existing.lastSeen = now;

      this.emitChange('device_reconnected', true);
      return {
        ok: true,
        teamId: team.id,
        deviceId: existing.deviceId,
        playerName: existing.playerName,
        state: this.getPublicState(),
      };
    }

    // New distinct deviceId for this team
    const connectedCount = team.connectedDevices.filter((d) => d.connected).length;
    if (connectedCount >= MAX_DEVICES_PER_TEAM) {
      return {
        ok: false,
        error: `Team "${team.name}" already has ${MAX_DEVICES_PER_TEAM} connected devices (maximum reached)`,
      };
    }

    // If team has stale disconnected device records at cap, drop oldest disconnected slot
    while (team.connectedDevices.length >= MAX_DEVICES_PER_TEAM) {
      const disconnectedIdx = team.connectedDevices.findIndex(
        (d) => !d.connected
      );
      if (disconnectedIdx === -1) {
        return {
          ok: false,
          error: `Team "${team.name}" already has ${MAX_DEVICES_PER_TEAM} connected devices`,
        };
      }
      team.connectedDevices.splice(disconnectedIdx, 1);
    }

    const newDevice: ConnectedDevice = {
      deviceId,
      socketId: payload.socketId,
      teamId: team.id,
      playerName,
      connected: true,
      lastSeen: now,
      cooldownUntil: 0,
    };

    team.connectedDevices.push(newDevice);
    this.emitChange('device_joined', true);

    return {
      ok: true,
      teamId: team.id,
      deviceId: newDevice.deviceId,
      playerName: newDevice.playerName,
      state: this.getPublicState(),
    };
  }

  public handleDisconnect(socketId: string): void {
    let changed = false;
    const now = this.now();
    for (const team of this.teams) {
      for (const device of team.connectedDevices) {
        if (device.socketId === socketId) {
          device.connected = false;
          device.lastSeen = now;
          changed = true;
        }
      }
    }
    if (changed) {
      this.emitChange('device_disconnected', true);
    }
  }

  public leaveTeam(socketId: string): ActionResult {
    let removed = false;
    for (const team of this.teams) {
      const before = team.connectedDevices.length;
      team.connectedDevices = team.connectedDevices.filter(
        (d) => d.socketId !== socketId
      );
      if (team.connectedDevices.length !== before) {
        removed = true;
      }
    }
    if (removed) {
      this.emitChange('device_left', true);
    }
    return { ok: true };
  }

  public kickDevice(teamId: number, deviceId: string): ActionResult {
    const team = this.teams.find((t) => t.id === teamId);
    if (!team) return { ok: false, error: 'Team not found' };

    const device = team.connectedDevices.find((d) => d.deviceId === deviceId);
    if (!device) return { ok: false, error: 'Device not found' };

    const socketId = device.socketId;
    team.connectedDevices = team.connectedDevices.filter(
      (d) => d.deviceId !== deviceId
    );

    if (socketId) {
      this.callbacks.onDeviceKicked?.(
        socketId,
        'Disconnected by Quizmaster'
      );
    }

    this.emitChange('device_kicked', true);
    return { ok: true };
  }

  private findDeviceBySocketOrId(
    socketId: string,
    deviceId?: string
  ): { team: Team; device: ConnectedDevice } | null {
    for (const team of this.teams) {
      const bySocket = team.connectedDevices.find(
        (d) => d.socketId === socketId && d.connected
      );
      if (bySocket) return { team, device: bySocket };
    }
    if (deviceId) {
      for (const team of this.teams) {
        const byId = team.connectedDevices.find((d) => d.deviceId === deviceId);
        if (byId) return { team, device: byId };
      }
    }
    return null;
  }

  // ===========================================================================
  // Authoritative Buzzer Engine (hrtime + Anti-Spam False Start + Queue)
  // ===========================================================================

  public buzz(params: { socketId: string; deviceId?: string }): BuzzResult {
    const match = this.findDeviceBySocketOrId(params.socketId, params.deviceId);
    if (!match) {
      return { ok: false, error: 'Not joined to a team' };
    }

    const { team, device } = match;
    const nowMs = this.now();
    device.lastSeen = nowMs;

    // Respect existing cooldown
    if (nowMs < device.cooldownUntil) {
      return {
        ok: false,
        falseStart: true,
        cooldownUntil: device.cooldownUntil,
        error: 'False start cooldown active',
      };
    }

    // Team already locked out
    if (team.lockedOut) {
      return { ok: false, error: 'Team is locked out for this question' };
    }

    // Team already in buzz queue
    if (this.buzzQueue.some((b) => b.teamId === team.id)) {
      return { ok: false, error: 'Your team has already buzzed' };
    }

    // False Start when buzzer is locked (not armed and not accepting queued buzzes)
    if (this.buzzerStatus === 'locked') {
      const cooldownUntil = nowMs + FALSE_START_COOLDOWN_MS;
      device.cooldownUntil = cooldownUntil;

      const alert: FalseStartAlert = {
        id: `fs-${crypto.randomBytes(4).toString('hex')}`,
        teamId: team.id,
        teamName: team.name,
        playerName: device.playerName,
        timestamp: nowMs,
        cooldownUntil,
      };
      this.falseStartAlerts.push(alert);
      if (this.falseStartAlerts.length > 20) {
        this.falseStartAlerts.shift();
      }

      this.callbacks.onFalseStart?.(
        device.socketId,
        {
          cooldownUntil,
          durationMs: FALSE_START_COOLDOWN_MS,
          message: 'Too early! Buzzer is locked.',
        },
        alert
      );

      this.emitChange('false_start', false);
      return {
        ok: false,
        falseStart: true,
        cooldownUntil,
        error: 'False start! Buzzer is not armed.',
      };
    }

    // Valid Buzz (either 1st place when 'armed', or queued when 'buzzed')
    const nowHr = this.hrtime();
    let deltaMs = 0;

    if (this.buzzQueue.length === 0 || this.firstBuzzHrTime === null) {
      this.firstBuzzHrTime = nowHr;
      deltaMs = 0;
    } else {
      const diffNs = nowHr - this.firstBuzzHrTime;
      deltaMs = Math.max(0, Math.round(Number(diffNs) / 1_000_000));
    }

    const entry: BuzzEntry = {
      teamId: team.id,
      teamName: team.name,
      teamColor: team.color,
      playerName: device.playerName,
      deviceId: device.deviceId,
      serverTimeMs: nowMs,
      deltaMs,
      passed: false,
    };

    const isFirstBuzz = this.buzzerStatus === 'armed' && this.buzzQueue.length === 0;
    this.buzzQueue.push(entry);

    if (isFirstBuzz) {
      this.buzzerStatus = 'buzzed';
      // Auto-pause main question timer
      this.timer.running = false;

      // Optionally start Answer Timer
      if (this.settings.autoAnswerTimerEnabled) {
        const sec = Math.max(1, this.settings.autoAnswerTimerSec);
        this.timer = {
          label: 'Answer Timer',
          durationSec: sec,
          remainingMs: sec * 1000,
          running: true,
          mode: 'answer',
        };
        this.lastTickAt = nowMs;
        this.lastTickSecondEmitted = null;
      }

      this.overlay = {
        type: 'buzz',
        teamId: team.id,
        teamName: team.name,
        teamColor: team.color,
        playerName: device.playerName,
        timestamp: nowMs,
      };

      this.emitSfx('buzzer');
    }

    this.emitChange('buzz', true);

    return {
      ok: true,
      position: this.buzzQueue.length,
      deltaMs,
    };
  }

  public armBuzzer(): ActionResult {
    this.buzzerStatus = 'armed';
    this.buzzQueue = [];
    this.firstBuzzHrTime = null;
    if (this.overlay.type === 'buzz') {
      this.overlay = { type: 'none' };
    }
    this.emitChange('arm_buzzer', true);
    return { ok: true };
  }

  public lockBuzzer(): ActionResult {
    this.buzzerStatus = 'locked';
    this.emitChange('lock_buzzer', true);
    return { ok: true };
  }

  public resetBuzzer(options?: {
    unlockAll?: boolean;
    rearm?: boolean;
  }): ActionResult {
    this.buzzQueue = [];
    this.firstBuzzHrTime = null;
    if (options?.unlockAll !== false) {
      for (const team of this.teams) {
        team.lockedOut = false;
      }
    }
    this.buzzerStatus = options?.rearm ? 'armed' : 'locked';
    if (this.overlay.type === 'buzz') {
      this.overlay = { type: 'none' };
    }
    if (this.timer.mode === 'answer') {
      this.timer.running = false;
    }
    this.emitChange('reset_buzzer', true);
    return { ok: true };
  }

  public passToNextBuzzer(): ActionResult {
    const activeIdx = this.buzzQueue.findIndex((b) => !b.passed);
    if (activeIdx === -1) {
      return { ok: false, error: 'No active buzzer to pass from' };
    }

    const current = this.buzzQueue[activeIdx];
    current.passed = true;

    const currentTeam = this.teams.find((t) => t.id === current.teamId);
    if (currentTeam) {
      currentTeam.lockedOut = true;
    }

    // Find next eligible team in buzzQueue
    const next = this.buzzQueue.find((b) => {
      if (b.passed) return false;
      const t = this.teams.find((tm) => tm.id === b.teamId);
      return t ? !t.lockedOut : false;
    });

    const nowMs = this.now();

    if (next) {
      this.buzzerStatus = 'buzzed';
      this.overlay = {
        type: 'buzz',
        teamId: next.teamId,
        teamName: next.teamName,
        teamColor: next.teamColor,
        playerName: next.playerName,
        timestamp: nowMs,
      };

      if (this.settings.autoAnswerTimerEnabled) {
        const sec = Math.max(1, this.settings.autoAnswerTimerSec);
        this.timer = {
          label: 'Answer Timer',
          durationSec: sec,
          remainingMs: sec * 1000,
          running: true,
          mode: 'answer',
        };
        this.lastTickAt = nowMs;
        this.lastTickSecondEmitted = null;
      }

      this.emitSfx('buzzer');
    } else {
      this.overlay = { type: 'none' };
      this.timer.running = false;
      this.buzzerStatus = 'locked';
    }

    this.emitChange('pass_to_next_buzzer', true);
    return { ok: true };
  }

  public toggleTeamLockout(teamId: number, lockedOut?: boolean): ActionResult {
    const team = this.teams.find((t) => t.id === teamId);
    if (!team) return { ok: false, error: 'Team not found' };
    this.pushUndoSnapshot();
    team.lockedOut = lockedOut !== undefined ? lockedOut : !team.lockedOut;
    this.emitChange('toggle_team_lockout', true);
    return { ok: true };
  }

  public dismissFalseStarts(): ActionResult {
    this.falseStartAlerts = [];
    this.emitChange('dismiss_false_starts', false);
    return { ok: true };
  }

  // ===========================================================================
  // Round Mode, Hot Seat, Overlays
  // ===========================================================================

  public setRoundMode(mode: RoundMode): ActionResult {
    this.roundMode = mode;
    if (mode !== 'buzzer') {
      this.buzzerStatus = 'locked';
      this.buzzQueue = [];
      this.firstBuzzHrTime = null;
    }
    if (mode === 'results') {
      this.overlay = { type: 'podium', timestamp: this.now() };
      this.timer.running = false;
    } else if (this.overlay.type === 'podium') {
      this.overlay = { type: 'none' };
    }
    this.emitChange('set_round_mode', true);
    return { ok: true };
  }

  public setHotSeatTeam(teamId: number | null): ActionResult {
    if (teamId !== null && !this.teams.some((t) => t.id === teamId)) {
      return { ok: false, error: 'Team not found' };
    }
    this.hotSeatTeamId = teamId;
    this.emitChange('set_hot_seat', true);
    return { ok: true };
  }

  public setOverlay(overlay: OverlayState): ActionResult {
    this.overlay = {
      ...overlay,
      timestamp: overlay.timestamp ?? this.now(),
    };
    this.emitChange('set_overlay', true);
    return { ok: true };
  }

  // ===========================================================================
  // Lifelines (Audience Poll 30s & Meet a Friend 120s)
  // ===========================================================================

  public requestLifeline(params: {
    socketId: string;
    deviceId?: string;
    lifelineId: LifelineId;
  }): ActionResult {
    if (this.roundMode !== 'lifeline') {
      return {
        ok: false,
        error: 'Lifelines can only be requested during the Lifeline Round',
      };
    }

    const match = this.findDeviceBySocketOrId(params.socketId, params.deviceId);
    if (!match) {
      return { ok: false, error: 'Not joined to a team' };
    }

    const { team, device } = match;
    if (this.hotSeatTeamId !== team.id) {
      return {
        ok: false,
        error: 'Only the active Hot Seat team can request a lifeline',
      };
    }

    if (
      params.lifelineId !== 'audience_poll' &&
      params.lifelineId !== 'meet_a_friend'
    ) {
      return { ok: false, error: 'Invalid lifeline type' };
    }

    if (team.lifelines[params.lifelineId] !== 'available') {
      return {
        ok: false,
        error: `${LIFELINE_LABELS[params.lifelineId]} is no longer available`,
      };
    }

    const duplicatePending = this.lifelineRequests.some(
      (r) =>
        r.status === 'pending' &&
        r.teamId === team.id &&
        r.lifelineId === params.lifelineId
    );
    if (duplicatePending) {
      return { ok: false, error: 'Lifeline request already pending approval' };
    }

    const request: LifelineRequest = {
      id: `ll-${crypto.randomBytes(4).toString('hex')}`,
      teamId: team.id,
      teamName: team.name,
      playerName: device.playerName,
      lifelineId: params.lifelineId,
      timestamp: this.now(),
      status: 'pending',
    };

    this.lifelineRequests.push(request);
    if (this.lifelineRequests.length > 30) {
      this.lifelineRequests.shift();
    }

    this.callbacks.onLifelineRequest?.(request);
    this.emitChange('lifeline_requested', true);
    return { ok: true };
  }

  public approveLifelineRequest(requestId: string): ActionResult {
    const req = this.lifelineRequests.find((r) => r.id === requestId);
    if (!req) return { ok: false, error: 'Lifeline request not found' };
    if (req.status !== 'pending') {
      return { ok: false, error: 'Lifeline request already processed' };
    }

    req.status = 'approved';
    return this.activateLifeline(req.teamId, req.lifelineId);
  }

  public denyLifelineRequest(requestId: string): ActionResult {
    const req = this.lifelineRequests.find((r) => r.id === requestId);
    if (!req) return { ok: false, error: 'Lifeline request not found' };
    if (req.status !== 'pending') {
      return { ok: false, error: 'Lifeline request already processed' };
    }

    req.status = 'denied';
    this.emitChange('lifeline_denied', true);
    return { ok: true };
  }

  public activateLifeline(teamId: number, lifelineId: LifelineId): ActionResult {
    const team = this.teams.find((t) => t.id === teamId);
    if (!team) return { ok: false, error: 'Team not found' };

    if (lifelineId !== 'audience_poll' && lifelineId !== 'meet_a_friend') {
      return { ok: false, error: 'Invalid lifeline type' };
    }

    this.pushUndoSnapshot();

    // Mark any previously active lifeline as used
    for (const t of this.teams) {
      if (t.lifelines.audience_poll === 'active') {
        t.lifelines.audience_poll = 'used';
      }
      if (t.lifelines.meet_a_friend === 'active') {
        t.lifelines.meet_a_friend = 'used';
      }
    }

    team.lifelines[lifelineId] = 'active';
    const nowMs = this.now();
    const durationSec = LIFELINE_DURATIONS_SEC[lifelineId];
    const label = LIFELINE_LABELS[lifelineId];

    // Pause main timer & switch to lifeline timer
    this.timer = {
      label,
      durationSec,
      remainingMs: durationSec * 1000,
      running: true,
      mode: lifelineId,
    };
    this.lastTickAt = nowMs;
    this.lastTickSecondEmitted = null;

    if (lifelineId === 'audience_poll') {
      this.audiencePoll = {
        active: true,
        teamId: team.id,
        percentages: { A: 0, B: 0, C: 0, D: 0 },
        showChartOnDisplay: false,
      };
      this.meetFriend = { active: false, teamId: null };
    } else {
      this.meetFriend = { active: true, teamId: team.id };
      this.audiencePoll = {
        active: false,
        teamId: null,
        percentages: { A: 0, B: 0, C: 0, D: 0 },
        showChartOnDisplay: false,
      };
    }

    this.overlay = {
      type: 'lifeline',
      teamId: team.id,
      teamName: team.name,
      teamColor: team.color,
      lifelineId,
      lifelineLabel: label,
      timestamp: nowMs,
    };

    this.emitSfx('lifeline');
    this.emitChange('lifeline_activated', true);
    return { ok: true };
  }

  public dismissLifeline(): ActionResult {
    let hadActive = false;
    for (const team of this.teams) {
      if (team.lifelines.audience_poll === 'active') {
        team.lifelines.audience_poll = 'used';
        hadActive = true;
      }
      if (team.lifelines.meet_a_friend === 'active') {
        team.lifelines.meet_a_friend = 'used';
        hadActive = true;
      }
    }

    this.audiencePoll.active = false;
    this.audiencePoll.showChartOnDisplay = false;
    this.meetFriend.active = false;

    if (this.overlay.type === 'lifeline') {
      this.overlay = { type: 'none' };
    }

    if (
      this.timer.mode === 'audience_poll' ||
      this.timer.mode === 'meet_a_friend'
    ) {
      this.timer.running = false;
    }

    this.emitChange(hadActive ? 'lifeline_dismissed' : 'lifeline_cleared', true);
    return { ok: true };
  }

  public setLifelineStatus(
    teamId: number,
    lifelineId: LifelineId,
    status: LifelineStatus
  ): ActionResult {
    const team = this.teams.find((t) => t.id === teamId);
    if (!team) return { ok: false, error: 'Team not found' };

    this.pushUndoSnapshot();
    team.lifelines[lifelineId] = status;
    this.emitChange('set_lifeline_status', true);
    return { ok: true };
  }

  public updateAudiencePoll(payload: {
    percentages?: { A: number; B: number; C: number; D: number };
    showChartOnDisplay?: boolean;
  }): ActionResult {
    if (payload.percentages) {
      const clamp = (n: number) =>
        Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
      this.audiencePoll.percentages = {
        A: clamp(payload.percentages.A),
        B: clamp(payload.percentages.B),
        C: clamp(payload.percentages.C),
        D: clamp(payload.percentages.D),
      };
    }
    if (payload.showChartOnDisplay !== undefined) {
      this.audiencePoll.showChartOnDisplay = Boolean(
        payload.showChartOnDisplay
      );
    }
    this.emitChange('update_audience_poll', true);
    return { ok: true };
  }

  // ===========================================================================
  // Scoring & Team Editing
  // ===========================================================================

  public adjustScore(teamId: number, delta: number): ActionResult {
    const team = this.teams.find((t) => t.id === teamId);
    if (!team) return { ok: false, error: 'Team not found' };
    const numericDelta = Number(delta);
    if (!Number.isFinite(numericDelta)) {
      return { ok: false, error: 'Invalid score delta' };
    }

    this.pushUndoSnapshot();
    team.score += numericDelta;
    this.emitChange('adjust_score', true);
    return { ok: true };
  }

  public markCorrect(teamId: number, points?: number): ActionResult {
    const team = this.teams.find((t) => t.id === teamId);
    if (!team) return { ok: false, error: 'Team not found' };

    const activeQ = this.getActiveQuestionInternal();
    const pts =
      points !== undefined
        ? Number(points)
        : activeQ?.pointsCorrect ?? this.settings.defaultPointsCorrect;

    this.pushUndoSnapshot();
    team.score += pts;
    this.timer.running = false;
    this.emitSfx('correct');
    this.emitChange('mark_correct', true);
    return { ok: true };
  }

  public markWrong(
    teamId: number,
    points?: number,
    lockOutTeam?: boolean
  ): ActionResult {
    const team = this.teams.find((t) => t.id === teamId);
    if (!team) return { ok: false, error: 'Team not found' };

    const activeQ = this.getActiveQuestionInternal();
    const rawPts =
      points !== undefined
        ? Number(points)
        : activeQ?.pointsWrong ?? this.settings.defaultPointsWrong;
    // Ensure wrong penalty is <= 0
    const delta = rawPts > 0 ? -rawPts : rawPts;

    this.pushUndoSnapshot();
    team.score += delta;
    if (lockOutTeam ?? this.roundMode === 'buzzer') {
      team.lockedOut = true;
    }
    this.timer.running = false;
    this.emitSfx('wrong');
    this.emitChange('mark_wrong', true);
    return { ok: true };
  }

  public updateTeam(payload: {
    teamId: number;
    name?: string;
    zone?: string;
    color?: string;
  }): ActionResult {
    const team = this.teams.find((t) => t.id === payload.teamId);
    if (!team) return { ok: false, error: 'Team not found' };

    if (payload.name !== undefined && payload.name.trim()) {
      team.name = payload.name.trim().slice(0, 40);
    }
    if (payload.zone !== undefined) {
      team.zone = payload.zone.trim().slice(0, 40);
    }
    if (payload.color !== undefined && /^#[0-9a-fA-F]{6}$/.test(payload.color)) {
      team.color = payload.color;
    }

    this.emitChange('update_team', true);
    return { ok: true };
  }

  // ===========================================================================
  // Server-Authoritative Timer Engine
  // ===========================================================================

  private startTimerLoop(): void {
    if (this.timerInterval) return;
    this.lastTickAt = this.now();
    this.timerInterval = setInterval(() => {
      const now = this.now();
      const elapsed = Math.max(0, now - this.lastTickAt);
      this.lastTickAt = now;
      this.tick(elapsed);
    }, 100);
  }

  public tick(elapsedMs: number): void {
    if (!this.timer.running) return;
    if (elapsedMs <= 0) return;

    const prevMs = this.timer.remainingMs;
    const nextMs = Math.max(0, prevMs - elapsedMs);
    this.timer.remainingMs = nextMs;

    const currentSec = Math.ceil(nextMs / 1000);
    let secondBoundaryHit = false;

    if (
      currentSec <= 5 &&
      currentSec >= 1 &&
      currentSec !== this.lastTickSecondEmitted
    ) {
      this.lastTickSecondEmitted = currentSec;
      this.emitSfx('tick');
      secondBoundaryHit = true;
    }

    if (nextMs === 0) {
      this.timer.running = false;
      this.emitChange('timer_expired', true);
      return;
    }

    const now = this.now();
    if (secondBoundaryHit || now - this.lastTickBroadcastAt >= 200) {
      this.lastTickBroadcastAt = now;
      this.emitChange('timer_tick', false);
    }
  }

  public setTimer(payload: {
    durationSec: number;
    label?: string;
    mode?: TimerMode;
    autoStart?: boolean;
  }): ActionResult {
    const durationSec = Math.max(1, Math.min(3600, Math.round(payload.durationSec)));
    this.timer = {
      label: payload.label ?? this.timer.label ?? 'Timer',
      durationSec,
      remainingMs: durationSec * 1000,
      running: Boolean(payload.autoStart),
      mode: payload.mode ?? this.timer.mode ?? 'question',
    };
    this.lastTickAt = this.now();
    this.lastTickSecondEmitted = null;
    this.emitChange('timer_set', true);
    return { ok: true };
  }

  public startTimer(): ActionResult {
    if (this.timer.remainingMs <= 0) {
      this.timer.remainingMs = this.timer.durationSec * 1000;
    }
    this.timer.running = true;
    this.lastTickAt = this.now();
    this.lastTickSecondEmitted = null;
    this.emitChange('timer_start', true);
    return { ok: true };
  }

  public pauseTimer(): ActionResult {
    this.timer.running = false;
    this.emitChange('timer_pause', true);
    return { ok: true };
  }

  public resetTimer(): ActionResult {
    this.timer.running = false;
    this.timer.remainingMs = this.timer.durationSec * 1000;
    this.lastTickSecondEmitted = null;
    this.emitChange('timer_reset', true);
    return { ok: true };
  }

  public addTimerSeconds(deltaSec: number): ActionResult {
    const deltaMs = Math.round(deltaSec) * 1000;
    this.timer.remainingMs = Math.max(0, this.timer.remainingMs + deltaMs);
    if (this.timer.remainingMs > this.timer.durationSec * 1000) {
      this.timer.durationSec = Math.ceil(this.timer.remainingMs / 1000);
    }
    this.lastTickSecondEmitted = null;
    this.emitChange('timer_add', true);
    return { ok: true };
  }

  // ===========================================================================
  // Questions & Media Playback
  // ===========================================================================

  public pushQuestion(questionId: string, armBuzzer = false): ActionResult {
    const q = this.questions.find((item) => item.id === questionId);
    if (!q) return { ok: false, error: 'Question not found' };

    this.activeQuestionId = q.id;
    this.answerRevealed = false;
    this.buzzQueue = [];
    this.firstBuzzHrTime = null;
    for (const team of this.teams) {
      team.lockedOut = false;
    }

    this.audiencePoll.active = false;
    this.audiencePoll.showChartOnDisplay = false;
    this.meetFriend.active = false;
    this.overlay = { type: 'none' };

    this.buzzerStatus = armBuzzer ? 'armed' : 'locked';

    const sec = Math.max(5, q.defaultTimerSeconds || 30);
    this.timer = {
      label: 'Question Timer',
      durationSec: sec,
      remainingMs: sec * 1000,
      running: false,
      mode: 'question',
    };
    this.lastTickSecondEmitted = null;

    this.mediaPlayback = {
      visible: Boolean(q.media),
      playing: false,
      muted: false,
      restartToken: 0,
    };

    this.emitChange('push_question', true);
    return { ok: true };
  }

  public revealAnswer(): ActionResult {
    if (!this.activeQuestionId) {
      return { ok: false, error: 'No active question to reveal' };
    }
    this.answerRevealed = true;
    this.buzzerStatus = 'locked';
    this.timer.running = false;
    this.overlay = {
      type: 'answer_reveal',
      timestamp: this.now(),
    };
    this.emitChange('reveal_answer', true);
    return { ok: true };
  }

  public clearQuestion(): ActionResult {
    this.activeQuestionId = null;
    this.answerRevealed = false;
    this.buzzQueue = [];
    this.firstBuzzHrTime = null;
    this.buzzerStatus = 'locked';
    this.timer.running = false;
    this.overlay = { type: 'none' };
    this.audiencePoll.active = false;
    this.audiencePoll.showChartOnDisplay = false;
    this.meetFriend.active = false;
    this.mediaPlayback = {
      visible: false,
      playing: false,
      muted: false,
      restartToken: 0,
    };
    this.emitChange('clear_question', true);
    return { ok: true };
  }

  public addQuestion(
    payload: Omit<Question, 'id'>
  ): ActionResult & { question?: Question } {
    if (!payload.questionText?.trim()) {
      return { ok: false, error: 'Question text is required' };
    }

    const bankQuestions = this.questions.filter((q) => q.bank === payload.bank);
    const maxOrder = bankQuestions.reduce(
      (max, q) => Math.max(max, q.order),
      0
    );

    const question: Question = {
      ...payload,
      id: `q-${payload.bank}-${crypto.randomBytes(4).toString('hex')}`,
      order: payload.order || maxOrder + 1,
      category: payload.category?.trim() || 'General',
      teamLabel: payload.teamLabel?.trim() || undefined,
      questionText: payload.questionText.trim(),
      questionMalayalam: payload.questionMalayalam?.trim() || undefined,
      options: {
        A: String(payload.options?.A ?? '').trim(),
        B: String(payload.options?.B ?? '').trim(),
        C: String(payload.options?.C ?? '').trim(),
        D: String(payload.options?.D ?? '').trim(),
      },
      optionsMalayalam: payload.optionsMalayalam
        ? {
            A: String(payload.optionsMalayalam.A ?? '').trim(),
            B: String(payload.optionsMalayalam.B ?? '').trim(),
            C: String(payload.optionsMalayalam.C ?? '').trim(),
            D: String(payload.optionsMalayalam.D ?? '').trim(),
          }
        : undefined,
      correctAnswer: payload.correctAnswer || 'A',
      answerText: payload.answerText?.trim() || undefined,
      cueNotes: String(payload.cueNotes ?? ''),
      hostNotes: String(payload.hostNotes ?? ''),
      pointsCorrect: Number(
        payload.pointsCorrect ?? this.settings.defaultPointsCorrect
      ),
      pointsWrong: Number(
        payload.pointsWrong ?? this.settings.defaultPointsWrong
      ),
      defaultTimerSeconds: Number(payload.defaultTimerSeconds ?? 30),
    };

    this.questions.push(question);
    this.emitChange('question_add', true);
    return { ok: true, question };
  }

  public updateQuestion(
    payload: Question
  ): ActionResult & { question?: Question } {
    const idx = this.questions.findIndex((q) => q.id === payload.id);
    if (idx === -1) return { ok: false, error: 'Question not found' };

    const updated: Question = {
      ...this.questions[idx],
      ...payload,
      options: {
        A: String(payload.options?.A ?? this.questions[idx].options.A),
        B: String(payload.options?.B ?? this.questions[idx].options.B),
        C: String(payload.options?.C ?? this.questions[idx].options.C),
        D: String(payload.options?.D ?? this.questions[idx].options.D),
      },
      optionsMalayalam: payload.optionsMalayalam
        ? {
            A: String(payload.optionsMalayalam.A ?? ''),
            B: String(payload.optionsMalayalam.B ?? ''),
            C: String(payload.optionsMalayalam.C ?? ''),
            D: String(payload.optionsMalayalam.D ?? ''),
          }
        : payload.optionsMalayalam === undefined
          ? this.questions[idx].optionsMalayalam
          : undefined,
    };
    this.questions[idx] = updated;
    this.emitChange('question_update', true);
    return { ok: true, question: updated };
  }

  public deleteQuestion(questionId: string): ActionResult {
    const before = this.questions.length;
    this.questions = this.questions.filter((q) => q.id !== questionId);
    if (this.questions.length === before) {
      return { ok: false, error: 'Question not found' };
    }
    if (this.activeQuestionId === questionId) {
      this.activeQuestionId = null;
      this.answerRevealed = false;
    }
    this.emitChange('question_delete', true);
    return { ok: true };
  }

  public reorderQuestions(bank: QuestionBank, orderedIds: string[]): ActionResult {
    const orderMap = new Map<string, number>();
    orderedIds.forEach((id, idx) => orderMap.set(id, idx + 1));

    let nextExtra = orderedIds.length + 1;
    for (const q of this.questions) {
      if (q.bank === bank) {
        const mapped = orderMap.get(q.id);
        q.order = mapped !== undefined ? mapped : nextExtra++;
      }
    }

    this.questions.sort((a, b) => {
      if (a.bank !== b.bank) return a.bank.localeCompare(b.bank);
      return a.order - b.order;
    });

    this.emitChange('question_reorder', true);
    return { ok: true };
  }

  public controlMedia(
    payload: Partial<Pick<MediaPlaybackState, 'visible' | 'playing' | 'muted'>> & {
      restart?: boolean;
    }
  ): ActionResult {
    if (payload.visible !== undefined) {
      this.mediaPlayback.visible = Boolean(payload.visible);
    }
    if (payload.playing !== undefined) {
      this.mediaPlayback.playing = Boolean(payload.playing);
    }
    if (payload.muted !== undefined) {
      this.mediaPlayback.muted = Boolean(payload.muted);
    }
    if (payload.restart) {
      this.mediaPlayback.restartToken += 1;
      this.mediaPlayback.playing = true;
      this.mediaPlayback.visible = true;
    }
    this.emitChange('media_control', true);
    return { ok: true };
  }

  // ===========================================================================
  // SFX, Settings, Sample Data & Show Reset
  // ===========================================================================

  public triggerSfx(cue: SfxCue): ActionResult {
    this.emitSfx(cue);
    return { ok: true };
  }

  public updateSettings(partial: Partial<ShowSettings>): ActionResult {
    this.settings = {
      ...this.settings,
      ...partial,
    };
    this.emitChange('update_settings', true);
    return { ok: true };
  }

  public verifyAdminPassword(password: string): boolean {
    return password === this.settings.adminPassword;
  }

  public loadSampleData(): ActionResult {
    this.questions = createSampleQuestions();
    this.activeQuestionId = null;
    this.answerRevealed = false;
    this.buzzQueue = [];
    this.firstBuzzHrTime = null;
    this.buzzerStatus = 'locked';
    this.overlay = { type: 'none' };
    this.emitChange('load_sample_data', true);
    return { ok: true };
  }

  public resetShow(options?: {
    resetScores?: boolean;
    resetLifelines?: boolean;
    clearDevices?: boolean;
  }): ActionResult {
    const resetScores = options?.resetScores ?? true;
    const resetLifelines = options?.resetLifelines ?? true;
    const clearDevices = options?.clearDevices ?? false;

    this.pushUndoSnapshot();

    for (const team of this.teams) {
      if (resetScores) team.score = 0;
      team.lockedOut = false;
      if (resetLifelines) {
        team.lifelines = {
          audience_poll: 'available',
          meet_a_friend: 'available',
        };
      }
      if (clearDevices) {
        for (const d of team.connectedDevices) {
          if (d.socketId) {
            this.callbacks.onDeviceKicked?.(
              d.socketId,
              'Show has been reset by Quizmaster'
            );
          }
        }
        team.connectedDevices = [];
      }
    }

    this.roundMode = 'standby';
    this.buzzerStatus = 'locked';
    this.hotSeatTeamId = this.teams[0]?.id ?? null;
    this.activeQuestionId = null;
    this.answerRevealed = false;
    this.buzzQueue = [];
    this.firstBuzzHrTime = null;
    this.audiencePoll = {
      active: false,
      teamId: null,
      percentages: { A: 0, B: 0, C: 0, D: 0 },
      showChartOnDisplay: false,
    };
    this.meetFriend = { active: false, teamId: null };
    this.overlay = { type: 'none' };
    this.falseStartAlerts = [];
    this.lifelineRequests = [];
    this.timer.running = false;

    this.emitChange('reset_show', true);
    return { ok: true };
  }
}
