export type RoundMode = 'standby' | 'lifeline' | 'buzzer' | 'results';

export type LifelineId = 'audience_poll' | 'meet_a_friend';

export type LifelineStatus = 'available' | 'active' | 'used';

export type QuestionBank = 'round1' | 'lifeline' | 'buzzer' | 'tiebreaker';

export type OptionKey = 'A' | 'B' | 'C' | 'D';

export type BuzzerStatus = 'locked' | 'armed' | 'buzzed';

export type TimerMode = 'question' | 'answer' | 'audience_poll' | 'meet_a_friend';

export type OverlayType = 'none' | 'buzz' | 'lifeline' | 'answer_reveal' | 'podium';

export type SfxCue =
  | 'buzzer'
  | 'correct'
  | 'wrong'
  | 'tick'
  | 'suspense_start'
  | 'suspense_stop'
  | 'lifeline'
  | 'fanfare';

export interface QuestionMedia {
  type: 'image' | 'audio' | 'video';
  url: string;
  filename: string;
}

export interface Question {
  id: string;
  bank: QuestionBank;
  order: number;
  category: string;
  teamLabel?: string;
  questionText: string;
  questionMalayalam?: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  optionsMalayalam?: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  correctAnswer: OptionKey;
  /** Open-ended answer text for no-option rounds (e.g., Buzzer Round) */
  answerText?: string;
  cueNotes: string;
  hostNotes: string;
  media?: QuestionMedia;
  pointsCorrect: number;
  pointsWrong: number;
  defaultTimerSeconds: number;
}

export interface PublicQuestion {
  id: string;
  bank: QuestionBank;
  order: number;
  category: string;
  teamLabel?: string;
  questionText: string;
  questionMalayalam?: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  optionsMalayalam?: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  /** Only populated once answerRevealed === true */
  correctAnswer?: OptionKey;
  /** Only populated once answerRevealed === true */
  answerText?: string;
  media?: QuestionMedia;
  pointsCorrect: number;
  pointsWrong: number;
  defaultTimerSeconds: number;
}

export interface ConnectedDevice {
  deviceId: string;
  socketId: string;
  teamId: number;
  playerName: string;
  connected: boolean;
  lastSeen: number;
  cooldownUntil: number;
}

export interface Team {
  id: number;
  name: string;
  zone: string;
  color: string;
  score: number;
  lockedOut: boolean;
  lifelines: {
    audience_poll: LifelineStatus;
    meet_a_friend: LifelineStatus;
  };
  connectedDevices: ConnectedDevice[];
}

export interface BuzzEntry {
  teamId: number;
  teamName: string;
  teamColor: string;
  playerName: string;
  deviceId: string;
  serverTimeMs: number;
  deltaMs: number;
  passed: boolean;
}

export interface FalseStartAlert {
  id: string;
  teamId: number;
  teamName: string;
  playerName: string;
  timestamp: number;
  cooldownUntil: number;
}

export interface LifelineRequest {
  id: string;
  teamId: number;
  teamName: string;
  playerName: string;
  lifelineId: LifelineId;
  timestamp: number;
  status: 'pending' | 'approved' | 'denied';
}

export interface TimerState {
  label: string;
  durationSec: number;
  remainingMs: number;
  running: boolean;
  mode: TimerMode;
}

export interface AudiencePollState {
  active: boolean;
  teamId: number | null;
  percentages: {
    A: number;
    B: number;
    C: number;
    D: number;
  };
  showChartOnDisplay: boolean;
}

export interface MeetFriendState {
  active: boolean;
  teamId: number | null;
}

export interface MediaPlaybackState {
  visible: boolean;
  playing: boolean;
  muted: boolean;
  restartToken: number;
}

export interface OverlayState {
  type: OverlayType;
  teamId?: number;
  teamName?: string;
  teamColor?: string;
  playerName?: string;
  lifelineId?: LifelineId;
  lifelineLabel?: string;
  timestamp?: number;
}

export interface ShowSettings {
  roomPin: string;
  adminPassword: string;
  showQuestionOnPlay: boolean;
  autoAnswerTimerSec: number;
  autoAnswerTimerEnabled: boolean;
  defaultPointsCorrect: number;
  defaultPointsWrong: number;
  showTitle: string;
}

