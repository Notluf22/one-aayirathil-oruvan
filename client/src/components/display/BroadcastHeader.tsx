import { Crown, Sparkles, Tag, Trophy, Zap } from 'lucide-react';
import type { PublicQuestion, RoundMode, Team } from '@shared/types';

interface BroadcastHeaderProps {
  roundMode: RoundMode;
  activeQuestion: PublicQuestion | null;
  hotSeatTeam: Team | null;
  showTitle?: string;
  reserveAudioPillSpace?: boolean;
}

const ROUND_META: Record<
  RoundMode,
  { label: string; accentClass: string; icon: typeof Sparkles }
> = {
  standby: {
    label: 'GRAND FINALE',
    accentClass:
      'border-broadcast-gold/45 bg-broadcast-gold/10 text-broadcast-gold-light',
    icon: Sparkles,
  },
  lifeline: {
    label: 'LIFELINE ROUND',
    accentClass:
      'border-broadcast-gold/55 bg-broadcast-gold/15 text-broadcast-gold-light shadow-[0_0_20px_rgba(245,184,46,0.2)]',
    icon: Crown,
  },
  buzzer: {
    label: 'BUZZER ROUND',
    accentClass:
      'border-broadcast-electric/60 bg-broadcast-electric/15 text-broadcast-electric-light shadow-[0_0_20px_rgba(46,139,255,0.25)]',
    icon: Zap,
  },
  results: {
    label: 'GRAND FINALE • RESULTS',
    accentClass:
      'border-broadcast-gold/60 bg-broadcast-gold/20 text-broadcast-gold-light shadow-[0_0_24px_rgba(245,184,46,0.3)]',
    icon: Trophy,
  },
};

export function BroadcastHeader({
  roundMode,
  activeQuestion,
  hotSeatTeam,
  reserveAudioPillSpace = false,
}: BroadcastHeaderProps) {
  const meta = ROUND_META[roundMode];
  const RoundIcon = meta.icon;

  return (
    <header className="relative z-20 flex h-14 shrink-0 items-center justify-between border-b border-white/[0.08] bg-broadcast-obsidian/70 px-6 backdrop-blur-md">
      {/* Left Watermark */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-baseline gap-2.5">
          <span className="font-display text-2xl font-extrabold tracking-[0.14em] gold-text-gradient drop-shadow-[0_0_12px_rgba(245,184,46,0.35)]">
            ONE
          </span>
          <span className="text-broadcast-gold/45 font-light text-lg">|</span>
          <span className="font-display text-sm font-semibold tracking-[0.18em] text-slate-200/90 uppercase">
            Aayirathil Oruvan
          </span>
        </div>
      </div>

      {/* Center Round Mode & Active Question Badges */}
      <div className="flex items-center gap-3">
        <div
          className={`flex items-center gap-2 rounded-full border px-4 py-1 text-xs font-bold tracking-[0.2em] uppercase ${meta.accentClass}`}
        >
          <RoundIcon className="h-3.5 w-3.5" />
          <span>{meta.label}</span>
        </div>

        {activeQuestion && (roundMode === 'lifeline' || roundMode === 'buzzer') && (
          <div className="flex items-center gap-2.5 rounded-full border border-white/15 bg-broadcast-panel/85 px-4 py-1 text-xs font-semibold text-slate-100 shadow-inner">
            {activeQuestion.teamLabel && (
              <>
                <span className="rounded bg-broadcast-gold/20 px-2 py-0.5 font-mono text-[11px] font-extrabold uppercase tracking-wider text-broadcast-gold-light border border-broadcast-gold/40">
                  {activeQuestion.teamLabel}
                </span>
                <span className="h-3.5 w-px bg-white/15" />
              </>
            )}
            <span className="flex max-w-[260px] items-center gap-1.5 truncate text-broadcast-electric-light uppercase tracking-wider">
              <Tag className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{activeQuestion.category}</span>
            </span>
            <span className="h-3.5 w-px bg-white/15" />
            <span className="shrink-0 font-mono font-bold text-broadcast-gold-light">
              +{activeQuestion.pointsCorrect}
              {activeQuestion.pointsWrong < 0
                ? ` / ${activeQuestion.pointsWrong}`
                : ''}{' '}
              PTS
            </span>
          </div>
        )}
      </div>

      {/* Right Hot Seat Indicator (padded right so discreet audio pill stays clear) */}
      <div
        className={`flex items-center justify-end min-w-[220px] transition-[padding] duration-300 ${
          reserveAudioPillSpace ? 'pr-64' : 'pr-12'
        }`}
      >
        {roundMode === 'lifeline' && hotSeatTeam ? (
          <div
            className="flex items-center gap-2.5 rounded-full border border-broadcast-gold/45 bg-broadcast-panel/80 px-3.5 py-1 shadow-[0_0_18px_rgba(245,184,46,0.16)]"
          >
            <Crown className="h-3.5 w-3.5 text-broadcast-gold shrink-0" />
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-broadcast-gold-light/90">
              Hot Seat
            </span>
            <span className="h-3 w-px bg-white/15" />
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{
                backgroundColor: hotSeatTeam.color,
                boxShadow: `0 0 8px ${hotSeatTeam.color}`,
              }}
            />
            <span className="max-w-[160px] truncate text-xs font-bold text-white">
              {hotSeatTeam.name}
            </span>
          </div>
        ) : (
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
            Jesus Youth Kerala
          </span>
        )}
      </div>
    </header>
  );
}
