import { useEffect, useRef, useState } from 'react';
import { BarChart3, Crown, Lock, PhoneCall, Zap } from 'lucide-react';
import type { LifelineStatus, RoundMode, Team } from '@shared/types';

interface ScoreboardStripProps {
  teams: Team[];
  roundMode: RoundMode;
  hotSeatTeamId: number | null;
  activeBuzzTeamId: number | null;
}

interface ScoreFlash {
  delta: number;
  token: number;
}

function LifelineBadge({
  type,
  status,
}: {
  type: 'audience_poll' | 'meet_a_friend';
  status: LifelineStatus;
}) {
  const Icon = type === 'audience_poll' ? BarChart3 : PhoneCall;
  const label = type === 'audience_poll' ? 'Audience Poll' : 'Meet a Friend';

  if (status === 'active') {
    return (
      <div
        title={`${label}: Active`}
        className="relative flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-300/80 bg-cyan-500/25 text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.65)] animate-pulse"
      >
        <Icon className="h-3.5 w-3.5" />
      </div>
    );
  }

  if (status === 'used') {
    return (
      <div
        title={`${label}: Used`}
        className="relative flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-slate-900/70 text-slate-600"
      >
        <Icon className="h-3.5 w-3.5 opacity-45" />
        <span className="pointer-events-none absolute h-[1.5px] w-5 -rotate-45 rounded-full bg-slate-500/90" />
      </div>
    );
  }

  return (
    <div
      title={`${label}: Available`}
      className="relative flex h-7 w-7 items-center justify-center rounded-lg border border-broadcast-gold/55 bg-broadcast-gold/15 text-broadcast-gold-light shadow-[0_0_12px_rgba(245,184,46,0.28)]"
    >
      <Icon className="h-3.5 w-3.5" />
    </div>
  );
}

export function ScoreboardStrip({
  teams,
  roundMode,
  hotSeatTeamId,
  activeBuzzTeamId,
}: ScoreboardStripProps) {
  const prevScoresRef = useRef<Record<number, number>>({});
  const [flashes, setFlashes] = useState<Record<number, ScoreFlash>>({});

  useEffect(() => {
    const prev = prevScoresRef.current;
    const isInitial = Object.keys(prev).length === 0;
    const nextFlashes: Record<number, ScoreFlash> = {};
    let hasChanges = false;

    for (const team of teams) {
      if (!isInitial && prev[team.id] !== undefined && prev[team.id] !== team.score) {
        nextFlashes[team.id] = {
          delta: team.score - prev[team.id],
          token: Date.now() + team.id,
        };
        hasChanges = true;
      }
      prev[team.id] = team.score;
    }

    if (!hasChanges) return;

    setFlashes((curr) => ({ ...curr, ...nextFlashes }));

    const timer = window.setTimeout(() => {
      setFlashes((curr) => {
        const updated = { ...curr };
        for (const idStr of Object.keys(nextFlashes)) {
          const id = Number(idStr);
          if (updated[id]?.token === nextFlashes[id].token) {
            delete updated[id];
          }
        }
        return updated;
      });
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [teams]);

  return (
    <footer className="relative z-20 shrink-0 border-t border-white/10 bg-broadcast-obsidian/88 px-4 py-3 backdrop-blur-lg">
      <div className="grid grid-cols-6 gap-3">
        {teams.slice(0, 6).map((team) => {
          const isHotSeat =
            roundMode === 'lifeline' && hotSeatTeamId === team.id;
          const isLockedOut = roundMode === 'buzzer' && team.lockedOut;
          const isActiveBuzz =
            roundMode === 'buzzer' && activeBuzzTeamId === team.id;
          const flash = flashes[team.id];

          return (
            <div
              key={team.id}
              className={`relative flex flex-col justify-between overflow-hidden rounded-xl border px-3.5 py-2.5 transition-all duration-300 ${
                isHotSeat
                  ? 'border-broadcast-gold bg-gradient-to-b from-broadcast-panel via-broadcast-navy to-broadcast-obsidian shadow-[0_0_28px_rgba(245,184,46,0.3)] -translate-y-0.5'
                  : isActiveBuzz
                    ? 'border-white bg-broadcast-panel shadow-[0_0_26px_rgba(46,139,255,0.4)] -translate-y-0.5'
                    : isLockedOut
                      ? 'border-red-500/45 bg-red-950/25 opacity-55'
                      : 'border-white/12 bg-broadcast-navy/85'
              }`}
              style={
                isActiveBuzz
                  ? {
                      borderColor: team.color,
                      boxShadow: `0 0 28px ${team.color}66`,
                    }
                  : undefined
              }
            >
              {/* Top Team Color Accent Bar */}
              <div
                className="absolute top-0 left-0 right-0 h-1.5"
                style={{
                  backgroundColor: isLockedOut ? '#991B1B' : team.color,
                  boxShadow: isLockedOut
                    ? 'none'
                    : `0 0 14px ${team.color}AA`,
                }}
              />

              {/* Subtle radial team tint */}
              <div
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  background: `radial-gradient(circle at 18% 0%, ${team.color}, transparent 68%)`,
                }}
              />

              {/* Header Row: Team Name + Status Badge */}
              <div className="relative z-10 flex items-start justify-between gap-2 pt-0.5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-extrabold tracking-wide text-white leading-tight">
                    {team.name}
                  </div>
                  <div className="truncate text-[11px] font-medium text-slate-400 leading-tight mt-0.5">
                    {team.zone}
                  </div>
                </div>

                {isHotSeat && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-broadcast-gold/60 bg-broadcast-gold/20 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-broadcast-gold-light">
                    <Crown className="h-3 w-3" />
                    HOT
                  </span>
                )}

                {!isHotSeat && isActiveBuzz && (
                  <span
                    className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white"
                    style={{ backgroundColor: team.color }}
                  >
                    <Zap className="h-3 w-3" />
                    BUZZ
                  </span>
                )}

                {!isHotSeat && !isActiveBuzz && isLockedOut && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-red-500/60 bg-red-600/25 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-300">
                    <Lock className="h-2.5 w-2.5" />
                    OUT
                  </span>
                )}
              </div>

              {/* Bottom Row: Giant Crisp Tabular Score + 2 Mini Lifeline Icons */}
              <div className="relative z-10 mt-2 flex items-end justify-between gap-2">
                <div className="relative flex items-baseline gap-1.5">
                  <span
                    key={flash ? `${team.score}-${flash.token}` : team.score}
                    className={`font-mono text-3xl xl:text-4xl font-extrabold leading-none tracking-tight tabular-nums ${
                      flash ? 'display-score-pop' : ''
                    } ${
                      flash && flash.delta > 0
                        ? 'text-emerald-300'
                        : flash && flash.delta < 0
                          ? 'text-red-400'
                          : isHotSeat
                            ? 'text-broadcast-gold-light'
                            : 'text-white'
                    }`}
                  >
                    {team.score}
                  </span>

                  {flash && (
                    <span
                      className={`font-mono text-xs font-extrabold tabular-nums ${
                        flash.delta > 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {flash.delta > 0 ? `+${flash.delta}` : flash.delta}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <LifelineBadge
                    type="audience_poll"
                    status={team.lifelines.audience_poll}
                  />
                  <LifelineBadge
                    type="meet_a_friend"
                    status={team.lifelines.meet_a_friend}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </footer>
  );
}
