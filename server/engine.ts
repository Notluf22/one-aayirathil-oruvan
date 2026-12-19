import {
  AdminCommand,
  BuzzEntry,
  CommandResult,
  Device,
  LifelineId,
  Phase,
  PublicQuestion,
  PublicState,
  Question,
  Settings,
  SfxCue,
  ShowState,
  Team,
  TimerKind,
  OPTION_KEYS,
  Bank,
} from '../shared/types.js';
import { createDefaultSettings, createDefaultTeams, createSeedQuestions } from '../shared/seed.js';

const PHASE_BANK: Partial<Record<Phase, Bank>> = {
  bomb: 'bomb',
  tiebreak: 'tiebreak',
  paper: 'paper',
  lifeline: 'lifeline',
  buzzer: 'buzzer',
};

export const LOGO_CLIP = { id: 'logo-animation', name: 'Logo animation', url: '/logo-animation.mp4', type: 'video' as const };
/** built into the app (files in client/public/show-media); always present, cannot be deleted */
export const LAUNCH_CLIP = { id: 'launch', name: 'Launch / title reveal', url: '/show-media/launch.mp4', type: 'video' as const };
export const JY_CLIP = { id: 'jy-logo', name: 'Jesus Youth logo animation', url: '/show-media/jy-logo-animation.mp4', type: 'video' as const };
export const BUILTIN_CLIPS = [LAUNCH_CLIP, LOGO_CLIP, JY_CLIP];

export const TEAM_COLORS = ['#F5B82E', '#2E8BFF', '#10B981', '#EF4444', '#A855F7', '#F97316'];

export function createInitialState(overrides: Partial<Settings> = {}): ShowState {
  return {
    phase: 'standby',
    questions: createSeedQuestions(),
    currentQuestionId: null,
    stage: 'hidden',
    lockedOption: null,
    hotSeatTeamId: null,
    floor: { startCount: 0, remaining: 0, history: [] },
    qualifiers: [],
    teams: createDefaultTeams(),
    devices: [],
    timer: null,
    buzzer: { status: 'locked', armedAt: null, queue: [], activeIndex: 0 },
    poll: { showChart: false, pct: { A: 0, B: 0, C: 0, D: 0 } },
    overlay: 'none',
    settings: { ...createDefaultSettings(), ...overrides },
    log: [],
    scoreUndo: [],
    media: { playing: false, restart: 0 },
    hostMessages: [],
    clips: [...BUILTIN_CLIPS],
    playingClip: null,
  };
}

export interface EngineHooks {
  onChange?: () => void;
  onSfx?: (cue: SfxCue) => void;
  onKick?: (deviceId: string) => void;
  now?: () => number;
}

export class GameEngine {
  state: ShowState;
  private hooks: EngineHooks;
  private timerHandle: ReturnType<typeof setTimeout> | null = null;

  constructor(state: ShowState, hooks: EngineHooks = {}) {
    this.state = state;
    this.hooks = hooks;
    // devices never survive a restart
    this.state.devices = [];
    // a running timer cannot survive a restart either: freeze it
    if (this.state.timer?.running) {
      this.state.timer = { ...this.state.timer, running: false, endsAt: null };
    }
  }

  private now() {
    return this.hooks.now ? this.hooks.now() : Date.now();
  }

  private changed() {
    this.hooks.onChange?.();
  }

  private sfx(cue: SfxCue) {
    this.hooks.onSfx?.(cue);
  }

  private log(text: string) {
    this.state.log.unshift({ at: this.now(), text });
    if (this.state.log.length > 200) this.state.log.length = 200;
  }

  // ---------------------------------------------------------------- helpers

  currentQuestion(): Question | null {
    return this.state.questions.find((q) => q.id === this.state.currentQuestionId) ?? null;
  }

  bankQuestions(bank: Bank): Question[] {
    return this.state.questions.filter((q) => q.bank === bank).sort((a, b) => a.order - b.order);
  }

  team(id: number | null | undefined): Team | undefined {
    return this.state.teams.find((t) => t.id === id);
  }

  private snapshotScores() {
    this.state.scoreUndo.push(this.state.teams.map((t) => ({ id: t.id, score: t.score })));
    if (this.state.scoreUndo.length > 50) this.state.scoreUndo.shift();
  }

  private addScore(teamId: number, delta: number) {
    const t = this.team(teamId);
    if (!t) return;
    this.snapshotScores();
    t.score += delta;
    this.log(`${t.name} ${delta >= 0 ? '+' : ''}${delta} → ${t.score}`);
  }

