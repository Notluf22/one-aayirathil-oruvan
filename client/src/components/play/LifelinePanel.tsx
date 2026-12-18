import {
  Check,
  Clock,
  Crown,
  Loader2,
  PhoneCall,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  LIFELINE_LABELS,
  type AudiencePollState,
  type LifelineId,
  type LifelineStatus,
  type OptionKey,
  type PublicGameState,
  type Team,
  type TimerState,
} from '@shared/types';
import { formatTimerMmSs } from './playTypes';

interface LifelinePanelProps {
  myTeam: Team;
  teams: Team[];
  hotSeatTeamId: number | null;
  pendingLifelineRequest: PublicGameState['pendingLifelineRequest'];
  localSubmittingLifeline: LifelineId | null;
  timer: TimerState;
  displayRemainingMs: number;
  audiencePoll: AudiencePollState;
  connected: boolean;
  onRequestLifeline: (lifelineId: LifelineId) => void;
}

const LIFELINE_CARDS: Array<{
  id: LifelineId;
  title: string;
  description: string;
  durationBadge: string;
  icon: typeof Users;
  accentGradient: string;
}> = [
  {
    id: 'audience_poll',
    title: LIFELINE_LABELS.audience_poll,
    description: 'Poll the 1,000-person auditorium (30s)',
    durationBadge: '0:30',
    icon: Users,
    accentGradient: 'from-broadcast-gold/25 via-amber-500/10 to-transparent',
  },
  {
    id: 'meet_a_friend',
    title: LIFELINE_LABELS.meet_a_friend,
    description: '2-minute consultation timer (2:00)',
    durationBadge: '2:00',
    icon: PhoneCall,
    accentGradient: 'from-broadcast-electric/25 via-sky-500/10 to-transparent',
  },
];

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

