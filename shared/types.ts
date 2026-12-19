// Shared types for server and client.

export type OptionKey = 'A' | 'B' | 'C' | 'D';
export const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

/** Show phases, in running order. */
export type Phase =
  | 'standby'
  | 'bomb' // Floor Round 1: Bomb in the Question (6 Qs)
  | 'tiebreak' // Floor tie-breaker (2 Qs, options shown before question)
  | 'paper' // Final floor tie-breaker on paper, first 12 qualify
  | 'lifeline' // Onstage: Lifeline Round (12 Qs, hot seat)
  | 'buzzer' // Onstage: Buzzer Round (4 Qs)
  | 'results';

export const PHASES: Phase[] = ['standby', 'bomb', 'tiebreak', 'paper', 'lifeline', 'buzzer', 'results'];

export const PHASE_LABELS: Record<Phase, string> = {
  standby: 'Standby',
  bomb: 'Bomb in the Question',
  tiebreak: 'Tie-Breaker',
  paper: 'Final Tie-Breaker',
  lifeline: 'Lifeline Round',
  buzzer: 'Buzzer Round',
  results: 'Grand Finale',
};

/** Question banks. `reserve` holds spare questions that can be swapped in. */
export type Bank = 'bomb' | 'tiebreak' | 'paper' | 'lifeline' | 'buzzer' | 'reserve';
export const BANKS: Bank[] = ['bomb', 'tiebreak', 'paper', 'lifeline', 'buzzer', 'reserve'];
export const BANK_LABELS: Record<Bank, string> = {
  bomb: 'Bomb in the Question',
  tiebreak: 'Tie-Breaker',
  paper: 'Paper Tie-Breaker',
  lifeline: 'Lifeline Round',
  buzzer: 'Buzzer Round',
  reserve: 'Reserve',
};

export interface Options {
  A: string;
  B: string;
  C: string;
  D: string;
}

export interface QuestionMedia {
  type: 'image' | 'audio' | 'video';
  url: string;
}

export interface Question {
  id: string;
  bank: Bank;
  order: number;
  label: string; // e.g. "Q1", "Team 3 · Set 2"
  text: string;
  textMl?: string;
  /** Omit for open-ended questions (buzzer round, paper round). */
  options?: Options;
  optionsMl?: Options;
  /** optional picture per option, e.g. four logos */
  optionImages?: Partial<Record<OptionKey, string>>;
  answer?: OptionKey;
  /** Open-ended answer, or explanation shown on reveal. */
  answerText?: string;
  hostNotes?: string;
  cueNotes?: string;
  media?: QuestionMedia;
  /** stage clip to play right after this question's answer is revealed (e.g. 'jy-logo') */
  afterClip?: string;
  timerSec: number;
}

/**
 * Stage of the question currently on screen.
 * hidden    → pushed but nothing shown yet
 * options   → only options visible (tie-breaker reveals options first)
 * full      → question + options visible
 * revealed  → correct answer shown
 */
export type QuestionStage = 'hidden' | 'options' | 'full' | 'revealed';

export type LifelineId = 'poll' | 'friend';
export type LifelineStatus = 'available' | 'requested' | 'active' | 'used';

export interface Team {
  id: number;
  name: string;
  color: string;
  players: [string, string];
  /** 4-digit login PIN for this team's phones */
  pin: string;
  score: number;
  lockedOut: boolean;
  lifelines: Record<LifelineId, LifelineStatus>;
}

export interface Device {
  deviceId: string;
  teamId: number;
  playerName: string;
  connected: boolean;
}

export type TimerKind = 'question' | 'answer' | 'poll' | 'friend' | 'paper';

export interface TimerState {
  kind: TimerKind;
  durationMs: number;
  /** epoch ms when it hits zero, when running */
  endsAt: number | null;
  /** remaining ms while paused / not started */
  remainingMs: number;
  running: boolean;
}

export type BuzzerStatus = 'locked' | 'armed' | 'buzzed';

export interface BuzzEntry {
  teamId: number;
  playerName: string;
  deltaMs: number; // ms since armed
  passed: boolean;
}

export interface BuzzerState {
  status: BuzzerStatus;
  armedAt: number | null;
  queue: BuzzEntry[];
  /** index into queue of the team currently answering */
  activeIndex: number;
}

export interface PollState {
  showChart: boolean;
  pct: Record<OptionKey, number>;
}

export type Overlay = 'none' | 'buzz' | 'poll' | 'friend' | 'elimination' | 'qualifiers' | 'podium' | 'scores';