export interface PublicGameState {
  roundMode: RoundMode;
  buzzerStatus: BuzzerStatus;
  hotSeatTeamId: number | null;
  teams: Team[];
  activeQuestion: PublicQuestion | null;
  answerRevealed: boolean;
  buzzQueue: BuzzEntry[];
  activeBuzzTeamId: number | null;
  timer: TimerState;
  audiencePoll: AudiencePollState;
  meetFriend: MeetFriendState;
  mediaPlayback: MediaPlaybackState;
  overlay: OverlayState;
  showTitle: string;
  showQuestionOnPlay: boolean;
  pendingLifelineRequest: {
    id: string;
    teamId: number;
    lifelineId: LifelineId;
  } | null;
  serverTimeMs: number;
  lastUpdated: number;
}

export interface AdminGameState extends PublicGameState {
  activeQuestionFull: Question | null;
  questions: Question[];
  undoCount: number;
  falseStartAlerts: FalseStartAlert[];
  lifelineRequests: LifelineRequest[];
  settings: ShowSettings;
}

export interface PersistedShowState {
  version: number;
  roundMode: RoundMode;
  buzzerStatus: BuzzerStatus;
  hotSeatTeamId: number | null;
  teams: Team[];
  questions: Question[];
  activeQuestionId: string | null;
  answerRevealed: boolean;
  buzzQueue: BuzzEntry[];
  timer: TimerState;
  audiencePoll: AudiencePollState;
  meetFriend: MeetFriendState;
  mediaPlayback: MediaPlaybackState;
  overlay: OverlayState;
  falseStartAlerts: FalseStartAlert[];
  lifelineRequests: LifelineRequest[];
  settings: ShowSettings;
  lastUpdated: number;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export interface JoinTeamPayload {
  teamId: number;
  roomPin: string;
  playerName: string;
  deviceId: string;
}

export interface JoinTeamResult extends ActionResult {
  teamId?: number;
  deviceId?: string;
  playerName?: string;
  state?: PublicGameState;
}

export interface BuzzResult extends ActionResult {
  falseStart?: boolean;
  cooldownUntil?: number;
  position?: number;
  deltaMs?: number;
}

export interface NetworkInfoResponse {
  port: number;
  primaryUrl: string;
  playUrl: string;
  displayUrl: string;
  adminUrl: string;
  lanAddresses: string[];
  playQrDataUrl: string;
}

export interface ClientToServerEvents {
  // Public & Player events
  'display:join': (
    ack?: (res: { ok: boolean; state?: PublicGameState; error?: string }) => void
  ) => void;
  'play:join': (
    payload: JoinTeamPayload,
    ack?: (res: JoinTeamResult) => void
  ) => void;
  'play:leave': (ack?: (res: ActionResult) => void) => void;
  'play:buzz': (
    payload: { deviceId: string; clientTimeMs?: number },
    ack?: (res: BuzzResult) => void
  ) => void;
  'play:lifeline_request': (
    payload: { deviceId: string; lifelineId: LifelineId },
    ack?: (res: ActionResult) => void
  ) => void;

  // Admin auth & subscription
  'admin:join': (
    payload: { token: string },
    ack?: (res: { ok: boolean; state?: AdminGameState; error?: string }) => void
  ) => void;

  // Admin show & round controls
  'admin:set_round_mode': (
    payload: { mode: RoundMode },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:set_hot_seat': (
    payload: { teamId: number | null },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:set_overlay': (
    payload: OverlayState,
    ack?: (res: ActionResult) => void
  ) => void;