export default function LifelinePanel({
  myTeam,
  teams,
  hotSeatTeamId,
  pendingLifelineRequest,
  localSubmittingLifeline,
  timer,
  displayRemainingMs,
  audiencePoll,
  connected,
  onRequestLifeline,
}: LifelinePanelProps) {
  const isHotSeat = hotSeatTeamId === myTeam.id;
  const hotSeatTeam = teams.find((t) => t.id === hotSeatTeamId) ?? null;

  // Check if ANOTHER team currently has an active lifeline on stage
  const otherTeamActiveLifeline =
    !isHotSeat && hotSeatTeam
      ? hotSeatTeam.lifelines.audience_poll === 'active'
        ? ('audience_poll' as LifelineId)
        : hotSeatTeam.lifelines.meet_a_friend === 'active'
          ? ('meet_a_friend' as LifelineId)
          : null
      : null;

  const timerProgress =
    timer.durationSec > 0
      ? Math.max(0, Math.min(100, (displayRemainingMs / (timer.durationSec * 1000)) * 100))
      : 0;
  const isTimerUrgent = displayRemainingMs <= 10000 && displayRemainingMs > 0;

  return (
    <section
      aria-label="Lifeline Round Panel"
      className="space-y-4 py-1"
    >
      {/* Hot Seat Indicator Banner */}
      {isHotSeat ? (
        <div className="relative overflow-hidden rounded-2xl border-2 border-broadcast-gold bg-gradient-to-r from-broadcast-gold-dark/35 via-broadcast-gold/25 to-broadcast-gold-dark/35 px-4 py-3.5 shadow-gold-glow">
          <div className="flex items-center justify-center gap-2.5 text-center">
            <Crown className="w-6 h-6 text-broadcast-gold-light shrink-0 animate-pulse" />
            <div>
              <p className="font-display text-base sm:text-lg font-extrabold tracking-wider text-broadcast-gold-light">
                YOU ARE ON THE HOT SEAT
              </p>
              <p className="text-xs text-amber-100/90 mt-0.5">
                Tap an available lifeline below to request Host activation
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/90 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{
                backgroundColor: hotSeatTeam?.color ?? '#64748B',
              }}
            />
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Lifeline Round • Standby View
              </div>
              <div className="text-sm sm:text-base font-bold text-white truncate font-malayalam">
                {hotSeatTeam
                  ? `Hot Seat: ${hotSeatTeam.name}`
                  : 'Waiting for Quizmaster to select Hot Seat'}
              </div>
            </div>
          </div>
          <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-broadcast-surface border border-broadcast-border text-slate-400">
            Read-Only
          </span>
        </div>
      )}

      {/* Stage Active Lifeline Mirror when another team is using a lifeline */}
      {otherTeamActiveLifeline && hotSeatTeam && (
        <div className="rounded-2xl border border-cyan-400/50 bg-cyan-500/10 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Sparkles className="w-4 h-4 text-cyan-300 shrink-0 animate-pulse" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-cyan-200 truncate">
                {hotSeatTeam.name} activated {LIFELINE_LABELS[otherTeamActiveLifeline]}
              </div>
              <div className="text-[11px] text-cyan-200/75">
                Live stage lifeline timer
              </div>
            </div>
          </div>
          {timer.mode === otherTeamActiveLifeline && (
            <div className="font-mono tabular-nums text-lg font-extrabold text-cyan-200 shrink-0">
              {formatTimerMmSs(displayRemainingMs)}
            </div>
          )}
        </div>
      )}

      {/* Question Timer Pill (when normal question timer is running in lifeline round) */}
      {timer.mode === 'question' && timer.running && (
        <div className="flex items-center justify-between rounded-xl border border-broadcast-border bg-broadcast-surface/80 px-3.5 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-300">
            <Clock className="w-3.5 h-3.5 text-broadcast-electric-light" />
            {timer.label || 'Question Timer'}
          </span>
          <span
            className={`font-mono tabular-nums text-sm font-extrabold ${
              isTimerUrgent ? 'text-rose-400 animate-pulse' : 'text-broadcast-gold-light'
            }`}
          >
            {formatTimerMmSs(displayRemainingMs)}
          </span>
        </div>
      )}

      {/* The 2 Broadcast-Styled Lifeline Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
            Your Team Lifelines
          </h2>
          <span className="text-xs font-semibold text-slate-400">
            {[myTeam.lifelines.audience_poll, myTeam.lifelines.meet_a_friend].filter(
              (s) => s === 'available'
            ).length}{' '}
            / 2 Available
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {LIFELINE_CARDS.map((card) => {
            const Icon = card.icon;
            const status: LifelineStatus = myTeam.lifelines[card.id];
            const isPendingServer =
              pendingLifelineRequest?.teamId === myTeam.id &&
              pendingLifelineRequest.lifelineId === card.id;
            const isPending =
              status === 'available' &&
              (isPendingServer || localSubmittingLifeline === card.id);
            const isActive = status === 'active';
            const isUsed = status === 'used';
            const canRequest =
              isHotSeat &&
              status === 'available' &&
              !isPending &&
              connected;

            const showMirroredLifelineTimer =
              isActive && timer.mode === card.id;

            const showAudiencePollBreakdown =
              card.id === 'audience_poll' &&
              isActive &&
              audiencePoll.active &&
              audiencePoll.showChartOnDisplay;

            return (
              <button
                key={card.id}
                type="button"
                disabled={!canRequest}
                onClick={() => {
                  if (canRequest) {
                    onRequestLifeline(card.id);
                  }
                }}
                style={{ touchAction: 'manipulation' }}
                className={`relative w-full text-left overflow-hidden rounded-2xl border-2 p-4 sm:p-5 transition-all duration-200 select-none ${
                  isActive
                    ? 'border-cyan-400 bg-gradient-to-br from-cyan-500/20 via-emerald-500/15 to-broadcast-navy shadow-[0_0_32px_rgba(34,211,238,0.3)]'
                    : isPending
                      ? 'border-broadcast-gold/80 bg-gradient-to-br from-broadcast-gold/20 via-amber-500/10 to-broadcast-navy shadow-gold-glow'
                      : isUsed
                        ? 'border-broadcast-border/50 bg-broadcast-obsidian/70 opacity-60 cursor-not-allowed'
                        : isHotSeat
                          ? `border-broadcast-gold/65 hover:border-broadcast-gold bg-gradient-to-br ${card.accentGradient} bg-broadcast-navy/95 shadow-electric-glow active:scale-[0.99] cursor-pointer`
                          : 'border-broadcast-border bg-broadcast-navy/85 cursor-default'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center border ${
                        isActive
                          ? 'bg-cyan-400/20 border-cyan-300/60 text-cyan-200 animate-pulse'
                          : isPending
                            ? 'bg-broadcast-gold/20 border-broadcast-gold/60 text-broadcast-gold-light'
                            : isUsed
                              ? 'bg-slate-900 border-slate-700 text-slate-500'
                              : isHotSeat
                                ? 'bg-broadcast-electric/20 border-broadcast-electric/50 text-broadcast-electric-light'
                                : 'bg-broadcast-surface border-broadcast-border text-slate-300'
                      }`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>

                    <div className="min-w-0">
                      <h3
                        className={`text-lg sm:text-xl font-extrabold leading-tight ${
                          isUsed
                            ? 'line-through text-slate-400'
                            : isActive
                              ? 'text-cyan-100'
                              : 'text-white'
                        }`}
                      >
                        {card.title}
                      </h3>
                      <p
                        className={`text-xs sm:text-sm mt-1 leading-snug ${
                          isUsed ? 'text-slate-500' : 'text-slate-300'
                        }`}
                      >
                        {card.description}
                      </p>
                    </div>
                  </div>

                  {/* Right Status Pill */}
                  <div className="shrink-0">
                    {isActive ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-400/20 border border-emerald-400/60 text-[11px] font-extrabold uppercase tracking-wider text-emerald-200 animate-pulse">
                        <span className="w-2 h-2 rounded-full bg-emerald-300" />
                        Active Now
                      </span>
                    ) : isPending ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-broadcast-gold/20 border border-broadcast-gold/60 text-[11px] font-extrabold uppercase tracking-wider text-broadcast-gold-light">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Requested
                      </span>
                    ) : isUsed ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        <Check className="w-3 h-3" />
                        Used
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full border text-[11px] font-mono font-bold ${
                          isHotSeat
                            ? 'bg-broadcast-gold/15 border-broadcast-gold/50 text-broadcast-gold-light'
                            : 'bg-broadcast-surface border-broadcast-border text-slate-300'
                        }`}
                      >
                        {card.durationBadge}
                      </span>
                    )}
                  </div>
                </div>

                {/* Bottom Action / Live Timer Strip */}
                {isPending && (
                  <div className="mt-3.5 pt-3 border-t border-broadcast-gold/25 flex items-center gap-2 text-xs font-bold text-broadcast-gold-light">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>REQUESTED — Waiting for Host approval...</span>
                  </div>
                )}

                {showMirroredLifelineTimer && (
                  <div className="mt-4 pt-3 border-t border-cyan-400/25 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-cyan-200 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        Live Lifeline Timer
                      </span>
                      <span
                        className={`font-mono tabular-nums text-2xl font-black ${
                          isTimerUrgent
                            ? 'text-rose-300 animate-pulse'
                            : 'text-white'
                        }`}
                      >
                        {formatTimerMmSs(displayRemainingMs)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-broadcast-obsidian/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-100 ${
                          isTimerUrgent
                            ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                            : 'bg-gradient-to-r from-cyan-400 to-emerald-400'
                        }`}
                        style={{ width: `${timerProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {showAudiencePollBreakdown && (
                  <div className="mt-3 pt-3 border-t border-cyan-400/20 grid grid-cols-4 gap-2">
                    {OPTION_KEYS.map((k) => (
                      <div
                        key={k}
                        className="rounded-lg bg-broadcast-obsidian/70 border border-cyan-400/30 p-2 text-center"
                      >
                        <div className="text-[11px] font-bold text-cyan-300">
                          {k}
                        </div>
                        <div className="font-mono tabular-nums text-sm font-extrabold text-white">
                          {audiencePoll.percentages[k]}%
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {!isPending && !isActive && !isUsed && (
                  <div className="mt-3.5 pt-2.5 border-t border-white/10 flex items-center justify-between text-xs">
                    {isHotSeat ? (
                      <>
                        <span className="font-semibold text-broadcast-gold-light">
                          Available — Tap to Request Lifeline
                        </span>
                        <span className="font-bold uppercase tracking-wider text-broadcast-electric-light">
                          Request →
                        </span>
                      </>
                    ) : (
                      <span className="text-slate-400">
                        Available (unlocks when your team enters the Hot Seat)
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