  private defaultTimerFor(kind: TimerKind): number {
    const s = this.state.settings;
    const q = this.currentQuestion();
    switch (kind) {
      case 'poll':
        return s.pollSec;
      case 'friend':
        return s.friendSec;
      case 'answer':
        return s.answerTimerSec;
      case 'paper':
        return q?.timerSec || s.paperTimerSec;
      default:
        if (q?.timerSec) return q.timerSec;
        if (this.state.phase === 'bomb') return s.bombTimerSec;
        if (this.state.phase === 'lifeline') return s.lifelineTimerSec;
        return s.bombTimerSec;
    }
  }

  private scheduleTimerEnd() {
    if (this.timerHandle) clearTimeout(this.timerHandle);
    this.timerHandle = null;
    const t = this.state.timer;
    if (!t || !t.running || t.endsAt === null) return;
    const ms = Math.max(0, t.endsAt - this.now());
    this.timerHandle = setTimeout(() => this.onTimerEnd(), ms);
  }

  onTimerEnd() {
    const t = this.state.timer;
    if (!t || !t.running) return;
    t.running = false;
    t.remainingMs = 0;
    t.endsAt = null;
    const floor = this.state.phase === 'bomb' || this.state.phase === 'tiebreak';
    this.sfx(floor && t.kind === 'question' ? 'boom' : 'wrong');
    if (floor && t.kind === 'question' && this.state.settings.autoRevealFloor && this.currentQuestion() && this.state.stage !== 'revealed') {
      this.state.stage = 'revealed';
      this.log('Time up — answer revealed');
      setTimeout(() => this.sfx('reveal'), 1200);
    }
    this.changed();
  }

  startTimer(kind: TimerKind, seconds?: number) {
    const existing = this.state.timer;
    // resume a paused timer of the same kind if no explicit duration given
    if (existing && existing.kind === kind && !existing.running && existing.remainingMs > 0 && seconds === undefined) {
      existing.running = true;
      existing.endsAt = this.now() + existing.remainingMs;
    } else {
      const ms = Math.round((seconds ?? this.defaultTimerFor(kind)) * 1000);
      this.state.timer = { kind, durationMs: ms, remainingMs: ms, endsAt: this.now() + ms, running: true };
    }
    this.scheduleTimerEnd();
  }

  private pauseTimer() {
    const t = this.state.timer;
    if (!t || !t.running || t.endsAt === null) return;
    t.remainingMs = Math.max(0, t.endsAt - this.now());
    t.endsAt = null;
    t.running = false;
    this.scheduleTimerEnd();
  }

  private clearTimer() {
    this.state.timer = null;
    this.scheduleTimerEnd();
  }

  private resetBuzzerState() {
    this.state.buzzer = { status: 'locked', armedAt: null, queue: [], activeIndex: 0 };
    this.state.teams.forEach((t) => (t.lockedOut = false));
  }

  /** a running lifeline is finished: Audience Poll / Meet a Friend can never come back */
  private finishActiveLifelines() {
    this.state.teams.forEach((x) =>
      (Object.keys(x.lifelines) as LifelineId[]).forEach((k) => {
        if (x.lifelines[k] === 'active') x.lifelines[k] = 'used';
      }),
    );
  }

  private activeBuzz(): BuzzEntry | undefined {
    return this.state.buzzer.queue[this.state.buzzer.activeIndex];
  }

  /** Team to score in current context: active buzzer team or hot seat team. */
  private contextTeamId(explicit?: number): number | null {
    if (explicit !== undefined) return explicit;
    if (this.state.phase === 'buzzer') return this.activeBuzz()?.teamId ?? null;
    return this.state.hotSeatTeamId;
  }

  // ---------------------------------------------------------------- public views

  publicState(): PublicState {
    const s = this.state;
    const q = this.currentQuestion();
    let pq: PublicQuestion | null = null;
    if (q) {
      const showText = s.stage === 'full' || s.stage === 'revealed';
      const showOptions = s.stage !== 'hidden';
      const revealed = s.stage === 'revealed';
      const ml = s.settings.showMalayalam;
      pq = {
        id: q.id,
        bank: q.bank,
        label: q.label,
        text: showText ? q.text : null,
        textMl: showText && ml ? (q.textMl ?? null) : null,
        options: showOptions ? (q.options ?? null) : null,
        optionsMl: showOptions && ml ? (q.optionsMl ?? null) : null,
        optionImages: showOptions ? (q.optionImages ?? null) : null,
        answer: revealed ? (q.answer ?? null) : null,
        answerText: revealed ? (q.answerText ?? null) : null,
        media: showText ? (q.media ?? null) : null,
        openEnded: !q.options,
      };
    }
    const bankQs = q ? this.bankQuestions(q.bank) : [];
    return {
      phase: s.phase,
      title: s.settings.title,
      question: pq,
      stage: s.stage,
      lockedOption: s.lockedOption ?? null,
      questionNumber: q ? bankQs.findIndex((x) => x.id === q.id) + 1 : 0,
      questionTotal: bankQs.length,
      hotSeatTeamId: s.hotSeatTeamId,
      floor: s.floor,
      qualifiers: s.qualifiers,
      // team PINs never go to phones or the stage screen
      teams: s.teams.map(({ pin: _pin, ...t }) => ({ ...t, pin: '' })),
      devices: s.devices,
      timer: s.timer,
      buzzer: s.buzzer,
      poll: s.poll,
      overlay: s.overlay,
      showQuestionOnPlay: s.settings.showQuestionOnPlay,
      media: s.media,
      showMalayalam: s.settings.showMalayalam,
      sounds: s.settings.sounds ?? {},
      playingClip: (() => {
        const c = s.playingClip && s.clips.find((x) => x.id === s.playingClip!.id);
        return c ? { ...c, nonce: s.playingClip!.nonce } : null;
      })(),
      serverNow: this.now(),
    };
  }

