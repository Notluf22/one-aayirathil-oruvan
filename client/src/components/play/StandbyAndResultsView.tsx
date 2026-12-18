import {
  Award,
  CheckCircle2,
  Crown,
  PhoneCall,
  Radio,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import {
  LIFELINE_LABELS,
  MAX_DEVICES_PER_TEAM,
  type LifelineStatus,
  type Team,
} from '@shared/types';
import { computeRankedTeams, getOrdinalLabel } from './playTypes';

interface StandbyViewProps {
  myTeam: Team;
  deviceId: string;
  showTitle?: string;
}

function LifelineBadge({
  label,
  status,
  icon: Icon,
}: {
  label: string;
  status: LifelineStatus;
  icon: typeof Users;
}) {
  const styles =
    status === 'active'
      ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
      : status === 'used'
        ? 'border-slate-700/70 bg-broadcast-obsidian/60 text-slate-500'
        : 'border-broadcast-gold/40 bg-broadcast-gold/10 text-broadcast-gold-light';

  const statusText =
    status === 'active'
      ? 'Active'
      : status === 'used'
        ? 'Used'
        : 'Ready';

  return (
    <div
      className={`rounded-xl border px-3.5 py-3 flex items-center justify-between gap-2 ${styles}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <Icon className="w-4 h-4 shrink-0" />
        <span
          className={`text-sm font-bold truncate ${
            status === 'used' ? 'line-through' : ''
          }`}
        >
          {label}
        </span>
      </div>
      <span className="text-[11px] font-bold uppercase tracking-wider shrink-0">
        {statusText}
      </span>
    </div>
  );
}

export function StandbyView({
  myTeam,
  deviceId,
  showTitle,
}: StandbyViewProps) {
  const connectedDevices = myTeam.connectedDevices.filter((d) => d.connected);

  return (
    <section
      aria-label="Standby Stage Screen"
      className="flex-1 flex flex-col justify-center py-3 space-y-4"
    >
      {/* Main Branded Stage Card */}
      <div className="relative overflow-hidden rounded-2xl border border-broadcast-border bg-broadcast-navy/90 backdrop-blur-md p-5 sm:p-6 shadow-broadcast-card text-center space-y-4">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-24 opacity-20 pointer-events-none"
          style={{
            background: `radial-gradient(circle at 50% 0%, ${myTeam.color}, transparent 75%)`,
          }}
        />

        <div className="relative space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-broadcast-surface border border-broadcast-gold/35 text-[11px] font-bold uppercase tracking-[0.2em] text-broadcast-gold-light">
            <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
            Stage Ready
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold gold-text-gradient tracking-wide pt-1">
            {showTitle || 'ONE | Aayirathil Oruvan'}
          </h2>
          <p className="font-malayalam text-sm text-slate-300">
            ആയിരത്തിൽ ഒരുവൻ — Waiting for the Quizmaster to start the round
          </p>
        </div>

        {/* Team Emblem Badge */}
        <div
          className="relative mx-auto max-w-sm rounded-2xl border-2 bg-broadcast-obsidian/80 px-4 py-4 space-y-1.5"
          style={{
            borderColor: `${myTeam.color}99`,
            boxShadow: `0 0 28px ${myTeam.color}28`,
          }}
        >
          <div
            className="text-[11px] font-extrabold uppercase tracking-[0.22em]"
            style={{ color: myTeam.color }}
          >
            Finalist Team {myTeam.id}
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white font-malayalam">
            {myTeam.name}
          </div>
          {myTeam.zone && (
            <div className="text-xs text-slate-400">{myTeam.zone}</div>
          )}

          <div className="pt-2 mt-2 border-t border-white/10 flex items-center justify-center gap-6">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-slate-400">
                Score
              </div>
              <div className="font-mono tabular-nums text-2xl font-black text-broadcast-gold-light">
                {myTeam.score}
              </div>
            </div>
            <div className="h-8 w-px bg-white/10" />
            <div>
              <div className="text-[10px] uppercase tracking-widest text-slate-400">
                Teammates
              </div>
              <div className="font-mono tabular-nums text-2xl font-black text-emerald-300">
                {connectedDevices.length}/{MAX_DEVICES_PER_TEAM}
              </div>
            </div>
          </div>
        </div>

        {/* Connected Teammates Chips */}
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {connectedDevices.map((dev) => (
            <span
              key={dev.deviceId}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs font-semibold text-emerald-200 font-malayalam"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              {dev.playerName}
              {dev.deviceId === deviceId && (
                <span className="text-[10px] uppercase tracking-wider text-emerald-300/80">
                  (You)
                </span>
              )}
            </span>
          ))}
        </div>
      </div>

      {/* Lifeline Status Summary */}
      <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/85 p-4 space-y-2.5">
        <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
          Lifeline Status
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <LifelineBadge
            label={LIFELINE_LABELS.audience_poll}
            status={myTeam.lifelines.audience_poll}
            icon={Users}
          />
          <LifelineBadge
            label={LIFELINE_LABELS.meet_a_friend}
            status={myTeam.lifelines.meet_a_friend}
            icon={PhoneCall}
          />
        </div>
      </div>
    </section>
  );
}

interface ResultsViewProps {
  myTeam: Team;
  teams: Team[];
  showTitle?: string;
}

export function ResultsView({ myTeam, teams, showTitle }: ResultsViewProps) {
  const ranked = computeRankedTeams(teams);
  const myEntry = ranked.find((r) => r.team.id === myTeam.id);
  const myRank = myEntry?.rank ?? 1;
  const isWinner = myRank === 1;
  const isPodium = myRank <= 3;

  const headline = isWinner
    ? myEntry?.tied
      ? 'JOINT CHAMPION!'
      : 'GRAND FINALE CHAMPION!'
    : myRank === 2
      ? '1ST RUNNER-UP!'
      : myRank === 3
        ? '2ND RUNNER-UP!'
        : 'PROUD FINALIST!';

  return (
    <section
      aria-label="Final Results Celebration"
      className="flex-1 flex flex-col justify-center py-3 space-y-4"
    >
      {/* Hero Rank Celebration Card */}
      <div
        className={`relative overflow-hidden rounded-2xl border-2 p-6 text-center space-y-4 shadow-broadcast-card ${
          isWinner
            ? 'border-broadcast-gold bg-gradient-to-b from-broadcast-gold/25 via-broadcast-navy to-broadcast-obsidian shadow-gold-glow'
            : isPodium
              ? 'border-broadcast-electric/70 bg-gradient-to-b from-broadcast-electric/20 via-broadcast-navy to-broadcast-obsidian shadow-electric-glow'
              : 'border-broadcast-border bg-broadcast-navy/95'
        }`}
      >
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-broadcast-obsidian/70 border border-broadcast-gold/40 text-[11px] font-bold uppercase tracking-[0.2em] text-broadcast-gold-light">
          <Sparkles className="w-3.5 h-3.5 text-broadcast-gold" />
          {showTitle || 'ONE | Aayirathil Oruvan'} • Final Results
        </div>

        <div className="flex justify-center">
          <div
            className={`w-20 h-20 rounded-full flex items-center justify-center border-2 ${
              isWinner
                ? 'bg-broadcast-gold/20 border-broadcast-gold text-broadcast-gold-light shadow-gold-glow'
                : isPodium
                  ? 'bg-broadcast-electric/20 border-broadcast-electric text-broadcast-electric-light'
                  : 'bg-broadcast-surface border-broadcast-border text-slate-300'
            }`}
          >
            {isWinner ? (
              <Crown className="w-10 h-10" />
            ) : isPodium ? (
              <Trophy className="w-10 h-10" />
            ) : (
              <Award className="w-10 h-10" />
            )}
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-broadcast-gold-light">
            {headline}
          </p>
          <h2 className="font-display text-4xl sm:text-5xl font-black text-white">
            {getOrdinalLabel(myRank)} Place
          </h2>
          <p className="text-lg font-bold text-slate-200 font-malayalam">
            {myTeam.name}
          </p>
        </div>

        <div className="inline-flex flex-col items-center px-6 py-3 rounded-2xl bg-broadcast-obsidian/80 border border-broadcast-gold/35">
          <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
            Final Score
          </span>
          <span className="font-mono tabular-nums text-4xl font-black text-broadcast-gold-light">
            {myTeam.score}
          </span>
        </div>
      </div>

      {/* Full Final Standings Board */}
      <div className="rounded-2xl border border-broadcast-border bg-broadcast-navy/90 p-4 space-y-2.5">
        <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
          Final Leaderboard
        </div>
        <div className="space-y-1.5">
          {ranked.map(({ team, rank }) => {
            const isMine = team.id === myTeam.id;
            return (
              <div
                key={team.id}
                className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 border ${
                  isMine
                    ? 'border-broadcast-gold/60 bg-broadcast-gold/15 text-white'
                    : 'border-broadcast-border/60 bg-broadcast-surface/60 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 text-center font-mono text-xs font-extrabold ${
                      rank === 1
                        ? 'text-broadcast-gold-light'
                        : rank <= 3
                          ? 'text-broadcast-electric-light'
                          : 'text-slate-400'
                    }`}
                  >
                    #{rank}
                  </span>
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: team.color }}
                  />
                  <span className="text-sm font-bold truncate font-malayalam">
                    {team.name}
                  </span>
                  {isMine && (
                    <span className="text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-broadcast-gold/25 text-broadcast-gold-light shrink-0">
                      You
                    </span>
                  )}
                </div>
                <span className="font-mono tabular-nums text-base font-extrabold text-broadcast-gold-light shrink-0">
                  {team.score}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
