import { Crown, Medal, Sparkles, Trophy } from 'lucide-react';
import type { Team } from '@shared/types';

interface PodiumStageProps {
  teams: Team[];
}

interface GoldParticle {
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  isSquare: boolean;
}

const GOLD_PARTICLES: GoldParticle[] = [
  { left: '4%', size: 7, duration: '8.5s', delay: '0.0s', opacity: 0.75, isSquare: false },
  { left: '9%', size: 5, duration: '11.2s', delay: '1.8s', opacity: 0.55, isSquare: true },
  { left: '14%', size: 9, duration: '9.4s', delay: '3.2s', opacity: 0.8, isSquare: false },
  { left: '19%', size: 6, duration: '12.5s', delay: '0.7s', opacity: 0.6, isSquare: true },
  { left: '25%', size: 8, duration: '7.8s', delay: '2.4s', opacity: 0.7, isSquare: false },
  { left: '31%', size: 5, duration: '10.6s', delay: '4.1s', opacity: 0.65, isSquare: true },
  { left: '37%', size: 10, duration: '9.0s', delay: '1.1s', opacity: 0.85, isSquare: false },
  { left: '43%', size: 6, duration: '11.8s', delay: '5.0s', opacity: 0.55, isSquare: true },
  { left: '49%', size: 9, duration: '8.2s', delay: '0.4s', opacity: 0.9, isSquare: false },
  { left: '54%', size: 7, duration: '10.1s', delay: '2.9s', opacity: 0.75, isSquare: true },
  { left: '60%', size: 8, duration: '9.3s', delay: '1.5s', opacity: 0.8, isSquare: false },
  { left: '66%', size: 6, duration: '12.0s', delay: '3.7s', opacity: 0.6, isSquare: true },
  { left: '72%', size: 10, duration: '8.7s', delay: '0.9s', opacity: 0.85, isSquare: false },
  { left: '78%', size: 5, duration: '11.4s', delay: '4.6s', opacity: 0.6, isSquare: true },
  { left: '84%', size: 8, duration: '9.1s', delay: '2.1s', opacity: 0.75, isSquare: false },
  { left: '90%', size: 7, duration: '10.8s', delay: '3.4s', opacity: 0.7, isSquare: true },
  { left: '95%', size: 6, duration: '8.9s', delay: '1.3s', opacity: 0.65, isSquare: false },
  { left: '22%', size: 5, duration: '13.1s', delay: '6.2s', opacity: 0.5, isSquare: false },
  { left: '46%', size: 6, duration: '7.5s', delay: '3.9s', opacity: 0.8, isSquare: true },
  { left: '68%', size: 5, duration: '9.9s', delay: '5.5s', opacity: 0.65, isSquare: false },
];