  // ---------------------------------------------------------------- players

  join(deviceId: string, teamId: number, playerName: string, pin: string): CommandResult {
    const team = this.team(teamId);
    if (!team) return { ok: false, error: 'Unknown team' };
    if (pin !== team.pin) return { ok: false, error: `Wrong PIN for ${team.name}` };
    const existing = this.state.devices.find((d) => d.deviceId === deviceId);
    let onTeam = this.state.devices.filter((d) => d.teamId === teamId && d.deviceId !== deviceId);
    if (onTeam.length >= 2) {
      // a phone that dropped off (closed browser, new phone) gives its slot to the new one
      const stale = onTeam.find((d) => !d.connected);
      if (stale) this.state.devices = this.state.devices.filter((d) => d !== stale);
      onTeam = this.state.devices.filter((d) => d.teamId === teamId && d.deviceId !== deviceId);
    }
    if (onTeam.length >= 2) return { ok: false, error: `${team.name} already has 2 phones connected` };
    const name = playerName.trim().slice(0, 40) || 'Player';
    if (existing) {
      existing.teamId = teamId;
      existing.playerName = name;
      existing.connected = true;
    } else {
      this.state.devices.push({ deviceId, teamId, playerName: name, connected: true });
    }
    this.log(`${name} joined ${team.name}`);
    this.changed();
    return { ok: true };
  }

  setConnected(deviceId: string, connected: boolean) {
    const d = this.state.devices.find((x) => x.deviceId === deviceId);
    if (d && d.connected !== connected) {
      d.connected = connected;
      this.changed();
    }
  }

  device(deviceId: string): Device | undefined {
    return this.state.devices.find((d) => d.deviceId === deviceId);
  }

  buzz(deviceId: string): CommandResult {
    const d = this.device(deviceId);
    if (!d) return { ok: false, error: 'Not joined' };
    const b = this.state.buzzer;
    if (this.state.phase !== 'buzzer') return { ok: false, error: 'Not buzzer round' };
    if (b.status === 'locked' || b.armedAt === null) return { ok: false, error: 'Buzzer locked' };
    const team = this.team(d.teamId);
    if (!team || team.lockedOut) return { ok: false, error: 'Locked out' };
    if (b.queue.some((e) => e.teamId === d.teamId)) return { ok: false, error: 'Already buzzed' };
    const entry: BuzzEntry = { teamId: d.teamId, playerName: d.playerName, deltaMs: this.now() - b.armedAt, passed: false };
    b.queue.push(entry);
    if (b.status === 'armed') {
      b.status = 'buzzed';
      b.activeIndex = b.queue.length - 1;
      this.state.overlay = 'buzz';
      if (this.state.settings.answerTimerSec > 0) this.startTimer('answer');
      else this.clearTimer();
      this.sfx('buzz');
      this.log(`${team.name} buzzed (${d.playerName})`);
    }
    this.changed();
    return { ok: true };
  }

  requestLifeline(deviceId: string, lifeline: LifelineId): CommandResult {
    const d = this.device(deviceId);
    if (!d) return { ok: false, error: 'Not joined' };
    if (this.state.phase !== 'lifeline') return { ok: false, error: 'Lifelines only in Lifeline Round' };
    if (this.state.hotSeatTeamId !== d.teamId) return { ok: false, error: 'Only the hot seat team can use a lifeline' };
    const team = this.team(d.teamId)!;
    if (team.lifelines[lifeline] !== 'available') return { ok: false, error: 'Lifeline not available' };
    team.lifelines[lifeline] = 'requested';
    this.log(`${team.name} requested ${lifeline === 'poll' ? 'Audience Poll' : 'Meet a Friend'}`);
    this.sfx('lifeline');
    this.changed();
    return { ok: true };
  }

