import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  AlertOctagon,
  Clock,
  Lock,
  ShieldBan,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  FALSE_START_COOLDOWN_MS,
  type BuzzEntry,
  type BuzzerStatus,
  type Team,
  type TimerState,
} from '@shared/types';
import { formatDeltaSeconds, formatTimerClock } from './playTypes';

interface BuzzerPanelProps {
  myTeam: Team;
  deviceId: string;
  buzzerStatus: BuzzerStatus;
  buzzQueue: BuzzEntry[];
  activeBuzzTeamId: number | null;
  timer: TimerState;
  displayRemainingMs: number;
  cooldownRemainingMs: number;
  cooldownTotalMs: number;
  falseStartMessage: string | null;
  connected: boolean;
  onBuzzPointerDown: () => void;
}

type BuzzerVisualState =
  | 'host_locked_out'
  | 'false_start'
  | 'won'
  | 'lost'
  | 'armed'
  | 'locked';

export default function BuzzerPanel({
  myTeam,
  deviceId,
  buzzerStatus,
  buzzQueue,
  activeBuzzTeamId,
  timer,
  displayRemainingMs,
  cooldownRemainingMs,
  cooldownTotalMs,
  falseStartMessage,
  connected,
  onBuzzPointerDown,
}: BuzzerPanelProps) {
  const activeBuzz =
    buzzQueue.find((b) => !b.passed && b.teamId === activeBuzzTeamId) ??
    buzzQueue.find((b) => !b.passed) ??
    null;

  const myQueueIndex = buzzQueue.findIndex((b) => b.teamId === myTeam.id);
  const myQueueEntry = myQueueIndex >= 0 ? buzzQueue[myQueueIndex] : null;

  let visualState: BuzzerVisualState = 'locked';
  if (myTeam.lockedOut) {
    visualState = 'host_locked_out';
  } else if (cooldownRemainingMs > 0) {
    visualState = 'false_start';
  } else if (activeBuzz && activeBuzz.teamId === myTeam.id) {
    visualState = 'won';
  } else if (buzzerStatus === 'buzzed' && activeBuzz && activeBuzz.teamId !== myTeam.id) {
    visualState = 'lost';
  } else if (buzzerStatus === 'armed') {
    visualState = 'armed';
  } else {
    visualState = 'locked';
  }

  const isInteractive =
    connected && (visualState === 'armed' || visualState === 'locked');

  const handlePointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!isInteractive) return;
    e.preventDefault();
    onBuzzPointerDown();
  };

  // Cooldown SVG ring math
  const effectiveTotal = Math.max(1, cooldownTotalMs || FALSE_START_COOLDOWN_MS);
  const cooldownProgress = Math.max(
    0,
    Math.min(1, cooldownRemainingMs / effectiveTotal)
  );
  const ringRadius = 152;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - cooldownProgress);
  const cooldownSecondsText = (cooldownRemainingMs / 1000).toFixed(1);

  // Delta calculation when Buzz Lost
  let buzzLostDetail = '';
  if (visualState === 'lost' && activeBuzz) {
    if (myQueueEntry) {
      const diffMs = Math.max(0, myQueueEntry.deltaMs - activeBuzz.deltaMs);
      buzzLostDetail = `${activeBuzz.teamName} was faster by ${formatDeltaSeconds(diffMs)}s`;
    } else {
      buzzLostDetail = `${activeBuzz.teamName} buzzed first!`;
    }
  }

  const showAnswerTimer =
    visualState === 'won' &&
    (timer.mode === 'answer' || timer.running);
  const timerPercent =
    timer.durationSec > 0
      ? Math.max(0, Math.min(100, (displayRemainingMs / (timer.durationSec * 1000)) * 100))
      : 0;
  const isTimerUrgent = displayRemainingMs <= 5000 && displayRemainingMs > 0;

  return (
    <section
      aria-label="Live Buzzer Pad"
      className="flex-1 flex flex-col items-center justify-center py-4 sm:py-6 space-y-5 select-none"
    >
      {/* Mode / Timer Status Banner */}
      <div className="w-full flex items-center justify-center">
        {showAnswerTimer ? (
          <div
            className={`w-full max-w-sm rounded-2xl border px-4 py-3 text-center transition-colors ${
              isTimerUrgent
                ? 'border-rose-400/70 bg-rose-500/20 shadow-[0_0_24px_rgba(239,68,68,0.3)]'
                : 'border-broadcast-gold/55 bg-broadcast-gold/15 shadow-gold-glow'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-broadcast-gold-light">
                <Clock className="w-3.5 h-3.5" />
                {timer.label || 'Answer Timer'}
              </span>
              <span
                className={`font-mono tabular-nums text-lg font-extrabold ${
                  isTimerUrgent ? 'text-rose-300 animate-pulse' : 'text-white'
                }`}
              >
                {formatTimerClock(displayRemainingMs)}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-broadcast-obsidian/80 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-100 ${
                  isTimerUrgent
                    ? 'bg-gradient-to-r from-rose-600 to-rose-400'
                    : 'bg-gradient-to-r from-broadcast-gold-dark via-broadcast-gold to-broadcast-gold-light'
                }`}
                style={{ width: `${timerPercent}%` }}
              />
            </div>
          </div>
        ) : timer.running ? (
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-broadcast-navy/90 border border-broadcast-border text-xs font-semibold text-slate-200">
            <Clock className="w-3.5 h-3.5 text-broadcast-electric-light" />
            <span>{timer.label}</span>
            <span
              className={`font-mono tabular-nums font-bold text-sm ${
                isTimerUrgent ? 'text-rose-400 animate-pulse' : 'text-broadcast-gold-light'
              }`}
            >
              {formatTimerClock(displayRemainingMs)}
            </span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-broadcast-navy/85 border border-broadcast-border text-[11px] font-bold uppercase tracking-[0.2em] text-slate-300">
            <Zap className="w-3.5 h-3.5 text-broadcast-gold" />
            Buzzer Round
          </div>
        )}
      </div>

      {/* Massive Centered Circular BUZZ Button */}
      <div className="relative flex items-center justify-center my-1">
        {/* Ambient Pulsing Outer Aura for Armed / Won */}
        {visualState === 'armed' && (
          <div
            aria-hidden="true"
            className="absolute -inset-4 rounded-full bg-gradient-to-tr from-emerald-500/35 via-broadcast-gold/30 to-emerald-400/35 blur-xl animate-pulse pointer-events-none"
          />
        )}
        {visualState === 'won' && (
          <div
            aria-hidden="true"
            className="absolute -inset-5 rounded-full bg-gradient-to-tr from-broadcast-gold/50 via-amber-300/40 to-broadcast-gold/50 blur-2xl animate-pulse pointer-events-none"
          />
        )}

        {/* False-Start Countdown Progress Ring */}
        {visualState === 'false_start' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 320 320"
            className="absolute -inset-3 w-[calc(100%+1.5rem)] h-[calc(100%+1.5rem)] -rotate-90 pointer-events-none"
          >
            <circle
              cx="160"
              cy="160"
              r={ringRadius}
              fill="none"
              stroke="rgba(239, 68, 68, 0.2)"
              strokeWidth="10"
            />
            <circle
              cx="160"
              cy="160"
              r={ringRadius}
              fill="none"
              stroke="#F59E0B"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringDashOffset}
            />
          </svg>
        )}

        <button
          type="button"
          onPointerDown={handlePointerDown}
          disabled={!isInteractive}
          aria-disabled={!isInteractive}
          style={{
            width: 'min(72vw, 320px)',
            height: 'min(72vw, 320px)',
            touchAction: 'manipulation',
          }}
          className={`relative rounded-full select-none flex flex-col items-center justify-center text-center p-6 border-4 transition-transform duration-100 focus:outline-none ${
            visualState === 'armed'
              ? 'bg-gradient-to-br from-emerald-400 via-emerald-500 to-broadcast-gold border-broadcast-gold-light text-broadcast-obsidian shadow-[0_0_55px_rgba(16,185,129,0.5),inset_0_4px_18px_rgba(255,255,255,0.45)] active:scale-95 cursor-pointer'
              : visualState === 'won'
                ? 'bg-gradient-to-br from-broadcast-gold-light via-broadcast-gold to-amber-500 border-white text-broadcast-obsidian shadow-[0_0_65px_rgba(245,184,46,0.65),inset_0_4px_20px_rgba(255,255,255,0.6)] cursor-default'
                : visualState === 'false_start'
                  ? 'bg-gradient-to-b from-amber-950/95 to-rose-950/95 border-amber-500/80 text-amber-100 shadow-[0_0_40px_rgba(245,158,11,0.35)] cursor-not-allowed'
                  : visualState === 'lost' || visualState === 'host_locked_out'
                    ? 'bg-gradient-to-b from-rose-900/90 to-rose-950/95 border-rose-500/80 text-rose-100 shadow-[0_0_40px_rgba(239,68,68,0.35)] cursor-not-allowed'
                    : 'bg-gradient-to-b from-slate-800/90 to-slate-900/95 border-slate-600/70 text-slate-300 shadow-[inset_0_4px_16px_rgba(0,0,0,0.5)] active:scale-[0.98] cursor-pointer'
          }`}
        >
          {/* Inner glossy ring */}
          <span
            aria-hidden="true"
            className="absolute inset-3 rounded-full border border-white/15 pointer-events-none"
          />

          {visualState === 'armed' && (
            <>
              <Zap className="w-12 h-12 sm:w-14 sm:h-14 mb-1.5 drop-shadow" strokeWidth={2.5} />
              <span className="font-display text-4xl sm:text-5xl font-black tracking-wider leading-none">
                BUZZ!
              </span>
              <span className="mt-2 text-xs sm:text-sm font-extrabold uppercase tracking-[0.22em] opacity-85">
                Tap Immediately
              </span>
            </>
          )}

          {visualState === 'locked' && (
            <>
              <Lock className="w-10 h-10 sm:w-12 sm:h-12 mb-2 text-slate-400" />
              <span className="text-2xl sm:text-3xl font-black tracking-wider text-slate-200 leading-none">
                LOCKED
              </span>
              <span className="mt-2 text-xs sm:text-sm font-semibold text-slate-400">
                Wait for Host
              </span>
            </>
          )}

          {visualState === 'false_start' && (
            <>
              <AlertOctagon className="w-11 h-11 sm:w-12 sm:h-12 mb-1.5 text-amber-400 animate-bounce" />
              <span className="text-xl sm:text-2xl font-black tracking-wider text-amber-300 leading-tight">
                FALSE START!
              </span>
              <span className="mt-2 font-mono tabular-nums text-lg sm:text-xl font-extrabold text-white">
                Wait {cooldownSecondsText}s
              </span>
              <span className="mt-1 text-[11px] text-amber-200/80 max-w-[190px]">
                {falseStartMessage || 'Too early — wait for buzzer to arm'}
              </span>
            </>
          )}

          {visualState === 'won' && activeBuzz && (
            <>
              <Trophy className="w-12 h-12 sm:w-14 sm:h-14 mb-1.5 drop-shadow" strokeWidth={2.3} />
              <span className="font-display text-2xl sm:text-3xl font-black tracking-wide leading-tight">
                YOU&apos;RE FIRST!
              </span>
              <span className="mt-2 px-3 py-1 rounded-full bg-broadcast-obsidian/20 text-xs sm:text-sm font-bold truncate max-w-[210px] font-malayalam">
                {activeBuzz.deviceId === deviceId
                  ? `You tapped first (${activeBuzz.playerName})`
                  : `Tapped by ${activeBuzz.playerName}`}
              </span>
            </>
          )}

          {visualState === 'lost' && (
            <>
              <ShieldBan className="w-11 h-11 sm:w-12 sm:h-12 mb-2 text-rose-400" />
              <span className="text-2xl sm:text-3xl font-black tracking-wider text-rose-200 leading-none">
                LOCKED OUT
              </span>
              <span className="mt-2.5 text-xs sm:text-sm font-semibold text-rose-100/95 leading-snug max-w-[220px] font-malayalam">
                {buzzLostDetail}
              </span>
            </>
          )}

          {visualState === 'host_locked_out' && (
            <>
              <ShieldBan className="w-11 h-11 sm:w-12 sm:h-12 mb-2 text-rose-400" />
              <span className="text-xl sm:text-2xl font-black tracking-wide text-rose-200 leading-tight">
                LOCKED OUT
                <br />
                BY HOST
              </span>
              <span className="mt-2 text-xs text-rose-200/80 max-w-[200px]">
                Wait for next question or host unlock
              </span>
            </>
          )}
        </button>
      </div>

      {/* Contextual Footer Pill under Buzzer */}
      <div className="min-h-[36px] flex items-center justify-center px-2">
        {!connected ? (
          <span className="text-xs font-semibold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-3.5 py-1.5 rounded-full">
            Reconnecting to stage server — buzzer paused
          </span>
        ) : visualState === 'lost' && myQueueEntry && !myQueueEntry.passed ? (
          <span className="text-xs font-semibold text-sky-200 bg-sky-500/15 border border-sky-500/35 px-3.5 py-1.5 rounded-full">
            Queued at #{myQueueIndex + 1} — Ready if Quizmaster passes
          </span>
        ) : visualState === 'armed' ? (
          <span className="text-xs font-semibold text-emerald-300">
            Buzzer is LIVE — First team to tap locks the floor
          </span>
        ) : visualState === 'locked' ? (
          <span className="text-xs text-slate-400">
            Tapping before arm triggers a 1.5s false-start lockout
          </span>
        ) : null}
      </div>
    </section>
  );
}
