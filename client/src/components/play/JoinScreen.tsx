import { FormEvent, useMemo } from 'react';
import {
  AlertCircle,
  KeyRound,
  LogIn,
  ShieldAlert,
  Sparkles,
  User,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { MAX_DEVICES_PER_TEAM, type Team } from '@shared/types';
import type { ConnectionStatus } from '../../lib/socket';

interface JoinScreenProps {
  teams: Team[];
  deviceId: string;
  selectedTeamId: number | null;
  onSelectTeam: (teamId: number) => void;
  playerName: string;
  onPlayerNameChange: (val: string) => void;
  roomPin: string;
  onRoomPinChange: (val: string) => void;
  submitting: boolean;
  error: string | null;
  kickedNotice: string | null;
  onDismissKickedNotice: () => void;
  connection: ConnectionStatus;
  showTitle?: string;
  onSubmit: () => void;
}

export default function JoinScreen({
  teams,
  deviceId,
  selectedTeamId,
  onSelectTeam,
  playerName,
  onPlayerNameChange,
  roomPin,
  onRoomPinChange,
  submitting,
  error,
  kickedNotice,
  onDismissKickedNotice,
  connection,
  showTitle,
  onSubmit,
}: JoinScreenProps) {
  const orderedTeams = useMemo(
    () => [...teams].sort((a, b) => a.id - b.id),
    [teams]
  );

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  const canSubmit =
    selectedTeamId !== null &&
    roomPin.trim().length === 4 &&
    connection.connected &&
    !submitting;

  return (
    <div className="min-h-screen broadcast-grid-bg text-slate-100 flex flex-col justify-between px-4 py-6 sm:px-6">
      <div className="w-full max-w-lg mx-auto space-y-5">
        {/* Brand Header */}
        <header className="text-center space-y-2 pt-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-broadcast-surface/90 border border-broadcast-gold/30 text-[11px] font-semibold tracking-[0.2em] uppercase text-broadcast-gold-light">
            <Sparkles className="w-3.5 h-3.5 text-broadcast-gold" />
            Contestant Console
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide gold-text-gradient">
            {showTitle || 'ONE | Aayirathil Oruvan'}
          </h1>
          <p className="font-malayalam text-sm text-slate-400">
            ആയിരത്തിൽ ഒരുവൻ — Select your finalist team to join
          </p>
        </header>

        {/* Kicked Notice */}
        {kickedNotice && (
          <div
            role="alert"
            className="rounded-xl border border-amber-500/45 bg-amber-500/15 px-4 py-3 flex items-start gap-3 text-amber-100 shadow-lg"
          >
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 text-sm">
              <p className="font-semibold text-amber-200">Session Ended</p>
              <p className="text-amber-100/90 mt-0.5">{kickedNotice}</p>
            </div>
            <button
              type="button"
              onClick={onDismissKickedNotice}
              aria-label="Dismiss notice"
              className="p-1 rounded-lg text-amber-300/80 hover:text-amber-100 hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Join Card */}
        <form
          onSubmit={handleFormSubmit}
          className="rounded-2xl border border-broadcast-border bg-broadcast-navy/90 backdrop-blur-md p-4 sm:p-6 shadow-broadcast-card space-y-5"
        >
          {/* Step 1: Team Selection */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-broadcast-gold" />
                1. Choose Your Team (1–6)
              </label>
              <span className="text-[11px] text-slate-400">
                Max {MAX_DEVICES_PER_TEAM} phones / team
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {orderedTeams.map((team) => {
                const connectedOthers = team.connectedDevices.filter(
                  (d) => d.connected && d.deviceId !== deviceId
                ).length;
                const connectedTotal = team.connectedDevices.filter(
                  (d) => d.connected
                ).length;
                const isFullForMe = connectedOthers >= MAX_DEVICES_PER_TEAM;
                const isSelected = selectedTeamId === team.id;

                return (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() => onSelectTeam(team.id)}
                    style={{
                      borderColor: isSelected ? team.color : undefined,
                      boxShadow: isSelected
                        ? `0 0 0 1px ${team.color}, 0 0 22px ${team.color}38`
                        : undefined,
                    }}
                    className={`relative text-left rounded-xl border p-3 transition-all duration-150 select-none ${
                      isSelected
                        ? 'bg-broadcast-panel/95 text-white'
                        : 'bg-broadcast-surface/75 border-broadcast-border/80 text-slate-200 hover:border-slate-500/80 hover:bg-broadcast-surface'
                    } ${isFullForMe ? 'opacity-70' : ''}`}
                  >
                    {/* Top color bar */}
                    <span
                      className="absolute top-0 left-3 right-3 h-1 rounded-b-full"
                      style={{ backgroundColor: team.color }}
                    />

                    <div className="flex items-center justify-between gap-1 pt-1">
                      <span
                        className="text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded"
                        style={{
                          backgroundColor: `${team.color}24`,
                          color: team.color,
                        }}
                      >
                        Team {team.id}
                      </span>
                      <span
                        className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-full ${
                          isFullForMe
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/35'
                            : connectedTotal > 0
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : 'bg-slate-800/80 text-slate-400 border border-slate-700/70'
                        }`}
                      >
                        {connectedTotal}/{MAX_DEVICES_PER_TEAM}
                        {isFullForMe ? ' FULL' : ''}
                      </span>
                    </div>

                    <div className="mt-2 font-bold text-sm leading-snug text-white truncate font-malayalam">
                      {team.name}
                    </div>
                    {team.zone && (
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {team.zone}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Optional Player Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="play-player-name"
              className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center justify-between"
            >
              <span className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-broadcast-electric-light" />
                2. Your Name
              </span>
              <span className="text-[11px] font-normal normal-case text-slate-400">
                Optional (identifies teammate)
              </span>
            </label>
            <input
              id="play-player-name"
              type="text"
              maxLength={32}
              autoComplete="given-name"
              value={playerName}
              onChange={(e) => onPlayerNameChange(e.target.value)}
              placeholder="e.g. Arun or Sneha"
              className="w-full rounded-xl bg-broadcast-obsidian/80 border border-broadcast-border px-4 py-3 text-base text-white placeholder:text-slate-500 focus:outline-none focus:border-broadcast-electric focus:ring-2 focus:ring-broadcast-electric/30 transition-all font-malayalam"
            />
          </div>

          {/* Step 3: 4-Digit Room PIN */}
          <div className="space-y-1.5">
            <label
              htmlFor="play-room-pin"
              className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center justify-between"
            >
              <span className="flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-broadcast-gold" />
                3. 4-Digit Room PIN
              </span>
              <span className="text-[11px] font-normal normal-case text-slate-400">
                Shown by Quizmaster
              </span>
            </label>
            <input
              id="play-room-pin"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={4}
              autoComplete="one-time-code"
              value={roomPin}
              onChange={(e) => {
                const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 4);
                onRoomPinChange(digitsOnly);
              }}
              placeholder="••••"
              className="w-full rounded-xl bg-broadcast-obsidian/80 border border-broadcast-border px-4 py-3.5 text-center font-mono text-2xl font-bold tracking-[0.55em] text-broadcast-gold-light placeholder:text-slate-600 placeholder:tracking-[0.4em] focus:outline-none focus:border-broadcast-gold focus:ring-2 focus:ring-broadcast-gold/30 transition-all"
            />
          </div>

          {/* Inline Error Message */}
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/45 bg-rose-500/15 px-3.5 py-2.5 flex items-start gap-2.5 text-sm text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Join CTA Button */}
          <button
            type="submit"
            disabled={!canSubmit}
            className={`w-full rounded-xl py-3.5 px-5 font-bold text-base flex items-center justify-center gap-2 transition-all duration-150 ${
              canSubmit
                ? 'bg-gradient-to-r from-broadcast-gold-dark via-broadcast-gold to-broadcast-gold-light text-broadcast-obsidian shadow-gold-glow active:scale-[0.99]'
                : 'bg-broadcast-surface border border-broadcast-border text-slate-500 cursor-not-allowed'
            }`}
          >
            <LogIn className="w-5 h-5" />
            {submitting
              ? 'Joining Stage...'
              : !connection.connected
                ? 'Connecting to Stage Server...'
                : 'Join Quiz Stage'}
          </button>
        </form>
      </div>

      {/* Footer Connection Indicator */}
      <footer className="w-full max-w-lg mx-auto pt-5 flex items-center justify-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-broadcast-navy/85 border border-broadcast-border text-xs">
          {connection.connected ? (
            <>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-300 font-medium">
                Stage Server Connected
              </span>
            </>
          ) : connection.reconnecting ? (
            <>
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <WifiOff className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-amber-300 font-medium">
                Reconnecting to Stage Wi-Fi...
              </span>
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              <WifiOff className="w-3.5 h-3.5 text-rose-400" />
              <span className="text-rose-300 font-medium">Offline</span>
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