  // ---------------------------------------------------------------- admin

  command(cmd: AdminCommand): CommandResult {
    const r = this.apply(cmd);
    if (r.ok) this.changed();
    return r;
  }

  private apply(cmd: AdminCommand): CommandResult {
    const s = this.state;
    switch (cmd.type) {
      case 'setPhase': {
        s.phase = cmd.phase;
        s.currentQuestionId = null;
        s.stage = 'hidden';
        s.overlay = cmd.phase === 'results' ? 'podium' : 'none';
        this.clearTimer();
        this.resetBuzzerState();
        if (cmd.phase !== 'lifeline') s.hotSeatTeamId = null;
        s.lockedOption = null;
        s.markedQuestionId = null;
        s.media = { playing: false, restart: s.media.restart + 1 };
        this.finishActiveLifelines();
        this.log(`Phase → ${cmd.phase}`);
        this.sfx('whoosh');
        return { ok: true };
      }
      case 'pushQuestion': {
        const q = s.questions.find((x) => x.id === cmd.questionId);
        if (!q) return { ok: false, error: 'Question not found' };
        s.currentQuestionId = q.id;
        s.stage = 'hidden';
        s.lockedOption = null;
        s.media = { playing: false, restart: s.media.restart + 1 };
        s.overlay = 'none';
        s.poll = { showChart: false, pct: { A: 0, B: 0, C: 0, D: 0 } };
        s.markedQuestionId = null;
        this.finishActiveLifelines();
        this.clearTimer();
        this.resetBuzzerState();
        // lifeline round: a "Team 3 • Q2" label puts that team on the hot seat, however the question was picked
        if (s.phase === 'lifeline') {
          const m = q.label.match(/team\s*(\d+)/i);
          const byLabel = m ? this.team(Number(m[1])) : undefined;
          if (byLabel) s.hotSeatTeamId = byLabel.id;
        }
        this.log(`Pushed ${q.label}`);
        return { ok: true };
      }
      case 'nextQuestion': {
        const bank = PHASE_BANK[s.phase];
        if (!bank) return { ok: false, error: 'No questions in this phase' };
        const list = this.bankQuestions(bank);
        const idx = list.findIndex((q) => q.id === s.currentQuestionId);
        const next = list[idx + 1];
        if (!next) return { ok: false, error: 'No more questions in this round' };
        const r = this.apply({ type: 'pushQuestion', questionId: next.id });
        // lifeline round: hot seat rotates through teams in order
        if (r.ok && s.phase === 'lifeline' && s.teams.length) {
          // "Team 3 • Q2" labels pick the hot seat; otherwise rotate in order
          const m = next.label.match(/team\s*(\d+)/i);
          const byLabel = m ? this.team(Number(m[1])) : undefined;
          s.hotSeatTeamId = byLabel ? byLabel.id : s.teams[(idx + 1) % s.teams.length].id;
        }
        return r;
      }
      case 'setStage': {
        if (!this.currentQuestion()) return { ok: false, error: 'No question on screen' };
        const prev = s.stage;
        s.stage = cmd.stage;
        if (cmd.stage === 'revealed' && prev !== 'revealed') {
          this.pauseTimer();
          this.sfx('reveal');
          // the answer must be visible: close any overlay covering the question (buzz card, lifelines, scores)
          if (s.overlay === 'poll' || s.overlay === 'friend' || s.overlay === 'buzz' || s.overlay === 'scores') s.overlay = 'none';
          this.finishActiveLifelines();
          if (s.phase === 'buzzer') s.buzzer.status = 'locked';
        } else if (cmd.stage === 'full' || cmd.stage === 'options') {
          this.sfx('question');
          // media never auto-plays: it is cued to the start and waits for ▶ Play
          if (prev === 'hidden') s.media = { playing: false, restart: s.media.restart + 1 };
        }
        return { ok: true };
      }
      case 'lockOption':
        if (!this.currentQuestion()?.options) return { ok: false, error: 'No multiple-choice question on screen' };
        if (s.stage === 'revealed') return { ok: false, error: 'Answer already revealed' };
        s.lockedOption = cmd.option;
        if (cmd.option) this.sfx('lifeline');
        return { ok: true };
      case 'hostMessage': {
        const text = cmd.text.trim().slice(0, 300);
        if (!text) return { ok: false, error: 'Empty message' };
        s.hostMessages.unshift({ id: `m${this.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, text, at: this.now(), seen: false, from: cmd.from === 'host' ? 'host' : 'admin' });
        s.hostMessages = s.hostMessages.slice(0, 100);
        return { ok: true };
      }
      case 'addClip': {
        if (!cmd.url) return { ok: false, error: 'No file' };
        s.clips.push({ id: `c${this.now().toString(36)}`, name: cmd.name.slice(0, 60) || 'Clip', url: cmd.url, type: cmd.clipType });
        return { ok: true };
      }
      case 'deleteClip':
        if (BUILTIN_CLIPS.some((c) => c.id === cmd.id)) return { ok: false, error: 'Built-in clips cannot be deleted' };
        s.clips = s.clips.filter((c) => c.id !== cmd.id);
        if (s.playingClip?.id === cmd.id) s.playingClip = null;
        return { ok: true };
      case 'playClip':
        if (!s.clips.some((c) => c.id === cmd.id)) return { ok: false, error: 'Clip not found' };
        s.playingClip = { id: cmd.id, nonce: this.now() };
        return { ok: true };
      case 'stopClip':
        s.playingClip = null;
        return { ok: true };
      case 'hostSeen': {
        const m = s.hostMessages.find((x) => x.id === cmd.id);
        if (m) m.seen = true;
        return { ok: true };
      }
      case 'clearQuestion':
        s.lockedOption = null;
        s.currentQuestionId = null;
        s.stage = 'hidden';
        s.overlay = 'none';
        this.clearTimer();
        return { ok: true };
      case 'timerStart': {
        const kind = cmd.kind ?? s.timer?.kind ?? (s.phase === 'paper' ? 'paper' : 'question');
        // onstage rounds have no question clock (a stray Space press must not start one and buzz at 0)
        if (kind === 'question' && (s.phase === 'lifeline' || s.phase === 'buzzer')) return { ok: false, error: 'No question timer in onstage rounds' };
        this.startTimer(kind, cmd.seconds);
        return { ok: true };
      }
      case 'timerPause':
        this.pauseTimer();
        return { ok: true };
      case 'timerReset': {
        const kind = s.timer?.kind ?? 'question';
        const ms = s.timer?.durationMs ?? this.defaultTimerFor(kind) * 1000;
        this.state.timer = { kind, durationMs: ms, remainingMs: ms, endsAt: null, running: false };
        this.scheduleTimerEnd();
        return { ok: true };
      }
      case 'timerClear':
        this.clearTimer();
        return { ok: true };

      // ---- floor
      case 'setFloorStart': {
        const n = Math.max(0, Math.floor(cmd.count));
        s.floor = { startCount: n, remaining: n, history: [] };
        this.log(`Floor start count ${n}`);
        return { ok: true };
      }
      case 'recordFloor': {
        const after = Math.max(0, Math.floor(cmd.remaining));
        const before = s.floor.remaining;
        s.floor.history.push({ questionId: s.currentQuestionId ?? '', before, after });
        s.floor.remaining = after;
        s.overlay = 'elimination';
        this.log(`Floor: ${before} → ${after} (${before - after} out)`);
        this.sfx(before - after > 0 ? 'boom' : 'correct');
        return { ok: true };
      }
      case 'undoFloor': {
        const last = s.floor.history.pop();
        if (!last) return { ok: false, error: 'Nothing to undo' };
        s.floor.remaining = last.before;
        return { ok: true };
      }
      case 'setQualifiers': {
        s.qualifiers = cmd.names.map((n) => n.trim()).filter(Boolean).slice(0, s.settings.qualifierCount);
        this.log(`Qualifiers set (${s.qualifiers.length})`);
        return { ok: true };
      }
      case 'formTeams': {
        const q = s.qualifiers;
        if (q.length < 2) return { ok: false, error: 'Enter qualifiers first' };
        s.teams.forEach((t, i) => {
          t.players = [q[i * 2] ?? '', q[i * 2 + 1] ?? ''];
        });
        this.log('Teams formed from qualifiers');
        return { ok: true };
      }

      // ---- teams & scoring
      case 'updateTeam': {
        const t = this.team(cmd.teamId);
        if (!t) return { ok: false, error: 'Unknown team' };
        if (cmd.name !== undefined) t.name = cmd.name.slice(0, 40);
        if (cmd.color !== undefined) t.color = cmd.color;
        if (cmd.players !== undefined) t.players = [cmd.players[0] ?? '', cmd.players[1] ?? ''];
        if (cmd.pin !== undefined) {
          if (!/^\d{4}$/.test(cmd.pin)) return { ok: false, error: 'Team PIN must be 4 digits' };
          t.pin = cmd.pin;
        }
        return { ok: true };
      }
      case 'setHotSeat':
        s.hotSeatTeamId = cmd.teamId;
        return { ok: true };
      case 'score': {
        const d = Math.round(Number(cmd.delta));
        if (!Number.isFinite(d) || d === 0) return { ok: false, error: 'Enter the points to add' };
        if (!this.team(cmd.teamId)) return { ok: false, error: 'Unknown team' };
        this.addScore(cmd.teamId, d);
        return { ok: true };
      }
      case 'setScore': {
        const t = this.team(cmd.teamId);
        const v = Math.round(Number(cmd.score));
        if (!t) return { ok: false, error: 'Unknown team' };
        if (!Number.isFinite(v)) return { ok: false, error: 'Enter a number' };
        this.snapshotScores();
        t.score = v;
        this.log(`${t.name} score set to ${v}`);
        return { ok: true };
      }
      case 'markCorrect': {
        const guard = this.markGuard();
        if (guard) return guard;
        const id = this.contextTeamId(cmd.teamId);
        if (id === null) return { ok: false, error: 'No team in play' };
        const pts = s.phase === 'buzzer' ? s.settings.buzzerCorrect : s.settings.lifelineCorrect;
        this.rememberMark(id, 'correct', pts);
        this.addScore(id, pts);
        if (s.phase === 'buzzer') {
          s.buzzer.status = 'locked';
          s.overlay = 'none';
        }
        if (s.phase !== 'buzzer') s.markedQuestionId = s.currentQuestionId;
        this.pauseTimer();
        // no sound on ✓ (organisers asked for silent marking)
        return { ok: true };
      }
      case 'markWrong': {
        const guard = this.markGuard();
        if (guard) return guard;
        const id = this.contextTeamId(cmd.teamId);
        if (id === null) return { ok: false, error: 'No team in play' };
        const pts = s.phase === 'buzzer' ? s.settings.buzzerWrong : s.settings.lifelineWrong;
        this.rememberMark(id, 'wrong', pts);
        this.addScore(id, pts); // always snapshot, so Undo reverts exactly this mark
        // no sound on ✗ (organisers asked for silent marking)
        if (s.phase === 'buzzer') {
          const t = this.team(id);
          if (t) t.lockedOut = true;
          const cur = this.activeBuzz();
          if (cur) cur.passed = true;
          this.passToNext();
        } else {
          s.markedQuestionId = s.currentQuestionId;
          this.pauseTimer();
        }
        return { ok: true };
      }
      case 'correctMark': {
        const m = s.lastMark;
        if (!m) return { ok: false, error: 'Nothing to correct' };
        if (m.questionId !== s.currentQuestionId) return { ok: false, error: 'That mark was on an earlier question: fix the score with the +/− buttons' };
        m.before.teams.forEach(({ id, score, lockedOut }) => {
          const t = this.team(id);
          if (t) {
            t.score = score;
            t.lockedOut = lockedOut;
          }
        });
        s.buzzer = m.before.buzzer;
        s.overlay = m.before.overlay;
        s.markedQuestionId = m.before.markedQuestionId;
        s.scoreUndo.length = Math.min(s.scoreUndo.length, m.before.scoreUndoLen);
        this.clearTimer();
        this.log(`Correction: took back ${m.result === 'correct' ? '✓' : '✗'} for ${this.team(m.teamId)?.name}`);
        s.lastMark = null;
        return { ok: true };
      }
      case 'undoScore': {
        const snap = s.scoreUndo.pop();
        if (!snap) return { ok: false, error: 'Nothing to undo' };
        snap.forEach(({ id, score }) => {
          const t = this.team(id);
          if (t) t.score = score;
        });
        s.markedQuestionId = null;
        s.lastMark = null;
        this.log('Score undo');
        return { ok: true };
      }
      case 'setLockout': {
        const t = this.team(cmd.teamId);
        if (!t) return { ok: false, error: 'Unknown team' };
        t.lockedOut = cmd.locked;
        return { ok: true };
      }

      // ---- lifelines
      case 'setLifeline': {
        const t = this.team(cmd.teamId);
        if (!t) return { ok: false, error: 'Unknown team' };
        t.lifelines[cmd.lifeline] = cmd.status;
        return { ok: true };
      }
      case 'startLifeline': {
        const t = this.team(cmd.teamId);
        if (!t) return { ok: false, error: 'Unknown team' };
        if (t.lifelines[cmd.lifeline] === 'used') return { ok: false, error: 'Lifeline already used' };
        // only one active lifeline at a time
        s.teams.forEach((x) =>
          (Object.keys(x.lifelines) as LifelineId[]).forEach((k) => {
            if (x.lifelines[k] === 'active') x.lifelines[k] = 'used';
          }),
        );
        t.lifelines[cmd.lifeline] = 'active';
        s.overlay = cmd.lifeline;
        if (cmd.lifeline === 'poll') s.poll = { showChart: false, pct: { A: 0, B: 0, C: 0, D: 0 } };
        // Audience Poll has no timer (hands are counted by eye); Meet a Friend keeps its clock
        if (cmd.lifeline === 'friend') this.startTimer(cmd.lifeline, undefined);
        else this.clearTimer();
        this.sfx('lifeline');
        this.log(`${t.name}: ${cmd.lifeline === 'poll' ? 'Audience Poll' : 'Meet a Friend'} started`);
        return { ok: true };
      }
      case 'endLifeline': {
        this.finishActiveLifelines();
        s.overlay = 'none';
        this.clearTimer();
        return { ok: true };
      }
      case 'setPoll': {
        if (cmd.pct) {
          OPTION_KEYS.forEach((k) => {
            const v = cmd.pct![k];
            if (typeof v === 'number') s.poll.pct[k] = Math.max(0, Math.min(100, Math.round(v)));
          });
        }
        if (cmd.showChart !== undefined) s.poll.showChart = cmd.showChart;
        return { ok: true };
      }

      // ---- buzzer
      case 'armBuzzer':
        if (s.phase !== 'buzzer') return { ok: false, error: 'Switch to Buzzer Round first' };
        if (s.stage === 'revealed') return { ok: false, error: 'Answer already revealed: push the next question first' };
        s.buzzer = { status: 'armed', armedAt: this.now(), queue: [], activeIndex: 0 };
        s.overlay = 'none';
        this.clearTimer();
        this.log('Buzzer armed');
        return { ok: true };
      case 'lockBuzzer':
        s.buzzer.status = 'locked';
        return { ok: true };
      case 'resetBuzzer':
        this.resetBuzzerState();
        s.overlay = 'none';
        this.clearTimer();
        return { ok: true };
      case 'passBuzzer': {
        const cur = this.activeBuzz();
        if (cur) {
          cur.passed = true;
          const t = this.team(cur.teamId);
          if (t) t.lockedOut = true;
        }
        this.passToNext();
        return { ok: true };
      }

      case 'setOverlay':
        s.overlay = cmd.overlay;
        if (cmd.overlay === 'podium') this.sfx('fanfare');
        return { ok: true };
      case 'kickDevice':
        s.devices = s.devices.filter((d) => d.deviceId !== cmd.deviceId);
        this.hooks.onKick?.(cmd.deviceId);
        return { ok: true };

      // ---- question bank
      case 'upsertQuestion': {
        const q = sanitizeQuestion(cmd.question);
        if (!q) return { ok: false, error: 'Invalid question' };
        const i = s.questions.findIndex((x) => x.id === q.id);
        if (i >= 0) s.questions[i] = q;
        else s.questions.push(q);
        return { ok: true };
      }
      case 'deleteQuestion':
        s.questions = s.questions.filter((q) => q.id !== cmd.questionId);
        if (s.currentQuestionId === cmd.questionId) {
          s.currentQuestionId = null;
          s.stage = 'hidden';
          s.lockedOption = null;
          this.clearTimer();
        }
        return { ok: true };
      case 'loadBuiltinQuestions':
        s.questions = createSeedQuestions();
        s.currentQuestionId = null;
        s.stage = 'hidden';
        s.lockedOption = null;
        this.clearTimer();
        this.log(`Loaded built-in questions (${s.questions.length})`);
        return { ok: true };
      case 'replaceQuestions': {
        const qs = cmd.questions.map(sanitizeQuestion).filter((q): q is Question => !!q);
        if (!qs.length) return { ok: false, error: 'No valid questions in import' };
        if (cmd.mode === 'replace') {
          s.questions = qs;
          s.currentQuestionId = null;
        } else {
          const ids = new Set(s.questions.map((q) => q.id));
          qs.forEach((q) => {
            if (ids.has(q.id)) q.id = `${q.id}-${Math.random().toString(36).slice(2, 6)}`;
            s.questions.push(q);
          });
        }
        this.log(`Imported ${qs.length} questions (${cmd.mode})`);
        return { ok: true };
      }
      case 'updateSettings': {
        const next = { ...s.settings, ...cmd.settings };
        if (!/^\d{4}$/.test(next.roomPin)) return { ok: false, error: 'Room PIN must be 4 digits' };
        if (!next.adminPassword) return { ok: false, error: 'Admin password required' };
        next.qualifierCount = Math.max(2, Math.min(24, Math.floor(next.qualifierCount)));
        s.settings = next;
        return { ok: true };
      }
      case 'media':
        if (cmd.action === 'restart') s.media = { playing: true, restart: s.media.restart + 1 };
        else s.media = { ...s.media, playing: cmd.action === 'play' };
        return { ok: true };
      case 'resetShow': {
        const fresh = createInitialState();
        fresh.questions = s.questions;
        fresh.settings = s.settings;
        fresh.teams = s.teams.map((t, i) => ({
          ...createDefaultTeams()[i],
          name: t.name,
          color: t.color,
          pin: t.pin,
          players: t.players,
        }));
        fresh.devices = s.devices;
        fresh.clips = s.clips;
        fresh.hostMessages = s.hostMessages;
        this.state = fresh;
        this.clearTimer();
        this.log('Show reset');
        return { ok: true };
      }
    }
  }

  private rememberMark(teamId: number, result: 'correct' | 'wrong', points: number) {
    const s = this.state;
    s.lastMark = {
      questionId: s.currentQuestionId,
      teamId,
      result,
      points,
      before: {
        teams: s.teams.map((t) => ({ id: t.id, score: t.score, lockedOut: t.lockedOut })),
        buzzer: JSON.parse(JSON.stringify(s.buzzer)),
        overlay: s.overlay,
        markedQuestionId: s.markedQuestionId ?? null,
        scoreUndoLen: s.scoreUndo.length,
      },
    };
  }

  /** refuse a second right/wrong for the same answer (double clicks, admin + host both pressing) */
  private markGuard(): CommandResult | null {
    const s = this.state;
    if (s.phase === 'buzzer') {
      if (s.buzzer.status !== 'buzzed' || !this.activeBuzz()) return { ok: false, error: 'No team is answering right now' };
      return null;
    }
    if (s.currentQuestionId && s.markedQuestionId === s.currentQuestionId) return { ok: false, error: 'Already marked for this question: press Correction to change it' };
    return null;
  }

  private passToNext() {
    const b = this.state.buzzer;
    const nextIdx = b.queue.findIndex((e, i) => i > b.activeIndex && !e.passed);
    if (nextIdx >= 0) {
      b.activeIndex = nextIdx;
      b.status = 'buzzed';
      this.state.overlay = 'buzz';
      if (this.state.settings.answerTimerSec > 0) this.startTimer('answer', 0 + this.state.settings.answerTimerSec);
      else this.clearTimer();
    } else {
      // nobody waiting: re-arm for remaining teams, keep original armedAt for fair deltas
      b.status = 'armed';
      this.state.overlay = 'none';
      this.clearTimer();
    }
  }
}

export function sanitizeQuestion(raw: unknown): Question | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' ? v : v === undefined || v === null ? '' : String(v));
  const text = str(r.text).trim();
  const bank = str(r.bank) as Bank;
  if (!text || !['bomb', 'tiebreak', 'paper', 'lifeline', 'buzzer', 'reserve'].includes(bank)) return null;
  const opts = r.options as Record<string, unknown> | undefined;
  const oiRaw = r.optionImages as Record<string, unknown> | undefined;
  const hasOpts = !!opts && OPTION_KEYS.every((k) => str(opts[k]).trim() !== '' || (!!oiRaw && typeof oiRaw[k] === 'string' && !!oiRaw[k]));
  const optsMl = r.optionsMl as Record<string, unknown> | undefined;
  const hasMl = !!optsMl && OPTION_KEYS.some((k) => str(optsMl[k]).trim() !== '');
  const answer = str(r.answer).toUpperCase();
  const media = r.media as Record<string, unknown> | undefined;
  return {
    id: str(r.id) || `q-${Math.random().toString(36).slice(2, 10)}`,
    bank,
    order: Number(r.order) || 0,
    label: str(r.label) || 'Question',
    text,
    textMl: str(r.textMl) || undefined,
    options: hasOpts ? { A: str(opts!.A), B: str(opts!.B), C: str(opts!.C), D: str(opts!.D) } : undefined,
    optionsMl: hasOpts && hasMl ? { A: str(optsMl!.A), B: str(optsMl!.B), C: str(optsMl!.C), D: str(optsMl!.D) } : undefined,
    optionImages: (() => {
      const oi = r.optionImages as Record<string, unknown> | undefined;
      if (!hasOpts || !oi) return undefined;
      const out: Partial<Record<string, string>> = {};
      OPTION_KEYS.forEach((k) => {
        if (typeof oi[k] === 'string' && oi[k]) out[k] = oi[k] as string;
      });
      return Object.keys(out).length ? out : undefined;
    })(),
    answer: hasOpts && OPTION_KEYS.includes(answer as never) ? (answer as Question['answer']) : undefined,
    answerText: str(r.answerText) || undefined,
    hostNotes: str(r.hostNotes) || undefined,
    cueNotes: str(r.cueNotes) || undefined,
    media:
      media && typeof media.url === 'string' && ['image', 'audio', 'video'].includes(str(media.type))
        ? { type: str(media.type) as 'image' | 'audio' | 'video', url: media.url }
        : undefined,
    afterClip: str(r.afterClip) || undefined,
    timerSec: Math.max(0, Number(r.timerSec) || 0),
  };
}