export interface FloorRecord {
  questionId: string;
  before: number;
  after: number;
}

export interface FloorState {
  startCount: number;
  remaining: number;
  history: FloorRecord[];
}

export interface Settings {
  title: string;
  adminPassword: string;
  hostPin: string;
  roomPin: string;
  qualifierCount: number;
  bombTimerSec: number;
  tiebreakOptionsSec: number;
  paperTimerSec: number;
  lifelineTimerSec: number;
  pollSec: number;
  friendSec: number;
  answerTimerSec: number;
  lifelineCorrect: number;
  lifelineWrong: number;
  buzzerCorrect: number;
  buzzerWrong: number;
  showQuestionOnPlay: boolean;
  /** English + Malayalam on screens when true */
  showMalayalam: boolean;
  /** Uploaded audio that replaces a built-in sound cue */
  sounds?: Partial<Record<SfxCue, string>>;
  /** Floor rounds: reveal the answer automatically when the timer ends */
  autoRevealFloor: boolean;
  /** Google Sheet link used by 'Sync from Google Sheet' */
  sheetUrl: string;
  /** Tab name inside the Google Sheet that holds the app questions */
  sheetTab: string;
}

export interface LogEntry {
  at: number;
  text: string;
}

/** Full server state (admin/host only — contains answers). */
export interface ShowState {
  phase: Phase;
  questions: Question[];
  currentQuestionId: string | null;
  stage: QuestionStage;
  /** option the hot-seat team has locked in (highlighted on screen) */
  lockedOption: OptionKey | null;
  hotSeatTeamId: number | null;
  floor: FloorState;
  qualifiers: string[];
  teams: Team[];
  devices: Device[];
  timer: TimerState | null;
  buzzer: BuzzerState;
  poll: PollState;
  overlay: Overlay;
  settings: Settings;
  log: LogEntry[];
  /** snapshots of team scores for undo */
  scoreUndo: { id: number; score: number }[][];
  media: MediaControl;
  /** producer → host messages shown on /host */
  hostMessages: HostMessage[];
  /** stand-alone stage clips: logo animation, stings, images */
  clips: Clip[];
  playingClip: { id: string; nonce: number } | null;
  /** lifeline round: question already marked right/wrong (stops double-scoring on a double click) */
  markedQuestionId?: string | null;
  /** the last ✓/✗ (shown on the buttons) with what it changed, so Correction can put it back */
  lastMark?: LastMark | null;
}

export interface LastMark {
  questionId: string | null;
  teamId: number;
  result: 'correct' | 'wrong';
  points: number;
  before: { teams: { id: number; score: number; lockedOut: boolean }[]; buzzer: BuzzerState; overlay: Overlay; markedQuestionId: string | null; scoreUndoLen: number };
}

export interface Clip {
  id: string;
  name: string;
  url: string;
  type: 'image' | 'audio' | 'video';
}

export interface HostMessage {
  id: string;
  text: string;
  at: number;
  seen: boolean;
  from: 'admin' | 'host';
}

export interface MediaControl {
  playing: boolean;
  /** bumps to restart from the beginning */
  restart: number;
}

export interface PublicQuestion {
  id: string;
  bank: Bank;
  label: string;
  text: string | null; // null while hidden / options-only
  textMl: string | null;
  options: Options | null;
  optionsMl: Options | null;
  optionImages: Partial<Record<OptionKey, string>> | null;
  answer: OptionKey | null; // only after reveal
  answerText: string | null; // only after reveal
  media: QuestionMedia | null;
  openEnded: boolean;
}

/** Spoiler-free state for /display and /play. */
export interface PublicState {
  phase: Phase;
  title: string;
  question: PublicQuestion | null;
  stage: QuestionStage;
  lockedOption: OptionKey | null;
  questionNumber: number;
  questionTotal: number;
  hotSeatTeamId: number | null;
  floor: FloorState;
  qualifiers: string[];
  teams: Omit<Team, never>[];
  devices: Device[];
  timer: TimerState | null;
  buzzer: BuzzerState;
  poll: PollState;
  overlay: Overlay;
  showQuestionOnPlay: boolean;
  media: MediaControl;
  showMalayalam: boolean;
  sounds: Partial<Record<SfxCue, string>>;
  playingClip: (Clip & { nonce: number }) | null;
  serverNow: number;
}