  // Admin buzzer controls
  'admin:arm_buzzer': (ack?: (res: ActionResult) => void) => void;
  'admin:lock_buzzer': (ack?: (res: ActionResult) => void) => void;
  'admin:reset_buzzer': (
    payload?: { unlockAll?: boolean; rearm?: boolean },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:pass_to_next_buzzer': (ack?: (res: ActionResult) => void) => void;
  'admin:toggle_team_lockout': (
    payload: { teamId: number; lockedOut?: boolean },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:dismiss_false_starts': (ack?: (res: ActionResult) => void) => void;

  // Admin scoring & teams
  'admin:adjust_score': (
    payload: { teamId: number; delta: number; reason?: string },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:mark_correct': (
    payload: { teamId: number; points?: number },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:mark_wrong': (
    payload: { teamId: number; points?: number; lockOutTeam?: boolean },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:update_team': (
    payload: { teamId: number; name?: string; zone?: string; color?: string },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:kick_device': (
    payload: { teamId: number; deviceId: string },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:undo': (ack?: (res: ActionResult) => void) => void;

  // Admin lifelines
  'admin:approve_lifeline_request': (
    payload: { requestId: string },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:deny_lifeline_request': (
    payload: { requestId: string },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:set_lifeline_status': (
    payload: { teamId: number; lifelineId: LifelineId; status: LifelineStatus },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:activate_lifeline': (
    payload: { teamId: number; lifelineId: LifelineId },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:dismiss_lifeline': (ack?: (res: ActionResult) => void) => void;
  'admin:update_audience_poll': (
    payload: {
      percentages?: { A: number; B: number; C: number; D: number };
      showChartOnDisplay?: boolean;
    },
    ack?: (res: ActionResult) => void
  ) => void;

  // Admin timer controls
  'admin:timer_set': (
    payload: {
      durationSec: number;
      label?: string;
      mode?: TimerMode;
      autoStart?: boolean;
    },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:timer_start': (ack?: (res: ActionResult) => void) => void;
  'admin:timer_pause': (ack?: (res: ActionResult) => void) => void;
  'admin:timer_reset': (ack?: (res: ActionResult) => void) => void;
  'admin:timer_add': (
    payload: { deltaSec: number },
    ack?: (res: ActionResult) => void
  ) => void;

  // Admin questions & media
  'admin:push_question': (
    payload: { questionId: string; armBuzzer?: boolean },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:reveal_answer': (ack?: (res: ActionResult) => void) => void;
  'admin:clear_question': (ack?: (res: ActionResult) => void) => void;
  'admin:question_add': (
    payload: Omit<Question, 'id'>,
    ack?: (res: ActionResult & { question?: Question }) => void
  ) => void;
  'admin:question_update': (
    payload: Question,
    ack?: (res: ActionResult & { question?: Question }) => void
  ) => void;
  'admin:question_delete': (
    payload: { questionId: string },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:question_reorder': (
    payload: { bank: QuestionBank; orderedIds: string[] },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:media_control': (
    payload: Partial<Pick<MediaPlaybackState, 'visible' | 'playing' | 'muted'>> & {
      restart?: boolean;
    },
    ack?: (res: ActionResult) => void
  ) => void;

  // Admin SFX, settings & show management
  'admin:sfx_trigger': (
    payload: { cue: SfxCue },
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:update_settings': (
    payload: Partial<ShowSettings>,
    ack?: (res: ActionResult) => void
  ) => void;
  'admin:load_sample_data': (ack?: (res: ActionResult) => void) => void;
  'admin:reset_show': (
    payload?: {
      resetScores?: boolean;
      resetLifelines?: boolean;
      clearDevices?: boolean;
    },
    ack?: (res: ActionResult) => void
  ) => void;
}

export interface ServerToClientEvents {
  'state:public': (state: PublicGameState) => void;
  'state:admin': (state: AdminGameState) => void;
  'sfx:play': (payload: { cue: SfxCue; timestamp: number }) => void;
  'play:false_start': (payload: {
    cooldownUntil: number;
    durationMs: number;
    message: string;
  }) => void;
  'play:kicked': (payload: { reason: string }) => void;
  'admin:false_start_alert': (alert: FalseStartAlert) => void;
  'admin:lifeline_request': (request: LifelineRequest) => void;
}

export const LIFELINE_LABELS: Record<LifelineId, string> = {
  audience_poll: 'Audience Poll',
  meet_a_friend: 'Meet a Friend',
};

export const LIFELINE_DURATIONS_SEC: Record<LifelineId, number> = {
  audience_poll: 30,
  meet_a_friend: 120,
};

export const MAX_DEVICES_PER_TEAM = 2;
export const FALSE_START_COOLDOWN_MS = 1500;
export const MAX_UNDO_STACK = 30;