export function PodiumStage({ teams }: PodiumStageProps) {
  const ranked = [...teams].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.id - b.id;
  });

  const first = ranked[0];
  const second = ranked[1];
  const third = ranked[2];
  const runnersUp = ranked.slice(3);

  return (
    <div className="relative flex flex-1 min-h-0 flex-col justify-between overflow-hidden px-10 py-5 select-none">
      {/* Celebratory Radial Spotlight & Gold Particles */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 65% 58% at 50% 35%, rgba(245,184,46,0.22) 0%, rgba(46,139,255,0.08) 48%, transparent 78%)',
        }}
      />
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {GOLD_PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className={`display-particle absolute bottom-0 ${
              p.isSquare ? 'rounded-[2px]' : 'rounded-full'
            }`}
            style={{
              left: p.left,
              width: p.size,
              height: p.size,
              opacity: p.opacity,
              animationDuration: p.duration,
              animationDelay: p.delay,
              background:
                idx % 3 === 0
                  ? 'linear-gradient(135deg, #FFF5C0, #F5B82E)'
                  : idx % 3 === 1
                    ? '#FDE073'
                    : '#F5B82E',
              boxShadow: '0 0 10px rgba(245,184,46,0.75)',
            }}
          />
        ))}
      </div>

      {/* Top Title */}
      <div className="relative z-10 text-center shrink-0">
        <div className="inline-flex items-center gap-2 rounded-full border border-broadcast-gold/45 bg-broadcast-gold/15 px-5 py-1 text-xs font-bold uppercase tracking-[0.3em] text-broadcast-gold-light">
          <Sparkles className="h-3.5 w-3.5 text-broadcast-gold" />
          <span>ONE | Aayirathil Oruvan • Grand Finale</span>
          <Sparkles className="h-3.5 w-3.5 text-broadcast-gold" />
        </div>
        <h1 className="mt-2 font-display text-4xl xl:text-5xl font-extrabold uppercase tracking-[0.14em] display-gold-shimmer">
          FINAL STANDINGS
        </h1>
      </div>

      {/* Top 3 Podium */}
      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 min-h-0 items-end justify-center gap-6 py-4">
        {/* 2nd Place (Silver) */}
        {second && (
          <div className="flex w-1/3 flex-col items-center">
            <div className="mb-3 flex flex-col items-center text-center">
              <div className="mb-1.5 flex h-11 w-11 items-center justify-center rounded-full border border-slate-300/60 bg-slate-300/15 text-slate-200 shadow-[0_0_24px_rgba(203,213,225,0.3)]">
                <Medal className="h-6 w-6" />
              </div>
              <div className="text-2xl xl:text-3xl font-extrabold text-white leading-tight">
                {second.name}
              </div>
              <div className="text-sm font-medium text-slate-300">
                {second.zone}
              </div>
            </div>

            <div className="relative flex h-44 xl:h-52 w-full flex-col items-center justify-between overflow-hidden rounded-t-3xl border-x border-t border-slate-300/50 bg-gradient-to-b from-slate-300/22 via-broadcast-panel/90 to-broadcast-navy/95 px-5 py-5 shadow-[0_-12px_40px_rgba(203,213,225,0.18)]">
              <div
                className="absolute top-0 left-0 right-0 h-2"
                style={{ backgroundColor: second.color }}
              />
              <span className="font-display text-lg font-extrabold uppercase tracking-[0.22em] text-slate-200">
                2ND PLACE
              </span>
              <div className="text-center">
                <div className="font-mono text-5xl xl:text-6xl font-extrabold tabular-nums text-white leading-none">
                  {second.score}
                </div>
                <div className="mt-1 text-xs font-bold uppercase tracking-[0.25em] text-slate-300">
                  POINTS
                </div>
              </div>
              <div className="h-1 w-16 rounded-full bg-slate-300/50" />
            </div>
          </div>
        )}

        {/* 1st Place (Gold Champion Centerpiece) */}
        {first && (
          <div className="flex w-[38%] flex-col items-center">
            <div className="mb-3 flex flex-col items-center text-center">
              <div className="mb-1.5 flex h-16 w-16 items-center justify-center rounded-full border-2 border-broadcast-gold-light bg-broadcast-gold/25 text-broadcast-gold-light shadow-[0_0_40px_rgba(245,184,46,0.65)] animate-pulse-slow">
                <Crown className="h-9 w-9" />
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-broadcast-gold/25 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.24em] text-broadcast-gold-light border border-broadcast-gold/50">
                <Trophy className="h-3.5 w-3.5" />
                <span>Champion</span>
              </div>
              <div className="mt-1.5 text-3xl xl:text-4xl font-extrabold text-white drop-shadow-[0_4px_18px_rgba(245,184,46,0.45)] leading-tight">
                {first.name}
              </div>
              <div className="text-base font-semibold text-broadcast-gold-light/90">
                {first.zone}
              </div>
            </div>

            <div className="relative flex h-56 xl:h-64 w-full flex-col items-center justify-between overflow-hidden rounded-t-3xl border-x-2 border-t-2 border-broadcast-gold bg-gradient-to-b from-broadcast-gold/30 via-broadcast-panel/95 to-broadcast-navy/95 px-6 py-6 shadow-[0_-16px_64px_rgba(245,184,46,0.38)]">
              <div
                className="absolute top-0 left-0 right-0 h-2.5"
                style={{
                  backgroundColor: first.color,
                  boxShadow: `0 0 20px ${first.color}`,
                }}
              />
              <span className="font-display text-xl font-extrabold uppercase tracking-[0.26em] display-gold-shimmer">
                1ST PLACE
              </span>
              <div className="text-center">
                <div className="font-mono text-6xl xl:text-7xl font-extrabold tabular-nums text-broadcast-gold-light drop-shadow-[0_0_24px_rgba(245,184,46,0.6)] leading-none">
                  {first.score}
                </div>
                <div className="mt-1.5 text-xs font-bold uppercase tracking-[0.3em] text-broadcast-gold-light/85">
                  POINTS
                </div>
              </div>
              <div className="h-1.5 w-24 rounded-full bg-gradient-to-r from-broadcast-gold-dark via-broadcast-gold-light to-broadcast-gold-dark" />
            </div>
          </div>
        )}

        {/* 3rd Place (Bronze) */}
        {third && (
          <div className="flex w-1/3 flex-col items-center">
            <div className="mb-3 flex flex-col items-center text-center">
              <div className="mb-1.5 flex h-11 w-11 items-center justify-center rounded-full border border-amber-500/60 bg-amber-600/20 text-amber-300 shadow-[0_0_22px_rgba(217,119,6,0.35)]">
                <Medal className="h-6 w-6" />
              </div>
              <div className="text-2xl xl:text-3xl font-extrabold text-white leading-tight">
                {third.name}
              </div>
              <div className="text-sm font-medium text-slate-300">
                {third.zone}
              </div>
            </div>

            <div className="relative flex h-36 xl:h-44 w-full flex-col items-center justify-between overflow-hidden rounded-t-3xl border-x border-t border-amber-500/50 bg-gradient-to-b from-amber-700/25 via-broadcast-panel/90 to-broadcast-navy/95 px-5 py-5 shadow-[0_-12px_36px_rgba(217,119,6,0.2)]">
              <div
                className="absolute top-0 left-0 right-0 h-2"
                style={{ backgroundColor: third.color }}
              />
              <span className="font-display text-lg font-extrabold uppercase tracking-[0.22em] text-amber-300">
                3RD PLACE
              </span>
              <div className="text-center">
                <div className="font-mono text-5xl xl:text-6xl font-extrabold tabular-nums text-white leading-none">
                  {third.score}
                </div>
                <div className="mt-1 text-xs font-bold uppercase tracking-[0.25em] text-amber-200/80">
                  POINTS
                </div>
              </div>
              <div className="h-1 w-16 rounded-full bg-amber-500/55" />
            </div>
          </div>
        )}
      </div>

      {/* Positions 4–6 Ranked Cards */}
      {runnersUp.length > 0 && (
        <div className="relative z-10 mx-auto grid w-full max-w-6xl shrink-0 grid-cols-3 gap-4 pt-2">
          {runnersUp.map((team, idx) => {
            const rank = idx + 4;
            return (
              <div
                key={team.id}
                className="relative flex items-center justify-between overflow-hidden rounded-2xl border border-white/12 bg-broadcast-navy/90 px-5 py-3.5 backdrop-blur-md"
              >
                <div
                  className="absolute top-0 bottom-0 left-0 w-1.5"
                  style={{ backgroundColor: team.color }}
                />
                <div className="flex items-center gap-3.5 min-w-0 pl-1.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 font-mono text-base font-extrabold text-slate-300">
                    #{rank}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-lg font-bold text-white leading-tight">
                      {team.name}
                    </div>
                    <div className="truncate text-xs font-medium text-slate-400">
                      {team.zone}
                    </div>
                  </div>
                </div>

                <div className="shrink-0 pl-3 text-right">
                  <div className="font-mono text-3xl font-extrabold tabular-nums text-white leading-none">
                    {team.score}
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                    PTS
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