/** Everything admin can ask the server to do. */
export type AdminCommand =
  | { type: 'setPhase'; phase: Phase }
  | { type: 'pushQuestion'; questionId: string }
  | { type: 'setStage'; stage: QuestionStage }
  | { type: 'clearQuestion' }
  | { type: 'lockOption'; option: OptionKey | null }
  | { type: 'hostMessage'; text: string; from?: 'admin' | 'host' }
  | { type: 'hostSeen'; id: string }
  | { type: 'addClip'; name: string; url: string; clipType: Clip['type'] }
  | { type: 'deleteClip'; id: string }
  | { type: 'playClip'; id: string }
  | { type: 'stopClip' }
  | { type: 'nextQuestion' }
  | { type: 'timerStart'; kind?: TimerKind; seconds?: number }
  | { type: 'timerPause' }
  | { type: 'timerReset' }
  | { type: 'timerClear' }
  | { type: 'setFloorStart'; count: number }
  | { type: 'recordFloor'; remaining: number }
  | { type: 'undoFloor' }
  | { type: 'setQualifiers'; names: string[] }
  | { type: 'formTeams' }
  | { type: 'updateTeam'; teamId: number; name?: string; color?: string; players?: [string, string]; pin?: string }
  | { type: 'setHotSeat'; teamId: number | null }
  | { type: 'score'; teamId: number; delta: number }
  /** set a team's score to an exact number (manual correction) */
  | { type: 'setScore'; teamId: number; score: number }
  | { type: 'markCorrect'; teamId?: number }
  | { type: 'markWrong'; teamId?: number }
  | { type: 'undoScore' }
  /** Correction: take back the last ✓/✗ exactly as if it never happened */
  | { type: 'correctMark' }
  | { type: 'setLockout'; teamId: number; locked: boolean }
  | { type: 'setLifeline'; teamId: number; lifeline: LifelineId; status: LifelineStatus }
  | { type: 'startLifeline'; teamId: number; lifeline: LifelineId }
  | { type: 'endLifeline' }
  | { type: 'setPoll'; pct?: Partial<Record<OptionKey, number>>; showChart?: boolean }
  | { type: 'armBuzzer' }
  | { type: 'lockBuzzer' }
  | { type: 'resetBuzzer' }
  | { type: 'passBuzzer' }
  | { type: 'setOverlay'; overlay: Overlay }
  | { type: 'kickDevice'; deviceId: string }
  | { type: 'upsertQuestion'; question: Question }
  | { type: 'deleteQuestion'; questionId: string }
  | { type: 'replaceQuestions'; questions: Question[]; mode: 'replace' | 'append' }
  /** reload the question bank that ships with the app (replaces every question) */
  | { type: 'loadBuiltinQuestions' }
  | { type: 'updateSettings'; settings: Partial<Settings> }
  | { type: 'media'; action: 'play' | 'pause' | 'restart' }
  | { type: 'resetShow' };

/** Commands the host tablet may send. */
export const HOST_COMMANDS: AdminCommand['type'][] = [
  'setPhase',
  'pushQuestion',
  'nextQuestion',
  'setStage',
  'clearQuestion',
  'lockOption',
  'hostSeen',
  'hostMessage',
  'playClip',
  'stopClip',
  'timerStart',
  'timerPause',
  'timerReset',
  'timerClear',
  'startLifeline',
  'setHotSeat',
  'endLifeline',
  'armBuzzer',
  'lockBuzzer',
  'resetBuzzer',
  'passBuzzer',
  'markCorrect',
  'markWrong',
  'correctMark',
  'setOverlay',
  'media',
];

export interface CommandResult {
  ok: boolean;
  error?: string;
}

export type Role = 'admin' | 'host';

export interface ServerToClient {
  'state:public': (s: PublicState) => void;
  'state:full': (s: ShowState) => void;
  'play:joined': (d: { teamId: number; deviceId: string }) => void;
  'play:kicked': () => void;
  sfx: (cue: SfxCue) => void;
}

export type SfxCue = 'question' | 'tick' | 'boom' | 'correct' | 'wrong' | 'buzz' | 'reveal' | 'lifeline' | 'fanfare' | 'whoosh';
export const SFX_CUES: SfxCue[] = ['question', 'reveal', 'correct', 'wrong', 'buzz', 'lifeline', 'boom', 'tick', 'fanfare', 'whoosh'];
export const SFX_LABELS: Record<SfxCue, string> = {
  question: 'Question appears',
  reveal: 'Answer reveal',
  correct: 'Correct',
  wrong: 'Wrong',
  buzz: 'Buzzer',
  lifeline: 'Lifeline / option locked',
  boom: 'Bomb (floor time up)',
  tick: 'Bomb tick (each second)',
  fanfare: 'Winner fanfare',
  whoosh: 'Phase change',
};
